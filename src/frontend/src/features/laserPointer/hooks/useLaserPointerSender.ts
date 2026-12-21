import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useSnapshot } from 'valtio'
import { useRoomContext } from '@livekit/components-react'
import { laserPointerStore } from '@/stores/laserPointer'
import {
  encodeLaserPointerHide,
  encodeLaserPointerMove,
  hashIdentity,
} from '../laserPointerCodec'
import { getLaserPointerPublishIntervalMs } from '../laserPointerRate'
import { getVideoPointFromClientPoint } from '../laserPointerCoordinates'
import { laserPointerEntriesStore } from '../pointerStore'
import type { LaserPointerPoint } from '../types'

const QUANTIZE_MAX = 0xffff

const quantize = (point: LaserPointerPoint) => ({
  x: Math.round(point.x * QUANTIZE_MAX),
  y: Math.round(point.y * QUANTIZE_MAX),
})

// One sequence counter for every sender surface (several share tiles can be
// mounted at once): receivers order packets per sender identity, so a
// per-surface counter restarting at 0 would look stale and get dropped.
let laserPointerSeq = 0

/**
 * Captures pointer movement over a screen-share surface and publishes it to
 * the room as lossy data packets, throttled adaptively by room size and
 * de-duplicated on the quantized position. The local dot is echoed into the
 * store immediately so it tracks the mouse with no round trip.
 */
export const useLaserPointerSender = ({
  sharerIdentity,
  surfaceRef,
}: {
  sharerIdentity: string
  surfaceRef: RefObject<HTMLElement | null>
}) => {
  const room = useRoomContext()
  const { isEnabled } = useSnapshot(laserPointerStore)
  const sharerHash = useMemo(
    () => hashIdentity(sharerIdentity),
    [sharerIdentity]
  )

  const lastPublishedAtRef = useRef(0)
  const lastPublishedQuantizedRef = useRef<{ x: number; y: number } | null>(
    null
  )
  const pendingPointRef = useRef<LaserPointerPoint | null>(null)
  const trailingTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  )
  const isActiveRef = useRef(false)

  const nextSeq = useCallback(() => {
    laserPointerSeq = (laserPointerSeq + 1) & QUANTIZE_MAX
    return laserPointerSeq
  }, [])

  const publish = useCallback(
    (data: Uint8Array<ArrayBuffer>) => {
      void room.localParticipant
        .publishData(data, { reliable: false })
        .catch(() => undefined)
    },
    [room]
  )

  const sendHide = useCallback(() => {
    if (!isActiveRef.current) return
    isActiveRef.current = false
    lastPublishedQuantizedRef.current = null
    pendingPointRef.current = null
    publish(encodeLaserPointerHide({ seq: nextSeq(), sharerHash }))
    laserPointerEntriesStore.remove(room.localParticipant.identity)
  }, [publish, nextSeq, room, sharerHash])

  const sendMove = useCallback(
    (point: LaserPointerPoint) => {
      const quantized = quantize(point)
      const last = lastPublishedQuantizedRef.current
      if (last && last.x === quantized.x && last.y === quantized.y) return

      lastPublishedQuantizedRef.current = quantized
      lastPublishedAtRef.current = performance.now()
      isActiveRef.current = true
      const seq = nextSeq()
      publish(encodeLaserPointerMove({ seq, sharerHash, point }))
      laserPointerEntriesStore.upsertLocal({
        identity: room.localParticipant.identity,
        sharerHash,
        point,
        seq,
        receivedAt: performance.now(),
      })
    },
    [publish, nextSeq, room, sharerHash]
  )

  useEffect(() => {
    const surface = surfaceRef.current
    if (!isEnabled || !surface || !sharerIdentity) return

    const flushPending = () => {
      trailingTimerRef.current = undefined
      const pending = pendingPointRef.current
      pendingPointRef.current = null
      if (pending) sendMove(pending)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const video = surface.querySelector('video')
      if (!video || !video.videoWidth || !video.videoHeight) return

      const point = getVideoPointFromClientPoint({
        clientX: event.clientX,
        clientY: event.clientY,
        videoRect: video.getBoundingClientRect(),
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
      })
      if (!point) return

      // Local echo first: unthrottled, so the own dot follows the mouse even
      // between network publishes.
      laserPointerEntriesStore.upsertLocal({
        identity: room.localParticipant.identity,
        sharerHash,
        point,
        seq: laserPointerSeq,
        receivedAt: performance.now(),
      })
      isActiveRef.current = true

      const interval = getLaserPointerPublishIntervalMs(
        room.remoteParticipants.size + 1
      )
      const elapsed = performance.now() - lastPublishedAtRef.current
      if (elapsed >= interval) {
        sendMove(point)
      } else {
        pendingPointRef.current = point
        if (!trailingTimerRef.current) {
          trailingTimerRef.current = setTimeout(
            flushPending,
            interval - elapsed
          )
        }
      }
    }

    const onPointerLeave = () => {
      if (trailingTimerRef.current) {
        clearTimeout(trailingTimerRef.current)
        trailingTimerRef.current = undefined
      }
      // Flush the final position (if not a duplicate), then hide: receivers
      // would fade the dot within two seconds, but an explicit hide clears
      // it immediately when it does arrive.
      const pending = pendingPointRef.current
      pendingPointRef.current = null
      if (pending) sendMove(pending)
      sendHide()
    }

    surface.addEventListener('pointermove', onPointerMove)
    surface.addEventListener('pointerleave', onPointerLeave)
    return () => {
      surface.removeEventListener('pointermove', onPointerMove)
      surface.removeEventListener('pointerleave', onPointerLeave)
      if (trailingTimerRef.current) {
        clearTimeout(trailingTimerRef.current)
        trailingTimerRef.current = undefined
      }
      sendHide()
    }
  }, [
    isEnabled,
    surfaceRef,
    room,
    sharerIdentity,
    sharerHash,
    sendHide,
    sendMove,
  ])

  return { isEnabled }
}
