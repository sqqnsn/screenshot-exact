import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { adapters } from "./registry.server";
import { candidateForStep } from "./package.server";
import { releaseUnreferencedImage, retainImage } from "./images.server";
import { downloadImage } from "./download-image.server";
import { publicResourceUrl, requestPublicResource } from "./public-page.server";
import { sourceInput, allowedMediaUrl, allowedVogueMediaUrl, type Candidate } from "./contracts";
type Client = SupabaseClient<Database>;
type JobUpdate = Database["public"]["Tables"]["harvester_jobs"]["Update"];
const duplicateWarning =
  "An existing reference had different show details. Its values were kept. Review the saved source and reference.";
const cleanupWarning =
  "Image cleanup could not be confirmed. Check archive-images before retrying.";
export async function processJob(client: Client, jobId: string) {
  const token = crypto.randomUUID();
  const { data: claims, error: claimError } = await client.rpc("claim_harvester_job", {
    p_job_id: jobId,
    p_token: token,
  });
  if (claimError) throw claimError;
  const job = claims?.[0];
  if (!job) {
    // Retry can arrive before the paused request releases its lease. Keep the
    // bounded manual runner waiting, without starting another transfer.
    const { data: state, error } = await client
      .from("harvester_jobs")
      .select("status")
      .eq("id", jobId)
      .maybeSingle();
    if (error) throw error;
    if (state?.status === "pending") return { done: false, delay: 2000 };
    return {
      done: true,
      note:
        state?.status === "running"
          ? "A step is still running. Continue after it finishes."
          : "This job is paused, canceled or complete.",
    };
  }
  const userId = job.user_id;
  let sourceLease: string | null = null;
  let phase = "opening the source";
  const releaseLease = (values: JobUpdate) =>
    client
      .from("harvester_jobs")
      .update(
        { ...values, lease_until: null, lease_token: null, updated_at: new Date().toISOString() },
        { count: "exact" },
      )
      .eq("id", jobId)
      .eq("user_id", userId)
      .eq("lease_token", token);
  async function finish(values: JobUpdate, progress: JobUpdate = {}) {
    const { error, count } = await releaseLease({ ...progress, ...values }).eq("status", "running");
    if (error) throw error;
    if (count !== 0) return true;
    // Pause/cancel can win after the insert. Keep committed counters, preserve
    // the user's status and never touch a replacement worker's lease.
    const released = await releaseLease(progress);
    if (released.error) throw released.error;
    return false;
  }
  let unattached: string | null = null;
  async function discardUpload() {
    if (!unattached) return;
    const id = unattached;
    unattached = null;
    // Only this step's fresh upload is eligible. The foreign key protects a
    // committed reference even when the insert response was lost.
    const result = await releaseUnreferencedImage(client, userId, id).catch(() => null);
    if (!result || result.status === "unconfirmed") throw new Error(cleanupWarning);
  }
  try {
    // Read the source under its claim. Use its specific expiration when
    // releasing it so a late response cannot unlock a newer request.
    const { data: lock, error: lockError } = await client.rpc("claim_harvester_source", {
      p_source_id: job.source_id,
    });
    if (lockError) throw lockError;
    const { data: source, error } = await client
      .from("harvester_sources")
      .select("*")
      .eq("id", job.source_id)
      .eq("user_id", userId)
      .single();
    if (error || !source) throw new Error("Source unavailable.");
    if (lock) sourceLease = source.lease_until;
    if (!source.enabled) {
      await finish({ status: "paused", error: "Source is paused." });
      return { done: true };
    }
    if (!lock) {
      await finish({ status: "pending" });
      return { done: false, delay: source.interval_seconds * 1000 };
    }
    const config = sourceInput.parse(source);
    if (job.candidates === null) {
      const candidates = await adapters[config.adapter].discover(config);
      await finish({
        candidates: candidates as unknown as Json,
        status: candidates.length ? "pending" : "completed",
        error: candidates.length ? null : "No direct photographs found in this category/package.",
      });
      return { done: !candidates.length, delay: source.interval_seconds * 1000 };
    }
    phase = "checking the queued reference";
    const candidates = job.candidates as unknown as Candidate[];
    const item = candidateForStep(config, candidates, job.cursor);
    if (!item) {
      await finish({ status: "completed" });
      return { done: true };
    }
    const findExisting = (externalId = item.external_id) =>
      client
        .from("harvester_records")
        .select("id,fashion_house,designer,collection,season,asset_id,image_url,source_url,rights")
        .eq("user_id", userId)
        .eq("source_id", job.source_id)
        .eq("external_id", externalId)
        .maybeSingle();
    const previous = await findExisting();
    if (previous.error) throw previous.error;
    let existing = previous.data;
    let assetId: string | null = null;
    let imageIssue: { code: string; message: string } | null = null;
    const publicImage =
      config.rules.manual_html?.show_review && item.image_url
        ? publicResourceUrl(item.image_url)
        : null;
    const imageHost =
      item.image_url && allowedMediaUrl(item.image_url)
        ? "upload.wikimedia.org"
        : item.image_url && allowedVogueMediaUrl(item.image_url, item.source_url)
          ? "assets.vogue.com"
          : (publicImage?.hostname ?? null);
    // Some galleries explicitly assign the same URL to different looks.
    // Reuse only a confirmed attachment from this reviewed batch, never a
    // URL cache across imports. Each look still gets its own reference.
    const savePhoto = !existing && config.retain_images;
    if (savePhoto && publicImage && job.acquired === job.cursor && job.skipped === 0) {
      const priorIndex = candidates.findIndex(
        (entry, index) => index < job.cursor && entry.image_url === item.image_url,
      );
      const prior = priorIndex >= 0 ? candidateForStep(config, candidates, priorIndex) : null;
      if (prior) {
        const { data, error } = await findExisting(prior.external_id);
        if (error) throw error;
        if (
          data &&
          data.image_url === item.image_url &&
          data.source_url === item.source_url &&
          data.rights !== "restricted"
        ) {
          assetId = data.asset_id;
        }
      }
    }
    if (savePhoto && !assetId) {
      if (!item.image_url || !imageHost) {
        imageIssue = {
          code: "UNSUPPORTED_IMAGE_URL",
          message: "The image URL is missing or its host is unsupported.",
        };
      } else {
        phase = "downloading the image";
        const image = await downloadImage(
          item.image_url,
          { allowedHosts: [imageHost] },
          publicImage ? (url, init) => requestPublicResource(String(url), init ?? {}) : fetch,
        );
        if (!image.ok) {
          // Keep a link for an individual unusable image. Stop on access, rate or network errors.
          const linkOnly = [
            "NOT_FOUND",
            "UNSUPPORTED_MEDIA_TYPE",
            "SIGNATURE_MISMATCH",
            "EMPTY_RESPONSE",
            "IMAGE_TOO_LARGE",
            "REDIRECT_NOT_FOLLOWED",
          ];
          if (!linkOnly.includes(image.code))
            throw new Error(
              image.message + (image.retryAfter ? " Retry-After: " + image.retryAfter : ""),
            );
          imageIssue = { code: image.code, message: image.message };
        } else {
          phase = "saving the image to private storage";
          try {
            const retained = await retainImage(client, job.user_id, item.image_url, image);
            assetId = retained.id;
            if (!retained.duplicate) unattached = assetId;
          } catch {
            // A link-only insert here would prevent a same-source retry from
            // attaching the photo after a storage outage.
            throw new Error(
              "Private storage could not confirm this image. Check storage access before retrying.",
            );
          }
        }
      }
    }
    const metadata = imageIssue
      ? { ...item.raw_metadata, image_import: { status: "link_only", ...imageIssue } }
      : item.raw_metadata;
    phase = "saving the reference";
    // Re-read the persisted pause state immediately before committing progress.
    const { data: state, error: stateError } = await client
      .from("harvester_jobs")
      .select("status,lease_token")
      .eq("id", job.id)
      .single();
    if (stateError) throw stateError;
    if (state.status !== "running" || state.lease_token !== token) {
      await discardUpload();
      if (state.lease_token === token) {
        const released = await releaseLease({});
        if (released.error) throw released.error;
      }
      return { done: true };
    }
    if (!existing) {
      const { data: inserted, error: writeError } = await client
        .from("harvester_records")
        .upsert(
          {
            ...item,
            raw_metadata: metadata as NonNullable<Json>,
            user_id: job.user_id,
            source_id: job.source_id,
            asset_id: assetId,
            sequence_kind: item.look_number ? "documented" : "unknown",
          },
          { onConflict: "user_id,source_id,external_id", ignoreDuplicates: true },
        )
        .select("id");
      if (writeError) throw writeError;
      // Another write can win between the lookup and ON CONFLICT DO NOTHING.
      if (!inserted?.length) {
        const winner = await findExisting();
        if (winner.error || !winner.data)
          throw new Error("Could not confirm the saved reference. Retry this job.");
        existing = winner.data;
        await discardUpload();
      } else unattached = null;
    }
    const mismatch =
      config.rules.manual_html?.show_review &&
      existing &&
      (existing.fashion_house !== item.fashion_house ||
        existing.designer !== item.designer ||
        existing.collection !== item.collection ||
        existing.season !== item.season);
    const warning = mismatch || job.error === duplicateWarning ? duplicateWarning : null;
    const cursor = job.cursor + 1,
      skipped = job.skipped + (!existing && imageIssue ? 1 : 0);
    const done = cursor >= candidates.length;
    const updated = await finish(
      { status: done ? "completed" : "pending", error: warning },
      {
        cursor,
        acquired: job.acquired + (existing ? 0 : 1),
        duplicates: job.duplicates + (existing ? 1 : 0),
        skipped,
      },
    );
    if (!updated) return { done: true };
    return {
      done,
      delay: source.interval_seconds * 1000,
      ...(done && skipped
        ? {
            note: `Import finished with ${skipped} ${skipped === 1 ? "image kept as a link" : "images kept as links"}. View references for details.`,
          }
        : {}),
    };
  } catch (error) {
    const detail =
      error && typeof error === "object" && "message" in error ? String(error.message) : "";
    let message = detail && detail !== "<none>" ? detail : "The service returned no error details.";
    try {
      await discardUpload();
    } catch {
      message += " " + cleanupWarning;
    }
    await finish(
      {
        status: "paused",
        error: `Paused while ${phase} (reference ${job.cursor + 1}): ${message}`,
      },
      message.includes(cleanupWarning) ? { error: cleanupWarning } : {},
    );
    return { done: true, note: "Import paused. Open the job queue for details." };
  } finally {
    if (sourceLease)
      await client
        .from("harvester_sources")
        .update({ lease_until: null })
        .eq("id", job.source_id)
        .eq("user_id", userId)
        .eq("lease_until", sourceLease);
  }
}
