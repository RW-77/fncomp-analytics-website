import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@/generated/prisma/client"

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error("DATABASE_URL is not set")
  // One /api/stats request runs about 15 queries at once; pg's default pool is 10.
  const adapter = new PrismaPg({ connectionString, max: 20 })
  return new PrismaClient({ adapter })
}

// Dev hot reloads re-run this module; keep one client (and its pool) across them.
const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient }

const prisma = globalForPrisma.prisma ?? createPrismaClient()
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma

export { prisma }
