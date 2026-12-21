import {
  getPictureRatio,
  type PictureRatio,
} from '@/features/rooms/livekit/utils/screenShareZoom'
import type { LaserPointerPoint } from './types'

export interface VideoRectLike {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Convert a client point to a normalized point in *video content* space.
 *
 * `videoRect` is the `<video>` element's bounding rect (e.g. from
 * `getBoundingClientRect()`), which already includes any CSS zoom/pan
 * transform applied by the viewer. The shared picture is letterboxed inside
 * that rect by `object-fit: contain`; points falling in the bars (or outside
 * the rect) return `null`.
 */
export const getVideoPointFromClientPoint = ({
  clientX,
  clientY,
  videoRect,
  videoWidth,
  videoHeight,
}: {
  clientX: number
  clientY: number
  videoRect: VideoRectLike
  videoWidth: number
  videoHeight: number
}): LaserPointerPoint | null => {
  if (!videoRect.width || !videoRect.height || !videoWidth || !videoHeight) {
    return null
  }

  const ratio = getPictureRatio(
    videoRect.width,
    videoRect.height,
    videoWidth,
    videoHeight
  )
  const pictureWidth = ratio.x * videoRect.width
  const pictureHeight = ratio.y * videoRect.height
  const pictureLeft = videoRect.left + (videoRect.width - pictureWidth) / 2
  const pictureTop = videoRect.top + (videoRect.height - pictureHeight) / 2

  const x = (clientX - pictureLeft) / pictureWidth
  const y = (clientY - pictureTop) / pictureHeight

  if (x < 0 || x > 1 || y < 0 || y > 1) return null
  return { x, y }
}

/**
 * Convert a video-space point to percentages within the surface that holds
 * the video element, accounting for letterbox bars. The result is meant to
 * be rendered inside the same transformed container as the video so the
 * viewer's own zoom/pan transform applies to the dot as well.
 */
export const getSurfacePercentFromVideoPoint = (
  point: LaserPointerPoint,
  ratio: PictureRatio
): { x: number; y: number } => ({
  x: ((1 - ratio.x) / 2 + ratio.x * point.x) * 100,
  y: ((1 - ratio.y) / 2 + ratio.y * point.y) * 100,
})
