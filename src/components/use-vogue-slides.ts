import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { SignedReview } from "@/lib/collection-fill";
import { checkVogueSlides } from "@/lib/vogue-gallery.functions";
import {
  slideBatchSize,
  validatedLabels,
  type SlideLabel,
  type SlideStop,
  type SlideTarget,
} from "@/lib/harvester/vogue-slides";

export type VogueSlidePass = {
  pageUrl: string;
  targets: SlideTarget[];
  queue: SlideTarget[];
  labels: SlideLabel[];
  signed: SignedReview | null;
  stop: SlideStop | "paused" | null;
  // null before the first attempt, a timestamp while waiting, 0 on the only retry.
  retryAt: number | null;
};

const noLabels: SlideLabel[] = [];

// The grid is owned by the caller. This effect runs after the preview commits,
// and can only publish extra labels or an updated, server-signed review.
export function useVogueSlides() {
  const check = useServerFn(checkVogueSlides);
  const [pass, setPass] = useState<VogueSlidePass | null>(null);

  useEffect(() => {
    if (!pass || pass.stop || !pass.queue.length) return;
    if (pass.retryAt) {
      const timer = setTimeout(
        () => {
          setPass((current) => (current === pass ? { ...current, retryAt: 0 } : current));
        },
        Math.max(0, pass.retryAt - Date.now()),
      );
      return () => clearTimeout(timer);
    }
    const controller = new AbortController();
    const { pageUrl, signed, queue } = pass;
    const targets = queue.slice(0, slideBatchSize);
    const publish = (next: VogueSlidePass) => {
      if (!controller.signal.aborted) setPass((current) => (current === pass ? next : current));
    };
    async function run(current: VogueSlidePass) {
      try {
        const reply = await check({
          data: { pageUrl, targets, ...(signed ? { signed } : {}) },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (
          signed &&
          (!reply.signed ||
            reply.signed.receipt.key !== pageUrl ||
            reply.signed.receipt.expiresAt !== signed.receipt.expiresAt)
        ) {
          publish({ ...current, stop: "unavailable" });
          return;
        }
        const wait = reply.retryAfterSeconds;
        if (
          reply.stop === "rate-limited" &&
          current.retryAt === null &&
          !reply.labels.length &&
          wait &&
          Number.isInteger(wait) &&
          wait > 0 &&
          wait <= 60
        ) {
          // The provider did not start a browser. Wait outside the server
          // request, allowing import, close or a URL change to cancel the retry.
          publish({ ...current, retryAt: Date.now() + (wait + 1) * 1000 });
          return;
        }
        const labels = [...current.labels, ...validatedLabels(pageUrl, targets, reply.labels)];
        const rest = queue.slice(targets.length);
        // An unmatched thumbnail does not prevent checking the next batch.
        // Never loop on the same photo or retry an access stop automatically.
        const stop =
          labels.length === current.targets.length
            ? null
            : reply.stop && reply.stop !== "unverified"
              ? reply.stop
              : rest.length
                ? null
                : "unverified";
        publish({
          ...current,
          labels,
          queue: rest,
          stop,
          signed: signed ? reply.signed : null,
          retryAt: null,
        });
      } catch {
        publish({ ...current, stop: "unavailable" });
      }
    }
    void run(pass);
    return () => controller.abort();
  }, [pass, check]);

  const running = !!pass && !pass.stop && !!pass.queue.length;
  return {
    pass,
    running,
    labels: pass?.labels ?? noLabels,
    signed: pass?.signed,
    start(pageUrl: string, targets: SlideTarget[], signed: SignedReview | null = null) {
      setPass(
        targets.length
          ? { pageUrl, targets, queue: targets, labels: [], signed, stop: null, retryAt: null }
          : null,
      );
    },
    reset() {
      setPass(null);
    },
    pause() {
      setPass((current) =>
        current && !current.stop && current.queue.length ? { ...current, stop: "paused" } : current,
      );
    },
    resume() {
      setPass((current) => {
        if (!current?.stop) return current;
        const done = new Set(current.labels.map((label) => label.id));
        return {
          ...current,
          queue: current.targets.filter((t) => !done.has(t.id)),
          stop: null,
          retryAt: current.retryAt || null,
        };
      });
    },
  };
}
