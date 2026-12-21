import { useEffect } from 'react'
import { RoomEvent, type RoomEventCallbacks } from 'livekit-client'
import { useRoomContext } from '@livekit/components-react'
import {
  decodeLaserPointerPacket,
  isLaserPointerPacket,
  isNewerSeq,
} from '../laserPointerCodec'
import { laserPointerEntriesStore } from '../pointerStore'

/**
 * Listens for laser-pointer packets on the room data channel and feeds the
 * pointer store. Mounted once per room (from `VideoConference`).
 */
export const useLaserPointerReceiver = () => {
  const room = useRoomContext()

  useEffect(() => {
    const onDataReceived: RoomEventCallbacks['dataReceived'] = (
      payload,
      sender,
      _kind,
      _topic,
      _encryptionType,
      senderIdentity
    ) => {
      if (!isLaserPointerPacket(payload)) return

      const packet = decodeLaserPointerPacket(payload)
      if (!packet) return

      const identity = sender?.identity ?? senderIdentity
      if (!identity || identity === room.localParticipant.identity) return

      if (packet.kind === 'hide') {
        const existing = laserPointerEntriesStore.getEntry(identity)
        if (!existing || isNewerSeq(existing.seq, packet.seq)) {
          laserPointerEntriesStore.remove(identity)
        }
        return
      }

      laserPointerEntriesStore.upsert({
        identity,
        sharerHash: packet.sharerHash,
        point: packet.point,
        seq: packet.seq,
        receivedAt: performance.now(),
      })
    }

    const onParticipantDisconnected: RoomEventCallbacks['participantDisconnected'] =
      (participant) => {
        laserPointerEntriesStore.remove(participant.identity)
      }

    const onDisconnected: RoomEventCallbacks['disconnected'] = () => {
      laserPointerEntriesStore.clear()
    }

    room.on(RoomEvent.DataReceived, onDataReceived)
    room.on(RoomEvent.ParticipantDisconnected, onParticipantDisconnected)
    room.on(RoomEvent.Disconnected, onDisconnected)
    return () => {
      room.off(RoomEvent.DataReceived, onDataReceived)
      room.off(RoomEvent.ParticipantDisconnected, onParticipantDisconnected)
      room.off(RoomEvent.Disconnected, onDisconnected)
      laserPointerEntriesStore.clear()
    }
  }, [room])
}
