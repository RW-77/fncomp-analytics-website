import { IBM_Plex_Mono, Lato } from "next/font/google"

// The players table's faces: Lato for column headers, IBM Plex Mono for the
// numbers (see the .players-table tokens in globals.css). Their variables are
// set on the tournament layout's root, so only tournament pages load them.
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
