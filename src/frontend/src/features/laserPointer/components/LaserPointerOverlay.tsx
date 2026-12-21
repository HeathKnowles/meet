import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { useRoomContext } from '@livekit/components-react'
import { css } from '@/styled-system/css'
import {
  FULL_PICTURE_RATIO,
  getPictureRatio,
  type PictureRatio,
} from '@/features/rooms/livekit/utils/screenShareZoom'
import { getParticipantColor } from '@/features/rooms/utils/getParticipantColor'
import { getParticipantName } from '@/features/rooms/utils/getParticipantName'
import {
  POINTER_FADE_MS,
  POINTER_FADE_START_MS,
  POINTER_SMOOTHING_TAU_MS,
} from '../constants'
import { hashIdentity } from '../laserPointerCodec'
import { getSurfacePercentFromVideoPoint } from '../laserPointerCoordinates'
import { laserPointerEntriesStore } from '../pointerStore'
import type { LaserPointerPoint } from '../types'

const PRUNE_INTERVAL_MS = 250

/**
 * Renders every pointer aimed at `sharerIdentity`'s screen inside the
 * container holding that screen's `<video>` element. Must be a child of the
 * video's (possibly zoom-transformed) container so the viewer's own zoom and
 * pan apply to the dots too.
 *
 * Positions are updated imperatively in a `requestAnimationFrame` loop:
 * packets arrive at 5–20 Hz, this smooths them to display rate and fades
 * pointers out after inactivity, without re-rendering React on every packet.
 */
export const LaserPointerOverlay = ({
  sharerIdentity,
}: {
  sharerIdentity: string
}) => {
  const { t } = useTranslation('rooms')
  const room = useRoomContext()
  const sharerHash = useMemo(
    () => hashIdentity(sharerIdentity),
    [sharerIdentity]
  )

  // Re-render only when the *set* of visible pointers changes.
  useSyncExternalStore(
    laserPointerEntriesStore.subscribe,
    laserPointerEntriesStore.getVersion,
    laserPointerEntriesStore.getVersion
  )

  const containerRef = useRef<HTMLDivElement>(null)
  const sizeRef = useRef({ width: 0, height: 0 })
  const ratioRef = useRef<PictureRatio>(FULL_PICTURE_RATIO)
  const smoothedRef = useRef(new Map<string, LaserPointerPoint>())
  const dotRefs = useRef(new Map<string, HTMLDivElement>())

  const entries = laserPointerEntriesStore
    .listEntries()
    .filter((entry) => entry.sharerHash === sharerHash)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const measure = () => {
      sizeRef.current = {
        width: container.clientWidth,
        height: container.clientHeight,
      }
    }
    measure()
    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(container)

    let rafId = 0
    let lastFrameAt = performance.now()
    let lastPruneAt = 0

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick)
      const dt = Math.min(now - lastFrameAt, 100)
      lastFrameAt = now

      const video = container.parentElement?.querySelector('video')
      const { width, height } = sizeRef.current
      if (video && video.videoWidth && video.videoHeight && width && height) {
        ratioRef.current = getPictureRatio(
          width,
          height,
          video.videoWidth,
          video.videoHeight
        )
      }

      const visible = laserPointerEntriesStore
        .listEntries()
        .filter((entry) => entry.sharerHash === sharerHash)
      const visibleIds = new Set(visible.map((entry) => entry.identity))
      const alpha = 1 - Math.exp(-dt / POINTER_SMOOTHING_TAU_MS) || 1

      visible.forEach((entry) => {
        let smoothed = smoothedRef.current.get(entry.identity)
        if (!smoothed) {
          smoothed = { ...entry.point }
          smoothedRef.current.set(entry.identity, smoothed)
        }
        smoothed.x += (entry.point.x - smoothed.x) * alpha
        smoothed.y += (entry.point.y - smoothed.y) * alpha

        const dot = dotRefs.current.get(entry.identity)
        if (!dot) return
        const percent = getSurfacePercentFromVideoPoint(
          smoothed,
          ratioRef.current
        )
        dot.style.left = `${percent.x}%`
        dot.style.top = `${percent.y}%`

        const idleMs = now - entry.receivedAt
        dot.style.opacity =
          idleMs <= POINTER_FADE_START_MS
            ? '1'
            : `${Math.max(
                0,
                1 -
                  (idleMs - POINTER_FADE_START_MS) /
                    (POINTER_FADE_MS - POINTER_FADE_START_MS)
              )}`
      })

      smoothedRef.current.forEach((_point, identity) => {
        if (!visibleIds.has(identity)) smoothedRef.current.delete(identity)
      })

      if (now - lastPruneAt > PRUNE_INTERVAL_MS) {
        lastPruneAt = now
        laserPointerEntriesStore.pruneExpired(now)
      }
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
    }
  }, [sharerHash])

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={css({
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      })}
    >
      {entries.map((entry) => {
        const isLocal = entry.identity === room.localParticipant.identity
        const participant = isLocal
          ? room.localParticipant
          : room.getParticipantByIdentity(entry.identity)
        const color = participant ? getParticipantColor(participant) : undefined
        const label = isLocal
          ? t('controls.laserPointer.you')
          : participant
            ? getParticipantName(participant)
            : entry.identity

        return (
          <div
            key={entry.identity}
            ref={(el) => {
              if (el) dotRefs.current.set(entry.identity, el)
              else dotRefs.current.delete(entry.identity)
            }}
            className={css({
              position: 'absolute',
              display: 'flex',
              alignItems: 'center',
              transform: 'translateY(-50%)',
              willChange: 'left, top, opacity',
            })}
            style={{
              left: `${entry.point.x * 100}%`,
              top: `${entry.point.y * 100}%`,
            }}
          >
            <div
              className={css({
                width: '14px',
                height: '14px',
                borderRadius: '50%',
                border: '2px solid white',
                boxShadow: '0 1px 4px rgba(0, 0, 0, 0.45)',
                flexShrink: 0,
                marginLeft: '-7px',
              })}
              style={{ backgroundColor: color }}
            />
            <span
              className={css({
                marginLeft: '4px',
                paddingX: '0.375rem',
                paddingY: '0.0625rem',
                borderRadius: '999px',
                backgroundColor: 'primaryDark.100',
                color: 'white',
                fontSize: '11px',
                fontWeight: 500,
                lineHeight: '16px',
                whiteSpace: 'nowrap',
                maxWidth: '10rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                boxShadow: '0 1px 4px rgba(0, 0, 0, 0.3)',
              })}
            >
              {label}
            </span>
          </div>
        )
      })}
    </div>
  )
}
