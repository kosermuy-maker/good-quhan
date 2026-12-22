// Travel from the bed to a lookout, pause, and retrace the same clear path.
export function prowl(t, reduced, distance, hop = 0) {
  const clock = reduced ? 0 : t % 32
  const u = Math.max(0, Math.min(1, (clock - 5) / 5, (21 - clock) / 5))
  const walking = u > 0 && u < 1
  const stride = walking ? Math.sin(18 * u) : 0
  return {
    offset: distance * u,
    rise: .034 * Math.abs(stride) - hop * Math.min(1, u * 4) + hop * .7 * Math.sin(Math.PI * Math.min(1, u * 4)),
    stride, asleep: clock >= 22, reverse: clock > 15 && clock < 21,
  }
}
