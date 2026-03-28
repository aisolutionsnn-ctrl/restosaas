import { Router } from 'express'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'

const router = Router()

// List orders with filters
router.get('/', async (req: TenantRequest, res) => {
  const { status, type, date, page = '1', limit = '20' } = req.query
  const tenantId = req.tenant!.id
  const skip = (parseInt(page as string) - 1) * parseInt(limit as string)

  const where: any = { tenantId }
  if (status) where.status = status
  if (type) where.type = type
  if (date) {
    const d = new Date(date as string)
    where.createdAt = {
      gte: new Date(d.setHours(0, 0, 0, 0)),
      lte: new Date(d.setHours(23, 59, 59, 999)),
    }
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: parseInt(limit as string),
      orderBy: { createdAt: 'desc' },
      include: {
        items: { include: { menuItem: { select: { name: true } } } },
        customer: { select: { name: true, phone: true } },
        courier: { include: { courier: { select: { name: true, phone: true } } } },
      },
    }),
    prisma.order.count({ where }),
  ])

  res.json({ orders, total, page: parseInt(page as string), pages: Math.ceil(total / parseInt(limit as string)) })
})

// Create order
router.post('/', async (req: TenantRequest, res) => {
  const tenantId = req.tenant!.id
  const {
    customerId, type, items, deliveryAddress, deliveryLat, deliveryLng,
    guestName, guestPhone, guestEmail, tableNumber, notes,
    promotionCode, loyaltyPointsUsed, paymentMethod, tipAmount,
  } = req.body

  // Get next order number (atomic)
  const lastOrder = await prisma.order.findFirst({
    where: { tenantId },
    orderBy: { orderNumber: 'desc' },
    select: { orderNumber: true },
  })
  const orderNumber = (lastOrder?.orderNumber || 999) + 1

  // Calculate pricing
  let subtotal = 0
  const enrichedItems: any[] = []
  for (const item of items) {
    const menuItem = await prisma.menuItem.findUnique({ where: { id: item.menuItemId } })
    if (!menuItem || !menuItem.isAvailable) {
      return res.status(400).json({ error: `Item ${item.menuItemId} not available` })
    }
    const price = item.variationPrice || menuItem.basePrice
    const modifiersTotal = (item.modifiers || []).reduce((s: number, m: any) => s + (m.price || 0), 0)
    const lineTotal = (price + modifiersTotal) * item.quantity
    subtotal += lineTotal
    enrichedItems.push({ ...item, name: menuItem.name, price: price + modifiersTotal })
  }

  // Apply promotion
  let discountAmount = 0
  let promotionId: string | undefined
  if (promotionCode) {
    const promo = await prisma.promotion.findFirst({
      where: { code: promotionCode, tenantId, isActive: true },
    })
    if (promo && subtotal >= promo.minOrderAmt) {
      if (promo.type === 'PERCENTAGE' && promo.discountPct) {
        discountAmount = subtotal * (promo.discountPct / 100)
      } else if (promo.type === 'FIXED_AMOUNT' && promo.discountAmt) {
        discountAmount = promo.discountAmt
      }
      promotionId = promo.id
    }
  }

  // Loyalty points redemption (100 points = 100 RSD)
  const loyaltyDiscount = (loyaltyPointsUsed || 0)
  discountAmount += loyaltyDiscount

  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } })
  const deliveryFee = type === 'DELIVERY' ? (tenant?.deliveryFee || 200) : 0
  const taxAmount = (subtotal - discountAmount) * ((tenant?.taxRate || 10) / 100)
  const totalAmount = Math.max(0, subtotal - discountAmount + deliveryFee + taxAmount + (tipAmount || 0))

  // Loyalty points earned
  const loyaltyConfig = await prisma.loyaltyConfig.findUnique({ where: { tenantId } })
  const pointsEarned = Math.floor(totalAmount * (loyaltyConfig?.pointsPerDinar || 0.1))

  const order = await prisma.order.create({
    data: {
      tenantId,
      customerId,
      orderNumber,
      type,
      paymentMethod,
      status: 'PENDING',
      paymentStatus: 'PENDING',
      subtotal,
      deliveryFee,
      discountAmount,
      taxAmount,
      tipAmount: tipAmount || 0,
      totalAmount,
      deliveryAddress,
      deliveryLat,
      deliveryLng,
      guestName,
      guestPhone,
      guestEmail,
      tableNumber,
      notes,
      promotionId,
      promoCode: promotionCode,
      loyaltyPointsUsed: loyaltyPointsUsed || 0,
      loyaltyPointsEarned: pointsEarned,
      items: { create: enrichedItems },
      statusHistory: { create: { status: 'PENDING', changedBy: customerId || 'GUEST' } },
    },
    include: { items: true },
  })

  // Update customer loyalty
  if (customerId) {
    await prisma.customer.update({
      where: { id: customerId },
      data: {
        loyaltyPoints: { increment: pointsEarned - (loyaltyPointsUsed || 0) },
        totalSpent: { increment: totalAmount },
      },
    })
  }

  // Broadcast to restaurant staff via Socket.io
  const io = req.app.get('io')
  if (io) {
    io.of('/orders').to(`tenant:${tenantId}`).emit('order:new', order)
    io.of('/kds').to(`tenant:${tenantId}`).emit('kds:new_ticket', order)
  }

  res.status(201).json(order)
})

// Get single order
router.get('/:id', async (req: TenantRequest, res) => {
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, tenantId: req.tenant!.id },
    include: {
      items: { include: { menuItem: true } },
      customer: true,
      courier: { include: { courier: { select: { name: true, phone: true, avatarUrl: true } } } },
      statusHistory: { orderBy: { createdAt: 'asc' } },
    },
  })
  if (!order) return res.status(404).json({ error: 'Order not found' })
  res.json(order)
})

// Update order status
router.patch('/:id/status', async (req: TenantRequest, res) => {
  const { status, note } = req.body
  const { id } = req.params
  const tenantId = req.tenant!.id

  const order = await prisma.order.update({
    where: { id },
    data: {
      status,
      statusHistory: { create: { status, note, changedBy: (req as any).user?.sub } },
    },
    include: { items: true },
  })

  // 📦 Automatsko skidanje zaliha pri potvrdi narudžbine
  if (status === 'CONFIRMED') {
    for (const item of order.items) {
      const recipes = await prisma.menuItemIngredient.findMany({
        where: { menuItemId: item.menuItemId },
      })
      for (const recipe of recipes) {
        await prisma.ingredient.update({
          where: { id: recipe.ingredientId },
          data: { stockQuantity: { decrement: recipe.quantity * item.quantity } },
        })
      }
    }
  }

  const io = req.app.get('io')
  if (io) {
    io.of('/orders').to(`tenant:${tenantId}`).emit('order:updated', order)
    io.of('/customer').to(`order:${id}`).emit('order:status', { orderId: id, status })
    if (status === 'CONFIRMED') {
       io.of('/orders').to(`tenant:${tenantId}`).emit('inventory:updated')
    }
  }

  res.json(order)
})

// Cancel order
router.post('/:id/cancel', async (req: TenantRequest, res) => {
  const { reason } = req.body
  const order = await prisma.order.update({
    where: { id: req.params.id },
    data: {
      status: 'CANCELLED',
      cancelReason: reason,
      statusHistory: { create: { status: 'CANCELLED', note: reason } },
    },
  })
  res.json(order)
})

export default router
