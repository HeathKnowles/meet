export interface LaserPointerPoint {
  /** Normalized video coordinate in [0, 1], 0 = left edge of the picture. */
  x: number
  /** Normalized video coordinate in [0, 1], 0 = top edge of the picture. */
  y: number
}

export type LaserPointerPacket =
  | {
      kind: 'move'
      seq: number
      sharerHash: number
      point: LaserPointerPoint
    }
  | {
      kind: 'hide'
      seq: number
      sharerHash: number
    }

export interface LaserPointerEntry {
  /** LiveKit identity of the participant moving the pointer. */
  identity: string
  /** Hash of the identity of the participant sharing the pointed-at screen. */
  sharerHash: number
  point: LaserPointerPoint
  /** Sender sequence number of the latest accepted packet. */
  seq: number
  /** `performance.now()` when the latest packet was accepted. */
  receivedAt: number
}
