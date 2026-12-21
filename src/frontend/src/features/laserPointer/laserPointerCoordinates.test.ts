import { describe, expect, it } from 'vitest'
import {
  getSurfacePercentFromVideoPoint,
  getVideoPointFromClientPoint,
} from './laserPointerCoordinates'

describe('getVideoPointFromClientPoint', () => {
  it('maps the center of a full-bleed video', () => {
    expect(
      getVideoPointFromClientPoint({
        clientX: 500,
        clientY: 250,
        videoRect: { left: 0, top: 0, width: 1000, height: 500 },
        videoWidth: 1920,
        videoHeight: 960,
      })
    ).toEqual({ x: 0.5, y: 0.5 })
  })

  it('accounts for horizontal letterbox bars', () => {
    // 1000x1000 surface, 2:1 video -> picture is 1000x500 at y=250..750.
    const base = {
      videoRect: { left: 0, top: 0, width: 1000, height: 1000 },
      videoWidth: 1920,
      videoHeight: 960,
    }
    expect(
      getVideoPointFromClientPoint({ clientX: 0, clientY: 250, ...base })
    ).toEqual({ x: 0, y: 0 })
    expect(
      getVideoPointFromClientPoint({ clientX: 1000, clientY: 750, ...base })
    ).toEqual({ x: 1, y: 1 })
    // In the bars: not part of the picture.
    expect(
      getVideoPointFromClientPoint({ clientX: 500, clientY: 100, ...base })
    ).toBeNull()
    expect(
      getVideoPointFromClientPoint({ clientX: 500, clientY: 900, ...base })
    ).toBeNull()
  })

  it('accounts for vertical letterbox bars and offsets', () => {
    // 1000x500 surface at (100, 50), 1:2 video -> picture is 250x500
    // centered horizontally at x=475..725.
    const base = {
      videoRect: { left: 100, top: 50, width: 1000, height: 500 },
      videoWidth: 960,
      videoHeight: 1920,
    }
    expect(
      getVideoPointFromClientPoint({ clientX: 475, clientY: 50, ...base })
    ).toEqual({ x: 0, y: 0 })
    expect(
      getVideoPointFromClientPoint({ clientX: 725, clientY: 550, ...base })
    ).toEqual({ x: 1, y: 1 })
    expect(
      getVideoPointFromClientPoint({ clientX: 200, clientY: 300, ...base })
    ).toBeNull()
  })

  it('returns null for degenerate geometry', () => {
    expect(
      getVideoPointFromClientPoint({
        clientX: 0,
        clientY: 0,
        videoRect: { left: 0, top: 0, width: 0, height: 100 },
        videoWidth: 100,
        videoHeight: 100,
      })
    ).toBeNull()
    expect(
      getVideoPointFromClientPoint({
        clientX: 0,
        clientY: 0,
        videoRect: { left: 0, top: 0, width: 100, height: 100 },
        videoWidth: 0,
        videoHeight: 100,
      })
    ).toBeNull()
  })
})

describe('getSurfacePercentFromVideoPoint', () => {
  it('offsets points by the letterbox bars', () => {
    const ratio = { x: 0.5, y: 1 }
    expect(getSurfacePercentFromVideoPoint({ x: 0, y: 0 }, ratio)).toEqual({
      x: 25,
      y: 0,
    })
    expect(getSurfacePercentFromVideoPoint({ x: 1, y: 1 }, ratio)).toEqual({
      x: 75,
      y: 100,
    })
    expect(getSurfacePercentFromVideoPoint({ x: 0.5, y: 0.5 }, ratio)).toEqual({
      x: 50,
      y: 50,
    })
  })

  it('is the inverse of getVideoPointFromClientPoint', () => {
    const ratio = { x: 1, y: 0.5 }
    const percent = getSurfacePercentFromVideoPoint({ x: 0.2, y: 0.8 }, ratio)
    expect(
      getVideoPointFromClientPoint({
        clientX: (percent.x / 100) * 1000,
        clientY: (percent.y / 100) * 1000,
        videoRect: { left: 0, top: 0, width: 1000, height: 1000 },
        videoWidth: 1920,
        videoHeight: 960,
      })
    ).toEqual({ x: 0.2, y: 0.8 })
  })
})
