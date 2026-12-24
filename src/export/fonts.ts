import boldUrl from '../assets/fonts/Inter-Bold.ttf?url'
import regularUrl from '../assets/fonts/Inter-Regular.ttf?url'

type FontData = { regular: string; bold: string }

let cache: Promise<FontData> | undefined

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

async function load(url: string): Promise<string> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Could not load font ${url} (${res.status})`)
  return toBase64(await res.arrayBuffer())
}

/** Base64 of both Inter weights, fetched once. */
export function fontData(): Promise<FontData> {
  if (!cache) {
    cache = Promise.all([load(regularUrl), load(boldUrl)])
      .then(([regular, bold]) => ({ regular, bold }))
      .catch((err) => {
        cache = undefined
        throw err
      })
  }
  return cache
}

/** `@font-face` rules with base64 data URLs for Inter 400 and 700. */
export async function fontFaceCss(): Promise<string> {
  const { regular, bold } = await fontData()
  const face = (weight: number, data: string) =>
    `@font-face{font-family:'Inter';font-style:normal;font-weight:${weight};src:url(data:font/ttf;base64,${data}) format('truetype');}`
  return face(400, regular) + face(700, bold)
}
