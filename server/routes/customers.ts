import { Router } from 'express'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'

const router = Router()

// Customers list
router.get('/', async (req: TenantRequest, res) => {
  const customers = await prisma.customer.findMany({
    where: { tenantId: req.tenant!.id },
    select: { id: true, name: true, email: true, phone: true, loyaltyPoints: true, loyaltyTier: true, totalSpent: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  })
  res.json(customers)
})

// Cart sync (cross-device)
router.get('/:id/cart', async (req: TenantRequest, res) => {
  const cart = await prisma.cart.findUnique({
    where: { customerId: req.params.id },
    include: { items: { include: { menuItem: { select: { name: true, imageUrl: true, basePrice: true, isAvailable: true } } } } },
  })
  res.json(cart || { items: [] })
})

router.put('/:id/cart', async (req: TenantRequest, res) => {
  const { items } = req.body
  const cart = await prisma.cart.upsert({
    where: { customerId: req.params.id },
    create: { customerId: req.params.id, items: { create: items } },
    update: {
      items: {
        deleteMany: {},
        create: items,
      },
    },
    include: { items: true },
  })
  res.json(cart)
})

export default router
