import { describe, expect, it } from 'vitest'
import { getLaserPointerPublishIntervalMs } from './laserPointerRate'

describe('getLaserPointerPublishIntervalMs', () => {
  it('publishes at 20 Hz in small rooms', () => {
    expect(getLaserPointerPublishIntervalMs(1)).toBe(50)
    expect(getLaserPointerPublishIntervalMs(10)).toBe(50)
  })

  it('lowers the rate as rooms grow', () => {
    expect(getLaserPointerPublishIntervalMs(11)).toBe(75)
    expect(getLaserPointerPublishIntervalMs(25)).toBe(75)
    expect(getLaserPointerPublishIntervalMs(26)).toBe(100)
    expect(getLaserPointerPublishIntervalMs(50)).toBe(100)
    expect(getLaserPointerPublishIntervalMs(51)).toBe(150)
    expect(getLaserPointerPublishIntervalMs(100)).toBe(150)
    expect(getLaserPointerPublishIntervalMs(101)).toBe(200)
    expect(getLaserPointerPublishIntervalMs(10_000)).toBe(200)
  })

  it('never returns a non-positive interval', () => {
    expect(getLaserPointerPublishIntervalMs(0)).toBe(50)
  })
})
