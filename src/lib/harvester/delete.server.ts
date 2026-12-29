import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { removeArchiveImage } from "./images.server";
import { inventoryKey } from "../pieces";

type Client = SupabaseClient<Database>;
type DeleteResult = {
  status: "deleted" | "blocked" | "warning";
  message: string;
};

export async function deleteItem(
  client: Client,
  userId: string,
  kind: "reference" | "job" | "source",
  id: string,
): Promise<DeleteResult> {
  const missing: DeleteResult = {
    status: "blocked",
    message: "This item is no longer available. Close this dialog and refresh the archive.",
  };
  if (kind === "job") {
    // Cancel may leave a request finishing in another tab. Check the lease in the DELETE.
    const { data, error } = await client
      .from("harvester_jobs")
      .delete()
      .eq("user_id", userId)
      .eq("id", id)
      .in("status", ["completed", "canceled", "failed"])
      .or(`lease_until.is.null,lease_until.lt.${new Date().toISOString()}`)
      .select("id")
      .maybeSingle();
    if (error) throw new Error("Could not delete the job.");
    if (!data) {
      return {
        status: "blocked",
        message:
          "Refresh the queue and cancel any active run first. A canceled job can take up to two minutes to finish stopping.",
      };
    }
    return { status: "deleted", message: "Job deleted. Acquired references were kept." };
  }

  if (kind === "source") {
    const { data, error } = await client
      .from("harvester_sources")
      .delete()
      .eq("user_id", userId)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error?.code === "23503") {
      return {
        status: "blocked",
        message:
          "This source still has jobs or acquired references. Delete those items first if you no longer need them.",
      };
    }
    if (error) throw new Error("Could not delete the source.");
    if (!data) return missing;
    return { status: "deleted", message: "Source deleted." };
  }

  // A secondary view can be referenced by a piece on another photograph.
  const links = await client.from("harvester_records").select("id")
    .eq("user_id", userId)
    .contains("raw_metadata", { [inventoryKey]: [{ views: [{ referenceId: id }] }] })
    .limit(1);
  if (links.error) throw new Error("Could not check linked pieces. No reference was deleted.");
  const inUse: DeleteResult = {
    status: "blocked",
    message: "This photo belongs to a saved piece. Open Pieces to unlink the view or remove the piece first.",
  };
  if (links.data.length) return inUse;

  // Check the primary inventory again in the delete, including concurrent saves.
  const { data: record, error } = await client
    .from("harvester_records")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .is("raw_metadata->" + inventoryKey, null)
    .select("asset_id")
    .maybeSingle();
  if (error) throw new Error("Could not delete the reference.");
  if (!record) return missing;
  if (!record.asset_id) return { status: "deleted", message: "Reference deleted." };

  return releaseImage(client, userId, record.asset_id);
}

async function releaseImage(client: Client, userId: string, assetId: string): Promise<DeleteResult> {
  // The record is already gone. Never report a failed storage operation as a failed delete.
  const warning: DeleteResult = {
    status: "warning",
    message: "Reference deleted. Image cleanup could not be confirmed. Check archive-images in Storage.",
  };
  try {
    // The foreign key protects every reference, including ones outside the gallery window.
    // Only the request that successfully detaches the last asset may remove its file.
    const { data: asset, error } = await client
      .from("harvester_assets")
      .delete()
      .eq("user_id", userId)
      .eq("id", assetId)
      .select("id,sha256,mime_type,storage_path")
      .maybeSingle();
    if (error?.code === "23503") {
      return { status: "deleted", message: "Reference deleted. Other references still use the image." };
    }
    if (error || !asset) return warning;
    if (/^[a-f0-9]{64}$/.test(asset.sha256)) {
      warning.message = `Reference deleted. Check archive-images in Storage for a remaining file starting with ${asset.sha256}.`;
    }
    if (!(await removeArchiveImage(client, userId, asset))) return warning;
    return { status: "deleted", message: "Reference and saved image deleted." };
  } catch {
    return warning;
  }
}
