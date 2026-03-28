import { Router } from 'express'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'
import { invalidateTenantCache } from '../../src/lib/redis'


const router = Router()

// Get full menu (public)
router.get('/', async (req: TenantRequest, res) => {
  const tenantId = req.tenant!.id

  const categories = await prisma.menuCategory.findMany({
    where: { tenantId, isActive: true },
    orderBy: { sortOrder: 'asc' },
    include: {
      items: {
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        include: {
          variations: true,
          modifierGroups: { include: { modifiers: true } },
        },
      },
    },
  })

  res.json(categories)
})

// Get flat list of categories
router.get('/categories', async (req: TenantRequest, res) => {
  const categories = await prisma.menuCategory.findMany({
    where: { tenantId: req.tenant!.id },
    orderBy: { sortOrder: 'asc' },
  })
  res.json(categories)
})

// Get flat list of items (for admin table)
router.get('/items', async (req: TenantRequest, res) => {
  const items = await prisma.menuItem.findMany({
    where: { tenantId: req.tenant!.id },
    include: { category: { select: { name: true } } },
    orderBy: { categoryId: 'asc', sortOrder: 'asc' },
  })
  res.json(items.map((item: any) => ({
    ...item,
    category: item.category.name,
    available: item.isAvailable,
    featured: item.isFeatured
  })))
})

// Get single item with cross-sells
router.get('/item/:id', async (req: TenantRequest, res) => {
  const item = await prisma.menuItem.findFirst({
    where: { id: req.params.id, tenantId: req.tenant!.id },
    include: {
      variations: true,
      modifierGroups: { include: { modifiers: true } },
      category: true,
    },
  })
  if (!item) return res.status(404).json({ error: 'Item not found' })

  // Cross-sell items
  let crossSells: any[] = []
  if (item.crossSellIds.length > 0) {
    crossSells = await prisma.menuItem.findMany({
      where: { id: { in: item.crossSellIds }, isActive: true },
      select: { id: true, name: true, basePrice: true, imageUrl: true },
    })
  }

  res.json({ ...item, crossSells })
})

// Create category (admin)
router.post('/categories', async (req: TenantRequest, res) => {
  const { name, description, imageUrl, kdsStationId, taxCategoryId, sortOrder } = req.body

  const category = await prisma.menuCategory.create({
    data: {
      tenantId: req.tenant!.id,
      name,
      description,
      imageUrl,
      kdsStationId,
      taxCategoryId,
      sortOrder: sortOrder || 0,
    },
  })

  res.status(201).json(category)
})

// Create item (admin)
router.post('/items', async (req: TenantRequest, res) => {
  const {
    categoryId, name, description, imageUrl, basePrice,
    preparationTime, calories, allergens, tags,
    variations, modifierGroups, crossSellIds,
  } = req.body

  const item = await prisma.menuItem.create({
    data: {
      tenantId: req.tenant!.id,
      categoryId,
      name,
      description,
      imageUrl,
      basePrice,
      preparationTime: preparationTime || 15,
      calories,
      allergens: allergens || [],
      tags: tags || [],
      crossSellIds: crossSellIds || [],
      variations: variations ? {
        create: variations,
      } : undefined,
      modifierGroups: modifierGroups ? {
        create: modifierGroups.map((g: any) => ({
          ...g,
          modifiers: { create: g.modifiers },
        })),
      } : undefined,
    },
    include: { variations: true, modifierGroups: { include: { modifiers: true } } },
  })

  res.status(201).json(item)
})

// Update item
router.patch('/items/:id', async (req: TenantRequest, res) => {
  const { id } = req.params
  const tenantId = req.tenant!.id

  const existing = await prisma.menuItem.findFirst({ where: { id, tenantId } })
  if (!existing) return res.status(404).json({ error: 'Item not found' })

  const updated = await prisma.menuItem.update({
    where: { id },
    data: req.body,
    include: { variations: true, modifierGroups: { include: { modifiers: true } } },
  })

  // Invalidate cache when menu changes
  await invalidateTenantCache(req.tenant!.slug)

  res.json(updated)
})

// Toggle availability
router.patch('/items/:id/availability', async (req: TenantRequest, res) => {
  const { isAvailable } = req.body
  const updated = await prisma.menuItem.update({
    where: { id: req.params.id },
    data: { isAvailable },
  })
  res.json(updated)
})

// Get item recipes
router.get('/items/:id/ingredients', async (req: TenantRequest, res) => {
  const ingredients = await prisma.menuItemIngredient.findMany({
    where: { menuItemId: req.params.id },
    include: { ingredient: true }
  })
  res.json(ingredients)
})

// Add ingredient to recipe
router.post('/items/:id/ingredients', async (req: TenantRequest, res) => {
  const { ingredientId, quantity } = req.body
  const recipe = await prisma.menuItemIngredient.create({
    data: { menuItemId: req.params.id, ingredientId, quantity }
  })
  res.json(recipe)
})

// Remove from recipe
router.delete('/items/:id/ingredients/:ingId', async (req: TenantRequest, res) => {
  await prisma.menuItemIngredient.deleteMany({
    where: { menuItemId: req.params.id, ingredientId: req.params.ingId }
  })
  res.json({ success: true })
})

// Delete item
router.delete('/items/:id', async (req: TenantRequest, res) => {
  await prisma.menuItem.delete({ where: { id: req.params.id } })
  res.json({ success: true })
})

export default router
