import { describe, expect, it } from 'vitest'
import {
  decodeLaserPointerPacket,
  encodeLaserPointerHide,
  encodeLaserPointerMove,
  hashIdentity,
  isLaserPointerPacket,
  isNewerSeq,
} from './laserPointerCodec'

describe('laser pointer codec', () => {
  it('round-trips a move packet', () => {
    const packet = encodeLaserPointerMove({
      seq: 42,
      sharerHash: hashIdentity('sharer-1'),
      point: { x: 0.25, y: 0.75 },
    })

    expect(packet).toHaveLength(12)
    const decoded = decodeLaserPointerPacket(packet)
    expect(decoded).toMatchObject({
      kind: 'move',
      seq: 42,
      sharerHash: hashIdentity('sharer-1'),
    })
    expect(decoded).toMatchObject({ kind: 'move' })
    if (decoded?.kind === 'move') {
      expect(decoded.point.x).toBeCloseTo(0.25, 3)
      expect(decoded.point.y).toBeCloseTo(0.75, 3)
    }
  })

  it('round-trips a hide packet', () => {
    const packet = encodeLaserPointerHide({ seq: 7, sharerHash: 123 })

    expect(packet).toHaveLength(8)
    expect(decodeLaserPointerPacket(packet)).toEqual({
      kind: 'hide',
      seq: 7,
      sharerHash: 123,
    })
  })

  it('clamps normalized coordinates to [0, 1]', () => {
    const packet = encodeLaserPointerMove({
      seq: 1,
      sharerHash: 0,
      point: { x: 1.5, y: -0.5 },
    })
    const decoded = decodeLaserPointerPacket(packet)

    expect(decoded).toMatchObject({ point: { x: 1, y: 0 } })
  })

  it('rejects foreign and truncated payloads', () => {
    const json = new TextEncoder().encode('{"type":"reaction"}')
    expect(isLaserPointerPacket(json)).toBe(false)
    expect(decodeLaserPointerPacket(json)).toBeUndefined()
    expect(decodeLaserPointerPacket(new Uint8Array([0x4c, 1]))).toBeUndefined()
    expect(decodeLaserPointerPacket(new Uint8Array(12).fill(0))).toBeUndefined()
  })

  it('hashes identities consistently and distinctly', () => {
    expect(hashIdentity('alice')).toBe(hashIdentity('alice'))
    expect(hashIdentity('alice')).not.toBe(hashIdentity('bob'))
    expect(hashIdentity('ünïcode')).toBeGreaterThanOrEqual(0)
  })

  it('compares sequence numbers modulo 2^16', () => {
    expect(isNewerSeq(1, 2)).toBe(true)
    expect(isNewerSeq(2, 2)).toBe(false)
    expect(isNewerSeq(2, 1)).toBe(false)
    expect(isNewerSeq(65535, 0)).toBe(true)
    expect(isNewerSeq(0, 65535)).toBe(false)
    expect(isNewerSeq(0, 40000)).toBe(false)
  })
})
