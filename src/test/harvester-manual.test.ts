import { describe, expect, it, vi } from 'vitest';
import { normalizeCommonsCategory, runManualHarvesterJob, webLink } from '@/lib/harvester/manual-runner';

describe('Manual Harvester', () => {
  it('normalizes names and Commons category URLs', () => {
    expect(normalizeCommonsCategory(' Category:Fashion_shows ')).toBe('Fashion shows');
    expect(normalizeCommonsCategory('https://commons.wikimedia.org/wiki/Category:GirlsAward_2024_SPRING/SUMMER')).toBe('GirlsAward 2024 SPRING/SUMMER');
    expect(() => normalizeCommonsCategory('https://commons.wikimedia.org/wiki/File:unknown.jpg')).toThrow();
    expect(() => normalizeCommonsCategory('https://example.com/wiki/Category:Fashion')).toThrow();
    expect(webLink('javascript:alert(1)')).toBeNull();
  });
  it('runs sequential steps, refreshes progress, and observes the server delay', async () => {
    const step = vi.fn().mockResolvedValueOnce({ done: false, delay: 3000 }).mockResolvedValueOnce({ done: true });
    const onStep = vi.fn().mockResolvedValue(undefined);
    const wait = vi.fn().mockResolvedValue(undefined);
    expect(await runManualHarvesterJob({ signal: new AbortController().signal, step, onStep, wait })).toEqual({ reason: 'finished' });
    expect(step).toHaveBeenCalledTimes(2);
    expect(onStep).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledWith(3000, expect.any(AbortSignal));
  });
  it('stops after an in-flight step if paused or the workspace closes', async () => {
    const controller = new AbortController();
    const step = vi.fn(async () => { controller.abort(); return { done: false }; });
    const onStep = vi.fn().mockResolvedValue(undefined);
    expect(await runManualHarvesterJob({ signal: controller.signal, step, onStep })).toEqual({ reason: 'stopped' });
    expect(step).toHaveBeenCalledTimes(1);
    expect(onStep).not.toHaveBeenCalled();
  });
  it('backs off and stops at the run limit', async () => {
    const wait = vi.fn().mockResolvedValue(undefined);
    const result = await runManualHarvesterJob({ signal: new AbortController().signal, step: async () => ({ done: false, delay: 0 }), onStep: async () => undefined, wait, maxSteps: 2 });
    expect(result.reason).toBe('limit');
    expect(wait).toHaveBeenCalledWith(2000, expect.any(AbortSignal));
  });
});
