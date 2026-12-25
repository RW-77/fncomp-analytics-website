// Measures text on a canvas, so a graph can fit its labels before drawing them.
// Only right once the font has loaded (use-graph-fonts.ts).
let context: CanvasRenderingContext2D | null = null

export function textWidth(text: string, size: number, weight: number, family: string): number {
  context ??= document.createElement("canvas").getContext("2d")!
  context.font = `${weight} ${size}px ${family}`
  return context.measureText(text).width
}

// Breaks text into lines no wider than `max`, inside a word only if the word
// is wider than a line by itself.
export function wrapText(
  text: string,
  size: number,
  weight: number,
  family: string,
  max: number,
): string[] {
  const fits = (line: string) => textWidth(line, size, weight, family) <= max
  const lines: string[] = []
  let line = ""
  // Not \s, which also splits at the non-breaking spaces.
  for (const word of text.split(" ")) {
    const longer = line ? `${line} ${word}` : word
    if (fits(longer)) {
      line = longer
      continue
    }
    if (line) lines.push(line)
    line = ""
    for (const letter of word) {
      if (line && !fits(line + letter)) {
        lines.push(line)
        line = ""
      }
      line += letter
    }
  }
  return [...lines, line]
}
