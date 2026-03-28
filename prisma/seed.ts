import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import pg from 'pg'

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  console.log('--- START SEEDING ---')

  const tenant = await prisma.tenant.upsert({
    where: { slug: 'burger-republic' },
    update: {},
    create: {
      name: 'Burger Republic',
      slug: 'burger-republic',
      primaryColor: '#E85D26',
      currency: 'RSD',
    },
  })
  console.log('Tenant created:', tenant.slug)

  const admin = await prisma.staff.upsert({
    where: { email_tenantId: { email: 'admin@burgerrepublic.com', tenantId: tenant.id } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Glavni Administrator',
      email: 'admin@burgerrepublic.com',
      password: 'password123', // In a real app, this should be hashed!
      role: 'SUPER_ADMIN',
    },
  })
  console.log('Admin user created:', admin.email)

  console.log('--- SEEDING COMPLETE ---')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
