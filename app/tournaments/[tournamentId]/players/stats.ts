import {
  Crosshair,
  Hammer,
  HandHeart,
  HeartPulse,
  Percent,
  PersonStanding,
  PieChart,
  RotateCcw,
  Scale,
  Shield,
  Skull,
  Sword,
  Target,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react"

// Every stat on the players tab: what it's called, how it's written, and where
// it's explained. The table's columns come from this list, in this order, so a
// new stat is one entry here plus its number in lib/stats.ts (and the filters
// it supports in lib/stat-capabilities.ts).
export type PlayerStat = {
  key: string // its field on PlayerRow
  label: string // its full name
  header: string // its name over the column, where width is tight
  group: string // its heading in the column manager
  description: string
  icon: LucideIcon
  docHref: string
  // How it's written. A ratio or percent is worked out from two totals, so
  // it's never added up, averaged or divided by a number of matches.
  kind: "count" | "duration" | "ratio" | "percent"
  // Set where a higher value is plainly better: the heatmap tints these.
  higherIsBetter?: boolean
  lowerIsBetter?: boolean // ranked and compared from the lowest
  neutral?: boolean // neither more nor fewer is better: Compare marks no best
  // A derived metric rather than a raw count.
  advanced?: boolean
}

const count = (value: number) =>
  Number.isInteger(value)
    ? value.toLocaleString()
    : value.toLocaleString(undefined, { maximumFractionDigits: 1 })

// Seconds as "1h 25m" ("0h 49m" under an hour, so the column reads evenly).
const duration = (value: number) => {
  const minutes = Math.round(value / 60)
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

const FORMATS: Record<PlayerStat["kind"], (value: number) => string> = {
  count,
  duration,
  ratio: (value) => value.toFixed(2),
  percent: (value) => `${value.toFixed(1)}%`,
}

export const formatStat = (stat: PlayerStat, value: number) => FORMATS[stat.kind](value)

export const isRatio = (stat: PlayerStat) => stat.kind === "ratio" || stat.kind === "percent"

export const PLAYER_STATS: PlayerStat[] = [
  {
    key: "eliminations",
    label: "Elims",
    header: "Elims",
    group: "Combat",
    description: "Total eliminations.",
    icon: Skull,
    docHref: "/docs/basic-statistics",
    kind: "count",
    higherIsBetter: true,
  },
  {
    key: "damageDealt",
    label: "DMG Dealt",
    header: "DMG Dealt",
    group: "Damage",
    description: "Total damage dealt to opponents.",
    icon: Sword,
    docHref: "/docs/basic-statistics",
    kind: "count",
    higherIsBetter: true,
  },
  {
    key: "damageReceived",
    label: "DMG Received",
    header: "DMG Received",
    group: "Damage",
    description: "Total damage taken.",
    icon: Shield,
    docHref: "/docs/basic-statistics",
    kind: "count",
    lowerIsBetter: true,
  },
  {
    key: "damageRatio",
    label: "DMG Ratio",
    header: "DMG Ratio",
    group: "Damage",
    description: "Damage dealt divided by damage received.",
    icon: Scale,
    docHref: "/docs/basic-statistics",
    kind: "ratio",
    higherIsBetter: true,
  },
  {
    key: "shotsTaken",
    label: "Shots",
    header: "Shots",
    group: "Accuracy",
    description: "Total shots taken.",
    icon: Crosshair,
    docHref: "/docs/basic-statistics",
    kind: "count",
  },
  {
    key: "damageContribution",
    label: "DMG Contribution",
    header: "DMG Contrib",
    group: "Damage",
    description: "Total damage contribution onto team eliminations.",
    icon: PieChart,
    docHref: "/docs/dce",
    kind: "count",
    higherIsBetter: true,
    advanced: true,
  },
  {
    key: "assists",
    label: "Assists",
    header: "Assists",
    group: "Combat",
    description: "Assists onto team eliminations.",
    icon: Users,
    docHref: "/docs/assists",
    kind: "count",
    higherIsBetter: true,
    advanced: true,
  },
  {
    key: "shotAttempts",
    label: "Shot Attempts",
    header: "Shot Attempts",
    group: "Accuracy",
    description: "Total shots attempted onto exposed enemy players.",
    icon: Target,
    docHref: "/docs/shot-attempts",
    kind: "count",
    advanced: true,
  },
  {
    key: "accuracy",
    label: "Accuracy",
    header: "Accuracy",
    group: "Accuracy",
    description: "Percentage of shots that landed.",
    icon: Percent,
    docHref: "/docs/accuracy",
    kind: "percent",
    higherIsBetter: true,
    advanced: true,
  },
  {
    key: "timeAlive",
    label: "Time Alive",
    header: "Time Alive",
    group: "Utility",
    description: "Total time spent alive, summed across matches.",
    icon: Timer,
    docHref: "/docs/basic-statistics",
    kind: "duration",
    higherIsBetter: true,
  },
  {
    key: "buildsPlaced",
    label: "Builds Placed",
    header: "Builds Placed",
    group: "Utility",
    description: "Structures placed.",
    icon: Hammer,
    docHref: "/docs/basic-statistics",
    kind: "count",
  },
  {
    key: "rebooted",
    label: "Rebooted",
    header: "Rebooted",
    group: "Utility",
    description: "Times this player was rebooted back into the match.",
    icon: RotateCcw,
    docHref: "/docs/basic-statistics",
    kind: "count",
    neutral: true,
  },
  {
    key: "rebootedOthers",
    label: "Rebooted Others",
    header: "Rebooted Others",
    group: "Utility",
    description: "Times this player rebooted a teammate.",
    icon: HeartPulse,
    docHref: "/docs/basic-statistics",
    kind: "count",
    higherIsBetter: true,
  },
  {
    key: "revived",
    label: "Revived",
    header: "Revived",
    group: "Utility",
    description: "Times this player was revived from a knockdown.",
    icon: PersonStanding,
    docHref: "/docs/basic-statistics",
    kind: "count",
    neutral: true,
  },
  {
    key: "revivedOthers",
    label: "Revived Others",
    header: "Revived Others",
    group: "Utility",
    description: "Times this player revived a knocked teammate.",
    icon: HandHeart,
    docHref: "/docs/basic-statistics",
    kind: "count",
    higherIsBetter: true,
  },
]

const BY_KEY = new Map(PLAYER_STATS.map((stat) => [stat.key, stat]))

export function getStat(key: string): PlayerStat {
  const stat = BY_KEY.get(key)
  if (!stat) throw new Error(`Unknown stat: ${key}`)
  return stat
}
