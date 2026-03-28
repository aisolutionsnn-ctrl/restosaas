import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
})

async function main() {
  console.log("Testing Prisma connection...")
  const tenants = await prisma.tenant.findMany({ take: 1 })
  console.log("Found tenants count:", tenants.length)
  if (tenants.length > 0) {
    console.log("Tenant slug:", tenants[0].slug)
  } else {
    console.log("No tenants found in database.")
  }
}

main()
  .catch((e) => {
    console.error("Prisma test failed:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
