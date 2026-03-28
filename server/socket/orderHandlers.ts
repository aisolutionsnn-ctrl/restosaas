import { Namespace, Socket } from 'socket.io'
import { prisma } from '../../src/lib/prisma'
import { redis } from '../../src/lib/redis'
import { OrderStatus } from '@prisma/client'

// Valid FSM transitions - prevents illegal state changes
const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING:    ['CONFIRMED', 'CANCELLED'],
  CONFIRMED:  ['PREPARING', 'CANCELLED'],
  PREPARING:  ['READY', 'CANCELLED'],
  READY:      ['PICKED_UP'],
  PICKED_UP:  ['ON_THE_WAY'],
  ON_THE_WAY: ['DELIVERED'],
  DELIVERED:  [],
  CANCELLED:  [],
  REFUNDED:   [],
}

export function registerOrderHandlers(namespace: Namespace) {
  namespace.on('connection', async (socket: Socket) => {
    const { tenantId, staffId, role } = socket.handshake.auth

    if (!tenantId) {
      socket.disconnect()
      return
    }

    // Join tenant room
    socket.join(`tenant:${tenantId}`)
    console.log(`[Orders] Staff ${staffId} connected to tenant ${tenantId}`)

    // ── New Order (from customer checkout) ────────────────────
    socket.on('order:created', async (orderId: string) => {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          items: { include: { menuItem: true } },
          customer: { select: { name: true, phone: true } },
        },
      })
      if (!order || order.tenantId !== tenantId) return

      // Broadcast to all staff in this tenant
      namespace.to(`tenant:${tenantId}`).emit('order:new', order)

      // Also broadcast to KDS
      socket.broadcast.emit('kds:new_ticket', order)
    })

    // ── Status Transition (FSM enforced) ───────────────────────
    socket.on('order:status_change', async (data: {
      orderId: string
      newStatus: OrderStatus
      note?: string
    }) => {
      const { orderId, newStatus, note } = data

      const order = await prisma.order.findUnique({
        where: { id: orderId },
        select: { status: true, tenantId: true },
      })

      if (!order || order.tenantId !== tenantId) return

      // FSM validation
      if (!VALID_TRANSITIONS[order.status].includes(newStatus)) {
        socket.emit('order:error', {
          orderId,
          error: `Invalid transition: ${order.status} → ${newStatus}`,
        })
        return
      }

      const updated = await prisma.order.update({
        where: { id: orderId },
        data: {
          status: newStatus,
          statusHistory: {
            create: { status: newStatus, note, changedBy: staffId },
          },
        },
        include: {
          items: true,
          customer: { select: { name: true, phone: true } },
          courier: true,
        },
      })

      // Broadcast to tenant staff
      namespace.to(`tenant:${tenantId}`).emit('order:updated', updated)

      // Notify customer directly
      socket.broadcast.to(`order:${orderId}`).emit('order:status', {
        orderId,
        status: newStatus,
        message: getStatusMessage(newStatus),
      })
    })

    // ── Order ETA update (throttling algorithm) ────────────────
    socket.on('order:eta_request', async () => {
      const activeOrders = await prisma.order.count({
        where: {
          tenantId,
          status: { in: ['CONFIRMED', 'PREPARING'] },
        },
      })

      // Base 20 min + 5 min per 3 active orders
      const eta = 20 + Math.floor(activeOrders / 3) * 5

      // Cache for 30 seconds
      await redis.setex(`eta:${tenantId}`, 30, eta.toString())
      socket.emit('order:eta', { eta, activeOrders })
    })

    socket.on('disconnect', () => {
      console.log(`[Orders] Staff ${staffId} disconnected`)
    })
  })
}

function getStatusMessage(status: OrderStatus): string {
  const messages: Record<OrderStatus, string> = {
    PENDING:    'Narudžbina primljena',
    CONFIRMED:  'Narudžbina potvrđena',
    PREPARING:  'Restoran priprema vašu narudžbinu',
    READY:      'Narudžbina je gotova',
    PICKED_UP:  'Vozač preuzeo narudžbinu',
    ON_THE_WAY: 'Vozač je na putu',
    DELIVERED:  'Narudžbina isporučena. Bon appétit!',
    CANCELLED:  'Narudžbina otkazana',
    REFUNDED:   'Refund je u obradi',
  }
  return messages[status]
}
