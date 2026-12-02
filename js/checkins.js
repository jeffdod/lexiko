// How reliable your check-ins have been: the share of the last CHECK_WINDOW right. Used by Settings to offer fewer check-ins when almost all are right.
export const CHECK_WINDOW = 100, CHECK_HIGH = 97;
export function recentCheckins(log) {
  const l = log.filter((e) => e.k === 'probe').sort((a, b) => a.t - b.t).slice(-CHECK_WINDOW);
  return { n: l.length, ok: l.filter((e) => e.g > 1).length };
}
export const checkinsHigh = (r) => r.n >= CHECK_WINDOW && r.ok >= CHECK_HIGH;
