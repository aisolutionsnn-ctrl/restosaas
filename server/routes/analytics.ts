import { Router } from 'express'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'

const router = Router()

router.get('/', async (req: TenantRequest, res) => {
  const { range = '7' } = req.query
  const days = parseInt(range as string)
  const from = new Date()
  from.setDate(from.getDate() - days)

  const orders = await prisma.order.findMany({
    where: {
      tenantId: req.tenant!.id,
      createdAt: { gte: from },
      status: { not: 'CANCELLED' },
    },
    select: {
      createdAt: true, totalAmount: true, status: true,
      type: true, items: { select: { menuItemId: true, quantity: true } },
    },
  })

  // Aggregate by day
  const daily: Record<string, { revenue: number; orders: number }> = {}
  for (const order of orders) {
    const day = order.createdAt.toISOString().split('T')[0]
    if (!daily[day]) daily[day] = { revenue: 0, orders: 0 }
    daily[day].revenue += order.totalAmount
    daily[day].orders += 1
  }

  // Top items
  const itemCounts: Record<string, number> = {}
  for (const order of orders) {
    for (const item of order.items) {
      itemCounts[item.menuItemId] = (itemCounts[item.menuItemId] || 0) + item.quantity
    }
  }
  const topItemIds = Object.entries(itemCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([id]) => id)

  res.json({
    daily: Object.entries(daily).map(([date, data]) => ({ date, ...data })),
    totalRevenue: orders.reduce((s, o) => s + o.totalAmount, 0),
    totalOrders: orders.length,
    averageOrder: orders.length > 0 ? orders.reduce((s, o) => s + o.totalAmount, 0) / orders.length : 0,
    topItemIds,
  })
})

export default router
