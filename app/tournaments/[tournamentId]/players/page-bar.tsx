"use client"

import { useState, type ReactNode } from "react"
import { ArrowLeft, Download } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const MAX_TITLE = 80

// A title that writes itself until someone types their own.
export function useTitle(automatic: string) {
  const [custom, setCustom] = useState<string | null>(null)
  return {
    text: custom ?? automatic, // in the field
    drawn: custom?.trim() || automatic,
    isCustom: custom !== null && custom !== automatic,
    change: setCustom,
    reset: () => setCustom(null),
  }
}

// Across the top of what the picks opened, a graph or a comparison: back to the
// table, the title, any controls of its own (children), and Save.
export function PageBar({
  title,
  onBack,
  onSave,
  children,
}: {
  title: ReturnType<typeof useTitle>
  onBack: () => void
  onSave: () => Promise<void>
  children?: ReactNode
}) {
  const [saving, setSaving] = useState<"no" | "saving" | "failed">("no")
  const save = async () => {
    setSaving("saving")
    try {
      await onSave()
      setSaving("no")
    } catch (error) {
      console.error(error)
      setSaving("failed")
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-[7px] px-3.5 py-2.5">
      <Button onClick={onBack}>
        <ArrowLeft />
        Back to table
      </Button>
      {/* Where they don’t all fit, Save stays beside Back, and the title and
          controls take a line each under them. */}
      <div className="flex min-w-0 flex-[1_1_260px] items-center gap-2.5 max-lg:order-1 max-lg:basis-full">
        <Input
          aria-label="Title"
          maxLength={MAX_TITLE}
          className="max-w-[430px] px-[11px] font-title font-bold md:text-[16.5px]"
          value={title.text}
          onChange={(event) => title.change(event.target.value)}
        />
        {title.isCustom && (
          <button
            type="button"
            onClick={title.reset}
            className="cursor-pointer text-control whitespace-nowrap text-ink-2 underline hover:text-ink focus-visible:outline-2 focus-visible:outline-white"
          >
            Reset title
          </button>
        )}
      </div>
      {children && <div className="max-lg:order-2">{children}</div>}
      <Button
        variant="primary"
        onClick={save}
        disabled={saving === "saving"}
        className="max-lg:ml-auto lg:ml-1.5"
      >
        <Download />
        Save
      </Button>
      {saving === "failed" && (
        <p role="alert" className="order-last basis-full text-control text-[#ff9d8f] md:text-right">
          Couldn’t make the image. Try saving it again.
        </p>
      )}
    </div>
  )
}
