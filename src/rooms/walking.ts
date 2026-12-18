// Preserve analog travel near centre and cap combined keyboard/drag input.
export function travelScale(forward: number, sideways: number) {
  return 2 / Math.max(1, Math.hypot(forward, sideways));
}

export function stick(value: number) {
  const t = Math.max(0, Math.min(1, (Math.abs(value)-.1)/.9));
  return Math.sign(value)*t*(.58+.42*t);
}
