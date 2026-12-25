"use client"

import { useEffect, useState } from "react"

import { flagCode } from "@/lib/flags"

// Flags to draw inside an SVG, as data URLs by flag token. The files are the
// ones <Flag> uses, but they don't state a size, and without one some browsers
// won't draw them onto the canvas an image is saved from.
const loading = new Map<string, Promise<string>>()

function loadFlag(token: string | null): Promise<string> {
  const code = flagCode(token) ?? ""
  const flag = loading.get(code) ?? fetchFlag(code)
  loading.set(code, flag)
  // One that failed can be tried again.
  flag.catch(() => loading.delete(code))
  return flag
}

async function fetchFlag(code: string): Promise<string> {
  const response = await fetch(code ? flagUrl(code) : "/flags/global.svg")
  if (!response.ok) throw new Error(`Flag ${code}: ${response.status}`)
  const svg = new DOMParser().parseFromString(await response.text(), "image/svg+xml")
  svg.documentElement.setAttribute("width", "640")
  svg.documentElement.setAttribute("height", "480")
  const markup = new XMLSerializer().serializeToString(svg)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
}

// flag-icons' stylesheet is the only place that knows its files' addresses.
function flagUrl(code: string): string {
  const element = document.createElement("span")
  element.className = `fi fi-${code}`
  document.body.append(element)
  const url = getComputedStyle(element).backgroundImage.match(/url\("?(.*?)"?\)/)?.[1]
  element.remove()
  return url ?? "/flags/global.svg"
}

export function useFlags(tokens: (string | null)[]): ReadonlyMap<string | null, string> {
  const [flags, setFlags] = useState<ReadonlyMap<string | null, string>>(new Map())
  const key = JSON.stringify([...new Set(tokens)])
  useEffect(() => {
    let current = true
    for (const token of JSON.parse(key) as (string | null)[]) {
      loadFlag(token)
        .then((flag) => current && setFlags((flags) => new Map(flags).set(token, flag)))
        // The name stands without its flag.
        .catch(() => {})
    }
    return () => {
      current = false
    }
  }, [key])
  return flags
}
