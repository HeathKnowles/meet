import { proxy } from 'valtio'

type State = {
  isEnabled: boolean
}

/** Whether the local participant's laser pointer is on (low-frequency UI state). */
export const laserPointerStore = proxy<State>({
  isEnabled: false,
})

export const setLaserPointerEnabled = (isEnabled: boolean): void => {
  laserPointerStore.isEnabled = isEnabled
}

export const toggleLaserPointer = (): boolean => {
  laserPointerStore.isEnabled = !laserPointerStore.isEnabled
  return laserPointerStore.isEnabled
}
