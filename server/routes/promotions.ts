import { Router } from 'express'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'

const router = Router()

router.get('/', async (req: TenantRequest, res) => {
  const promos = await prisma.promotion.findMany({ where: { tenantId: req.tenant!.id }, orderBy: { createdAt: 'desc' } })
  res.json(promos)
})

router.post('/', async (req: TenantRequest, res) => {
  const promo = await prisma.promotion.create({ data: { tenantId: req.tenant!.id, ...req.body } })
  res.status(201).json(promo)
})

router.post('/validate', async (req: TenantRequest, res) => {
  const { code, subtotal, customerId } = req.body
  const tenantId = req.tenant!.id
  const now = new Date()

  const promo = await prisma.promotion.findFirst({
    where: {
      code,
      tenantId,
      isActive: true,
      OR: [{ startsAt: null }, { startsAt: { lte: now } }],
      AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] }],
    },
  })

  if (!promo) return res.status(404).json({ error: 'Invalid or expired code' })
  if (promo.maxUses && promo.usedCount >= promo.maxUses) {
    return res.status(400).json({ error: 'Promo code limit reached' })
  }
  if (subtotal < promo.minOrderAmt) {
    return res.status(400).json({ error: `Minimum order: ${promo.minOrderAmt}` })
  }

  let discount = 0
  if (promo.type === 'PERCENTAGE' && promo.discountPct) discount = subtotal * (promo.discountPct / 100)
  else if (promo.type === 'FIXED_AMOUNT' && promo.discountAmt) discount = promo.discountAmt
  else if (promo.type === 'FREE_DELIVERY') discount = 0 // Handled on order level

  res.json({ valid: true, discount, promo })
})

router.patch('/:id', async (req: TenantRequest, res) => {
  const promo = await prisma.promotion.update({ where: { id: req.params.id }, data: req.body })
  res.json(promo)
})

router.delete('/:id', async (req: TenantRequest, res) => {
  await prisma.promotion.delete({ where: { id: req.params.id } })
  res.json({ success: true })
})

export default router
