import { IBM_Plex_Mono, Lato } from "next/font/google"

// The tables' faces: Lato for column headers (font-head) and IBM Plex Mono for
// numbers (font-num). Their variables are set on the tournament layout's root,
// so only tournament pages load them.
export const lato = Lato({
  subsets: ["latin"],
  variable: "--font-lato",
  weight: ["400", "700"],
})

export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex-mono",
  weight: ["400", "500", "600", "700"],
})
