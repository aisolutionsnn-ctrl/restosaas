import { Router } from 'express'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'

const router = Router()

router.get('/', async (req: TenantRequest, res) => {
  const ingredients = await prisma.ingredient.findMany({
    where: { tenantId: req.tenant!.id },
    orderBy: { name: 'asc' },
  })
  res.json(ingredients)
})

router.post('/', async (req: TenantRequest, res) => {
  const ingredient = await prisma.ingredient.create({ data: { tenantId: req.tenant!.id, ...req.body } })
  res.status(201).json(ingredient)
})

router.patch('/:id/stock', async (req: TenantRequest, res) => {
  const { quantity, operation = 'set' } = req.body
  const ingredient = await prisma.ingredient.update({
    where: { id: req.params.id },
    data: {
      stockQuantity: operation === 'increment'
        ? { increment: quantity }
        : operation === 'decrement'
        ? { decrement: quantity }
        : quantity,
    },
  })

  // Auto mark items out-of-stock if ingredient depleted
  if (ingredient.stockQuantity <= ingredient.minThreshold) {
    const affected = await prisma.menuItemIngredient.findMany({
      where: { ingredientId: ingredient.id },
      select: { menuItemId: true },
    })
    await prisma.menuItem.updateMany({
      where: { id: { in: affected.map(a => a.menuItemId) } },
      data: { isAvailable: false },
    })
  }

  res.json(ingredient)
})

router.get('/low-stock', async (req: TenantRequest, res) => {
  const low = await prisma.ingredient.findMany({
    where: {
      tenantId: req.tenant!.id,
      stockQuantity: { lte: prisma.ingredient.fields.minThreshold },
    },
  })
  res.json(low)
})

export default router
