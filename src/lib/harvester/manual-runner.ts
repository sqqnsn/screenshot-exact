export type StepResult = { done: boolean; delay?: number; note?: string };
export type ManualRunResult = { reason: 'finished' | 'stopped' | 'limit'; note?: string };

/** Accept the exact category title or a Wikimedia Commons category-page URL. */
export function normalizeCommonsCategory(input: string): string {
  let title = input.trim();
  if (/^https?:\/\//i.test(title)) {
    const url = new URL(title);
    if (url.protocol !== 'https:' || url.hostname !== 'commons.wikimedia.org' ||
        url.username || url.password || url.port || !url.pathname.startsWith('/wiki/')) {
      throw new Error('Paste a Wikimedia Commons category URL or its exact category name.');
    }
    title = decodeURIComponent(url.pathname.slice('/wiki/'.length));
    if (!/^Category:/i.test(title)) throw new Error('Choose a Commons category, not a file or article.');
  }
  title = title.replace(/^Category:\s*/i, '').replace(/_/g, ' ').trim();
  if (!title || title.length > 160 || /^\w+:\/\//i.test(title)) {
    throw new Error('Enter an exact category name of 1–160 characters.');
  }
  return title;
}

/** Only external web links are rendered in the reference gallery. */
export function webLink(value: string | null | undefined): string | null {
  try {
    const url = new URL(value ?? '');
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
  });
}

/** One in-flight RPC at a time; discovery, rate limits and persistence stay server-side. */
export async function runManualHarvesterJob(options: {
  signal: AbortSignal;
  step: () => Promise<StepResult>;
  onStep: () => Promise<unknown>;
  wait?: (ms: number, signal: AbortSignal) => Promise<void>;
  maxSteps?: number;
}): Promise<ManualRunResult> {
  const { signal, step, onStep, wait = delay, maxSteps = 100 } = options;
  for (let i = 0; i < maxSteps; i++) {
    if (signal.aborted) return { reason: 'stopped' };
    const result = await step();
    if (signal.aborted) return { reason: 'stopped' };
    await onStep();
    if (signal.aborted) return { reason: 'stopped' };
    if (result.done) return result.note ? { reason: 'finished', note: result.note } : { reason: 'finished' };
    const ms = typeof result.delay === 'number' && Number.isFinite(result.delay)
      ? Math.max(2000, Math.min(60_000, result.delay)) : 2000;
    await wait(ms, signal);
  }
  return { reason: 'limit', note: 'This run reached its step limit. Continue the job to resume from saved progress.' };
}
