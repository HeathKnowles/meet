import { POINTER_FADE_MS } from './constants'
import { isNewerSeq } from './laserPointerCodec'
import type { LaserPointerEntry } from './types'

/**
 * Module-level store of the pointers currently visible, keyed by sender
 * identity.
 *
 * Deliberately not React state: packets arrive up to 20 times a second per
 * pointer, and overlays poll positions imperatively with
 * `requestAnimationFrame`. Listeners are only notified when the *set* of
 * visible pointers changes (add/remove), which is what React needs to mount
 * or unmount dots; position updates mutate entries in place.
 */
export const createLaserPointerStore = () => {
  const entries = new Map<string, LaserPointerEntry>()
  const listeners = new Set<() => void>()
  let version = 0

  const notify = () => {
    version += 1
    listeners.forEach((listener) => listener())
  }

  const pruneExpired = (now: number): boolean => {
    let removed = false
    entries.forEach((entry, identity) => {
      if (now - entry.receivedAt > POINTER_FADE_MS) {
        entries.delete(identity)
        removed = true
      }
    })
    return removed
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getVersion: () => version,
    getEntry: (identity: string) => entries.get(identity),
    listEntries: () => [...entries.values()],
    /**
     * Record a move packet. Stale or out-of-order packets (the channel is
     * lossy and unordered) are rejected based on the sender sequence.
     * Returns whether the packet was accepted.
     */
    upsert: (entry: LaserPointerEntry): boolean => {
      const pruned = pruneExpired(entry.receivedAt)
      const existing = entries.get(entry.identity)
      if (existing && !isNewerSeq(existing.seq, entry.seq)) {
        if (pruned) notify()
        return false
      }
      entries.set(entry.identity, entry)
      if (!existing || pruned) notify()
      return true
    },
    /**
     * Record the local participant's own pointer without sequence checks.
     * Used by senders for instant local echo on every pointer move, while
     * network packets stay throttled and sequenced separately.
     */
    upsertLocal: (entry: LaserPointerEntry) => {
      const pruned = pruneExpired(entry.receivedAt)
      const existing = entries.get(entry.identity)
      entries.set(entry.identity, entry)
      if (!existing || pruned) notify()
    },
    remove: (identity: string) => {
      if (entries.delete(identity)) notify()
    },
    pruneExpired: (now: number) => {
      if (pruneExpired(now)) notify()
    },
    clear: () => {
      if (entries.size === 0) return
      entries.clear()
      notify()
    },
  }
}

export type LaserPointerStore = ReturnType<typeof createLaserPointerStore>

/** The store shared by the receiver, senders (local echo), and overlays. */
export const laserPointerEntriesStore = createLaserPointerStore()
