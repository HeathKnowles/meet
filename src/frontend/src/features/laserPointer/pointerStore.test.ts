import { describe, expect, it, vi } from 'vitest'
import { createLaserPointerStore } from './pointerStore'
import type { LaserPointerEntry } from './types'

const entry = (
  overrides: Partial<LaserPointerEntry> = {}
): LaserPointerEntry => ({
  identity: 'alice',
  sharerHash: 1,
  point: { x: 0.5, y: 0.5 },
  seq: 1,
  receivedAt: 0,
  ...overrides,
})

describe('laser pointer store', () => {
  it('accepts newer packets and rejects stale ones', () => {
    const store = createLaserPointerStore()
    expect(store.upsert(entry({ seq: 2 }))).toBe(true)
    expect(store.upsert(entry({ seq: 1, point: { x: 0, y: 0 } }))).toBe(false)
    expect(store.upsert(entry({ seq: 2, point: { x: 0, y: 0 } }))).toBe(false)
    expect(store.getEntry('alice')?.point).toEqual({ x: 0.5, y: 0.5 })
    expect(store.upsert(entry({ seq: 3, point: { x: 0.1, y: 0.2 } }))).toBe(
      true
    )
    expect(store.getEntry('alice')?.point).toEqual({ x: 0.1, y: 0.2 })
  })

  it('notifies subscribers only when the visible set changes', () => {
    const store = createLaserPointerStore()
    const listener = vi.fn()
    store.subscribe(listener)

    store.upsert(entry({ seq: 1 }))
    expect(listener).toHaveBeenCalledTimes(1)
    listener.mockClear()

    // Position update for a known identity: no notification.
    store.upsert(entry({ seq: 2 }))
    expect(listener).not.toHaveBeenCalled()

    store.upsert(entry({ identity: 'bob', seq: 1 }))
    expect(listener).toHaveBeenCalledTimes(1)
    listener.mockClear()

    store.remove('bob')
    expect(listener).toHaveBeenCalledTimes(1)
    listener.mockClear()

    store.remove('bob')
    expect(listener).not.toHaveBeenCalled()
  })

  it('prunes entries older than the fade window', () => {
    const store = createLaserPointerStore()
    store.upsert(entry({ receivedAt: 0 }))
    store.pruneExpired(2000)
    expect(store.getEntry('alice')).toBeDefined()
    store.pruneExpired(2001)
    expect(store.getEntry('alice')).toBeUndefined()

    // Pruning also happens on upsert of other identities.
    store.upsert(entry({ receivedAt: 0 }))
    store.upsert(entry({ identity: 'bob', receivedAt: 5000 }))
    expect(store.getEntry('alice')).toBeUndefined()
    expect(store.getEntry('bob')).toBeDefined()
  })

  it('clears everything and stops notifying after unsubscribe', () => {
    const store = createLaserPointerStore()
    const listener = vi.fn()
    const unsubscribe = store.subscribe(listener)

    store.upsert(entry())
    listener.mockClear()
    unsubscribe()

    store.clear()
    expect(listener).not.toHaveBeenCalled()
    expect(store.listEntries()).toEqual([])
  })

  it('exposes a version that changes with the visible set', () => {
    const store = createLaserPointerStore()
    const before = store.getVersion()
    store.upsert(entry({ seq: 1 }))
    expect(store.getVersion()).toBeGreaterThan(before)
    const afterAdd = store.getVersion()
    store.upsert(entry({ seq: 2 }))
    expect(store.getVersion()).toBe(afterAdd)
  })
})
