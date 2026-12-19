import type { GRAPHICS_PRESETS } from "../graphics-settings";

type Quality = keyof typeof GRAPHICS_PRESETS;
type Settings = { q: Quality; res: string; drs: number };

// Bound the cost of multisampled color and depth attachments on large phones and tablets.
const mobilePixels = { low: 850_000, med: 1_250_000, high: 1_650_000, ultra: 2_200_000 };
const scales = [1, .88, .77, .67, .58, .5];
const mobileLimit = { low: 5, med: 4, high: 3, ultra: 2 };

export function pixelRatio(settings: Settings, mobile: boolean, width: number, height: number, dpr: number, scale: number) {
  const { q, res } = settings;
  const budget = mobile ? mobilePixels[q] : q === "ultra" ? 4_000_000 : 2_500_000;
  const auto = mobile ? Math.min(dpr, q === "ultra" ? 3 : q === "high" ? 2.25 : 1.75) : Math.min(dpr, 2);
  const requested = res === "auto" ? auto : Math.min(Number(res) || 1, dpr * 1.5);
  return Math.max(.35, Math.min(requested, Math.sqrt(budget / Math.max(1, width * height))) * scale);
}

// Sample completed draw intervals. Hold after reallocating buffers so the allocation
// hitch itself doesn't trigger another reduction.
export function createResolution(settings: Settings, mobile: boolean) {
  let level = 0, sum = 0, count = 0, slow = 0, good = 0;
  let hold = 0, lock = 0, raised = 0, cooldown = 6000;
  let dirty = true;
  function clearSamples() {
    sum = count = slow = 0;
  }
  function reset(now: number) {
    clearSamples();
    level = good = lock = raised = 0;
    cooldown = 6000;
    hold = now + 1500;
    dirty = true;
  }
  function reduce(now: number, steps: number) {
    const max = mobile ? mobileLimit[settings.q] : scales.length - 1;
    if (!settings.drs || now < hold || level >= max) return;
    if (raised && now - raised < 5000) cooldown = Math.min(90000, cooldown * 2);
    level = Math.min(level + steps, max);
    clearSamples();
    good = 0;
    lock = now + cooldown;
    hold = now + 900;
    dirty = true;
  }
  function observe(gap: number | undefined, now: number, limit: number) {
    if (!settings.drs || gap === undefined || now < hold) return;
    const target = 1000 / (limit || 60);
    // A single loading stall should not blur the next several seconds.
    // Repeated stalls still trigger the independent hitch counter below.
    if (!Number.isFinite(gap) || gap <= 0) return;
    sum += Math.min(gap, 2.5 * target);
    if (gap > 1.8 * target) slow++;
    if (++count < (mobile ? 18 : 36)) return;
    const average = sum / count;
    const hitches = slow >= 2;
    clearSamples();
    if (average > 1.14 * target || hitches) {
      good = 0;
      reduce(now, 1);
    } else if (average < 1.05 * target && level > 0) {
      if (++good >= (mobile ? 16 : 8) && now > lock) {
        level--;
        good = 0;
        raised = now;
        hold = now + 900;
        dirty = true;
      }
    } else good = 0;
  }
  return {
    reset, clearSamples, reduce, observe,
    // Ignore a one-time scene upload without resetting an existing scale or cooldown.
    beginUpload(now: number) {
      clearSamples();
      slow = 0;
      hold = Math.max(hold, now + 1200);
    },
    get dirty() { return dirty; },
    ratio(width: number, height: number, dpr: number) {
      dirty = false;
      return pixelRatio(settings, mobile, width, height, dpr, settings.drs ? scales[level] : 1);
    },
  };
}
