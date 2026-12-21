import { useTranslation } from 'react-i18next'
import { RiFlashlightLine } from '@remixicon/react'
import { useCallback } from 'react'
import { useSnapshot } from 'valtio'
import { Track } from 'livekit-client'
import { useTracks } from '@livekit/components-react'
import { ToggleButton } from '@/primitives'
import { type ButtonRecipeProps } from '@/primitives/buttonRecipe'
import { ToggleButtonProps } from '@/primitives/ToggleButton'
import { useRegisterKeyboardShortcut } from '@/features/shortcuts/useRegisterKeyboardShortcut'
import { useScreenReaderAnnounce } from '@/hooks/useScreenReaderAnnounce'
import { laserPointerStore, toggleLaserPointer } from '@/stores/laserPointer'

type Props = Pick<NonNullable<ButtonRecipeProps>, 'variant'> & ToggleButtonProps

export const LaserPointerToggle = ({
  variant = 'primaryDark',
  onPress,
  ...props
}: Props) => {
  const { t } = useTranslation('rooms', { keyPrefix: 'controls.laserPointer' })
  const { isEnabled } = useSnapshot(laserPointerStore)
  const announce = useScreenReaderAnnounce()

  // A pointer only makes sense while a screen is shared.
  const screenShareTracks = useTracks(
    [{ source: Track.Source.ScreenShare, withPlaceholder: false }],
    { onlySubscribed: false }
  )
  const isScreenShared = screenShareTracks.length > 0

  const toggle = useCallback(() => {
    const enabled = toggleLaserPointer()
    announce(t(enabled ? 'on' : 'off'), 'polite')
  }, [announce, t])

  useRegisterKeyboardShortcut({
    id: 'toggle-laser-pointer',
    handler: toggle,
    isDisabled: !isScreenShared,
  })

  const tooltipLabel = isEnabled ? 'stop' : 'start'

  return (
    <ToggleButton
      {...props}
      square
      variant={variant}
      aria-label={t(tooltipLabel)}
      tooltip={t(tooltipLabel)}
      isSelected={isEnabled}
      isDisabled={!isScreenShared}
      onPress={(e) => {
        if (isScreenShared) toggle()
        onPress?.(e)
      }}
      data-attr={`controls-laser-pointer-${tooltipLabel}`}
    >
      <RiFlashlightLine />
    </ToggleButton>
  )
}
