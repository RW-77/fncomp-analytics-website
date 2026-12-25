"use client"

import { useState, type ReactNode } from "react"
import { Check, ChevronDown } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { foldName } from "@/lib/fold-name"
import { cn } from "@/lib/utils"

export type SearchSelectItem = {
  value: string
  label: string
  icon?: ReactNode
  disabledReason?: string // set when it can't be picked, and shown beside it
}

// A list to pick from, with a search field over it. Picking closes it, unless
// it's for adding several (keepOpen).
export function SearchSelect({
  label,
  items,
  value,
  onSelect,
  placeholder,
  empty,
  keepOpen = false,
  children,
  trigger,
  ...button
}: {
  label: string // names the button for screen readers
  items: SearchSelectItem[]
  value?: string
  onSelect: (value: string) => void
  placeholder: string
  empty: string // shown when the search finds nothing
  keepOpen?: boolean
  children?: ReactNode // what the button says
  trigger?: ReactNode // or a whole button of your own
} & Pick<React.ComponentProps<typeof Button>, "className" | "size" | "disabled">) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <Button
            aria-label={label}
            {...button}
            className={cn("justify-between px-2.5", button.className)}
          >
            <span className="min-w-0 truncate">{children}</span>
            <ChevronDown className="size-3.5 text-ink-2" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className="w-[244px] overflow-hidden rounded-ctl border-edge bg-raised p-0 text-ink shadow-none"
      >
        <Command
          defaultValue={value}
          className="bg-transparent text-ink"
          filter={(_, search, [name = ""] = []) =>
            foldName(name).includes(foldName(search)) ? 1 : 0
          }
        >
          <CommandInput
            placeholder={placeholder}
            aria-label={placeholder}
            className="text-base md:text-control"
          />
          <CommandList className="p-1">
            <CommandEmpty>{empty}</CommandEmpty>
            {items.map((item) => (
              <CommandItem
                key={item.value}
                value={item.value}
                keywords={[item.label]}
                disabled={item.disabledReason !== undefined}
                onSelect={() => {
                  onSelect(item.value)
                  if (!keepOpen) setOpen(false)
                }}
                className="min-h-[30px] cursor-pointer rounded-[3px] py-0 text-control font-medium data-[disabled=true]:text-ink-3 data-[disabled=true]:opacity-100 data-[selected=true]:bg-white/9 data-[selected=true]:text-ink"
              >
                {item.icon}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.disabledReason && (
                  <span className="text-caption text-ink-2">{item.disabledReason}</span>
                )}
                {item.value === value && <Check aria-label="Selected" className="text-gold" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
