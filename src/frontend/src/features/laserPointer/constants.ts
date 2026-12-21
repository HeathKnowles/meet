export const LASER_POINTER_MAGIC = 0x4c

export const LaserPointerPacketKind = {
  Move: 1,
  Hide: 2,
} as const

export type LaserPointerPacketKindValue =
  (typeof LaserPointerPacketKind)[keyof typeof LaserPointerPacketKind]

export const MOVE_PACKET_LENGTH = 12
export const HIDE_PACKET_LENGTH = 8

// How long a pointer stays fully visible without updates, and when it is
// gone for good. Senders stop transmitting when idle, so receivers fade
// pointers out over this window instead of needing an explicit hide.
export const POINTER_FADE_START_MS = 1500
export const POINTER_FADE_MS = 2000

// Exponential smoothing time constant used by receivers to turn the
// throttled packet stream into smooth frame-rate motion.
export const POINTER_SMOOTHING_TAU_MS = 60
