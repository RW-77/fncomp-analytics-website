// Measures text on a canvas, so a graph can fit its labels before drawing them.
// Only right once the font has loaded (use-graph-fonts.ts).
let context: CanvasRenderingContext2D | null = null

export function textWidth(text: string, size: number, weight: number, family: string): number {
  context ??= document.createElement("canvas").getContext("2d")!
  context.font = `${weight} ${size}px ${family}`
  return context.measureText(text).width
}

// Breaks text into lines no wider than `max`.
export function wrapText(
  text: string,
  size: number,
  weight: number,
  family: string,
  max: number,
): string[] {
  const lines: string[] = []
  let line = ""
  // Not \s, which also splits at the non-breaking spaces.
  for (const word of text.split(" ")) {
    const longer = line ? `${line} ${word}` : word
    if (line && textWidth(longer, size, weight, family) > max) {
      lines.push(line)
      line = word
    } else line = longer
  }
  return [...lines, line]
}
