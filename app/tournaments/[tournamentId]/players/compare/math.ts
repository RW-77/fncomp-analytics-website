import { statValue, type Dataset } from "../graph/math"
import type { PlayerStat } from "../stats"

// One player's value for one stat, and how it stands.
export type Cell = {
  value: number | null
  isBest: boolean // of the players compared
  rank: number | null // among everyone; ties share one
  percentile: number | null // among everyone, 0 to 100
}

// How the picked players' values for a stat compare with each other and with
// everyone's. First and 100% are the lowest value where lower is better.
export function compareStat(
  data: Dataset,
  stat: PlayerStat,
  ids: string[],
  perMatch: boolean,
): Cell[] {
  const all = new Map(data.rows.map((row) => [row.epicId, statValue(row, stat, data, perMatch)]))
  const everyone = [...all.values()].filter((value) => value !== null)
  const values = ids.map((id) => all.get(id) ?? null)

  const compared = values.filter((value) => value !== null)
  const best = stat.lowerIsBetter ? Math.min(...compared) : Math.max(...compared)
  // Nothing stands out when they're level.
  const hasBest = !stat.neutral && compared.some((value) => value !== best)

  return values.map((value) => {
    if (value === null) return { value, isBest: false, rank: null, percentile: null }
    const higher = everyone.filter((other) => other > value).length
    const lower = everyone.filter((other) => other < value).length
    const [ahead, behind] = stat.lowerIsBetter ? [lower, higher] : [higher, lower]
    const level = everyone.length - 1 - ahead - behind // the others with the same value
    return {
      value,
      isBest: hasBest && value === best,
      // First of everyone level isn't a rank.
      rank: ahead + behind === 0 ? null : ahead + 1,
      // The share of the others they beat, counting half of those level.
      percentile: everyone.length > 1 ? ((behind + level / 2) / (everyone.length - 1)) * 100 : 50,
    }
  })
}
