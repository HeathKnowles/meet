/**
 * How often an active pointer may publish, as a function of room size.
 *
 * The SFU forwards every data packet to every other participant, so in large
 * meetings the packet *rate* matters more than the payload size. Receivers
 * interpolate between packets, so dropping from 20 Hz to 5 Hz in the largest
 * rooms costs little perceived smoothness.
 */
export const getLaserPointerPublishIntervalMs = (
  participantCount: number
): number => {
  const count = Math.max(1, participantCount)
  if (count <= 10) return 50
  if (count <= 25) return 75
  if (count <= 50) return 100
  if (count <= 100) return 150
  return 200
}
