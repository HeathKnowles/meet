import {
  HIDE_PACKET_LENGTH,
  LASER_POINTER_MAGIC,
  LaserPointerPacketKind,
  MOVE_PACKET_LENGTH,
} from './constants'
import type { LaserPointerPacket, LaserPointerPoint } from './types'

const UINT16_MAX = 0xffff

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/**
 * FNV-1a (32-bit) over the UTF-8 bytes of a participant identity. Packets
 * carry this hash of the *sharer's* identity so a pointer is rendered on the
 * tile it is aimed at, even when several screens are shared at once.
 * Collisions across one meeting's participants are negligible, and the worst
 * case is a dot drawn on the wrong tile.
 */
export const hashIdentity = (identity: string): number => {
  let hash = 0x811c9dc5
  for (const byte of new TextEncoder().encode(identity)) {
    hash ^= byte
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** Whether `seq` is strictly newer than `previousSeq`, modulo 2^16. */
export const isNewerSeq = (previousSeq: number, seq: number): boolean => {
  const diff = (seq - previousSeq) & UINT16_MAX
  return diff > 0 && diff < 0x8000
}

const writeHeader = (
  view: DataView,
  kind: number,
  seq: number,
  sharerHash: number
) => {
  view.setUint8(0, LASER_POINTER_MAGIC)
  view.setUint8(1, kind)
  view.setUint16(2, seq & UINT16_MAX, true)
  view.setUint32(4, sharerHash >>> 0, true)
}

export const encodeLaserPointerMove = (packet: {
  seq: number
  sharerHash: number
  point: LaserPointerPoint
}): Uint8Array<ArrayBuffer> => {
  const data = new Uint8Array(MOVE_PACKET_LENGTH)
  const view = new DataView(data.buffer)
  writeHeader(view, LaserPointerPacketKind.Move, packet.seq, packet.sharerHash)
  view.setUint16(8, Math.round(clamp01(packet.point.x) * UINT16_MAX), true)
  view.setUint16(10, Math.round(clamp01(packet.point.y) * UINT16_MAX), true)
  return data
}

export const encodeLaserPointerHide = (packet: {
  seq: number
  sharerHash: number
}): Uint8Array<ArrayBuffer> => {
  const data = new Uint8Array(HIDE_PACKET_LENGTH)
  const view = new DataView(data.buffer)
  writeHeader(view, LaserPointerPacketKind.Hide, packet.seq, packet.sharerHash)
  return data
}

/**
 * Cheap first-byte check so the receiver can dismiss the JSON notification
 * traffic sharing the data channel without decoding anything.
 */
export const isLaserPointerPacket = (payload: Uint8Array): boolean =>
  payload.length >= HIDE_PACKET_LENGTH &&
  payload[0] === LASER_POINTER_MAGIC &&
  (payload[1] === LaserPointerPacketKind.Move ||
    payload[1] === LaserPointerPacketKind.Hide)

export const decodeLaserPointerPacket = (
  payload: Uint8Array
): LaserPointerPacket | undefined => {
  if (!isLaserPointerPacket(payload)) return undefined

  const view = new DataView(
    payload.buffer,
    payload.byteOffset,
    payload.byteLength
  )
  const seq = view.getUint16(2, true)
  const sharerHash = view.getUint32(4, true)

  if (payload[1] === LaserPointerPacketKind.Hide) {
    return payload.length === HIDE_PACKET_LENGTH
      ? { kind: 'hide', seq, sharerHash }
      : undefined
  }

  if (payload.length !== MOVE_PACKET_LENGTH) return undefined

  return {
    kind: 'move',
    seq,
    sharerHash,
    point: {
      x: view.getUint16(8, true) / UINT16_MAX,
      y: view.getUint16(10, true) / UINT16_MAX,
    },
  }
}
