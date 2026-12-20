"use client"

import { useCallback, useSyncExternalStore } from "react"

// Display preferences, kept per browser in localStorage for now. Once there
// are accounts, this is the one place to swap in an account-backed store:
// callers only see `usePreference(key, fallback)` → [value, setValue].
//
// The server (and the first client render, during hydration) always sees the
// fallback; useSyncExternalStore then switches to the stored value without a
// hydration mismatch. Changes reach every hook reading the same key, in this
// tab (a custom event) and in other tabs (the storage event).

const CHANGE_EVENT = "fna-preference-change"
const storageKey = (key: string) => `fna:pref:${key}`

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(storageKey(key))
  } catch {
    // Storage can be unavailable (privacy modes); fall back to the default.
    return null
  }
}

export function usePreference(key: string, fallback: boolean): [boolean, (value: boolean) => void] {
  const stored = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  )
  const value = stored === null ? fallback : stored === "true"

  const setValue = useCallback(
    (next: boolean) => {
      try {
        localStorage.setItem(storageKey(key), String(next))
      } catch {
        return
      }
      window.dispatchEvent(new Event(CHANGE_EVENT))
    },
    [key],
  )

  return [value, setValue]
}
