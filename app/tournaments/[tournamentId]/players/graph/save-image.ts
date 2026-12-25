// Turns a graph's SVG into a PNG and downloads it.
//
// A browser can report an SVG with its own fonts as loaded before the fonts
// are, and any text still waiting comes out blank. So the SVG supplies only the
// shapes. The text is drawn onto the canvas afterwards, where it sits on the
// page, in the page's own fonts once they're known to have loaded.

type DrawnText = {
  text: string
  weight: string
  family: string
  size: number
  x: number
  y: number
  toSvg: DOMMatrix // from the element's own coordinates to the SVG's
  fill: string
  outline: { color: string; width: number } | null
}

// Not in the image: what follows the pointer.
const SCREEN_ONLY = "[data-screen-only]"

function readText(svg: SVGSVGElement): DrawnText[] {
  const fromScreen = svg.getScreenCTM()!.inverse()
  return [...svg.querySelectorAll("text")]
    .filter((element) => element.textContent?.trim() && !element.closest(SCREEN_ONLY))
    .map((element) => {
      const style = getComputedStyle(element)
      // Where the first letter starts, so centered and right-aligned text needs
      // no special care.
      const start = element.getStartPositionOfChar(0)
      return {
        text: element.textContent!,
        weight: style.fontWeight,
        family: style.fontFamily,
        size: parseFloat(style.fontSize),
        x: start.x,
        y: start.y,
        toSvg: fromScreen.multiply(element.getScreenCTM()!),
        fill: style.fill,
        outline:
          style.stroke === "none"
            ? null
            : { color: style.stroke, width: parseFloat(style.strokeWidth) },
      }
    })
}

const fontOf = (text: DrawnText) => `${text.weight} ${text.size}px ${text.family}`

async function loadImage(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

async function drawImage(svg: SVGSVGElement, scale: number): Promise<Blob> {
  const { width, height } = svg.viewBox.baseVal
  const texts = readText(svg)
  const pictures = await Promise.all(
    [...svg.querySelectorAll("image")].map(async (element) => ({
      image: await loadImage(element.href.baseVal),
      x: element.x.baseVal.value,
      y: element.y.baseVal.value,
      width: element.width.baseVal.value,
      height: element.height.baseVal.value,
    })),
  )
  // Passing the text loads the part of the font that covers it: names use
  // letters from several alphabets, which are in separate files.
  await Promise.all(texts.map((text) => document.fonts.load(fontOf(text), text.text)))

  const shapes = svg.cloneNode(true) as SVGSVGElement
  shapes.setAttribute("width", String(width * scale))
  shapes.setAttribute("height", String(height * scale))
  shapes.removeAttribute("style")
  for (const element of shapes.querySelectorAll(`text, image, ${SCREEN_ONLY}`)) element.remove()
  const markup = new XMLSerializer().serializeToString(shapes)
  const drawing = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`)

  const canvas = document.createElement("canvas")
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext("2d")!
  context.imageSmoothingQuality = "high"
  context.drawImage(drawing, 0, 0, canvas.width, canvas.height)
  context.scale(scale, scale)
  for (const { image, x, y, width, height } of pictures) {
    context.drawImage(image, x, y, width, height)
  }
  context.lineJoin = "round"
  for (const text of texts) {
    context.save()
    context.transform(...matrix(text.toSvg))
    context.font = fontOf(text)
    if (text.outline) {
      context.strokeStyle = text.outline.color
      context.lineWidth = text.outline.width
      context.strokeText(text.text, text.x, text.y)
    }
    context.fillStyle = text.fill
    context.fillText(text.text, text.x, text.y)
    context.restore()
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The canvas gave no image"))),
      "image/png",
    ),
  )
}
const matrix = (m: DOMMatrix) => [m.a, m.b, m.c, m.d, m.e, m.f] as const

// "DMG Dealt, ranks 11–20" → "dmg-dealt-ranks-11-20.png"
export function fileName(title: string): string {
  const name = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
  return `${name || "graph"}.png`
}

// `scale` is the image's pixels per unit of the SVG.
export async function saveImage(svg: SVGSVGElement, scale: number, title: string) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(await drawImage(svg, scale))
  link.download = fileName(title)
  link.click()
  // The download needs the address a moment longer.
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
