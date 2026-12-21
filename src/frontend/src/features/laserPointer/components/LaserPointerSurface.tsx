import { useRef, type ReactNode } from 'react'
import { css } from '@/styled-system/css'
import { useLaserPointerSender } from '../hooks/useLaserPointerSender'
import { LaserPointerOverlay } from './LaserPointerOverlay'

/**
 * Wrapper for screen-share tiles that do not go through the zoomable video
 * surface (local share, picture-in-picture): captures pointer movement for
 * sending and renders remote pointers over the video.
 */
export const LaserPointerSurface = ({
  sharerIdentity,
  children,
}: {
  sharerIdentity: string
  children: ReactNode
}) => {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const { isEnabled } = useLaserPointerSender({
    sharerIdentity,
    surfaceRef,
  })

  return (
    <div
      ref={surfaceRef}
      className={css({
        position: 'relative',
        width: '100%',
        height: '100%',
        cursor: isEnabled ? 'none' : undefined,
      })}
    >
      {children}
      <LaserPointerOverlay sharerIdentity={sharerIdentity} />
    </div>
  )
}
