import { Namespace, Socket } from 'socket.io'
import { prisma } from '../../src/lib/prisma'

export function registerCourierHandlers(namespace: Namespace) {
  namespace.on('connection', async (socket: Socket) => {
    const { courierId, tenantId } = socket.handshake.auth

    if (!courierId || !tenantId) { socket.disconnect(); return }

    socket.join(`tenant:${tenantId}`)
    socket.join(`courier:${courierId}`)

    console.log(`[Courier] Driver ${courierId} online`)

    // Real-time location update from driver
    socket.on('courier:location', async (data: {
      orderId: string
      lat: number
      lng: number
    }) => {
      const { orderId, lat, lng } = data

      // Update in DB (throttle to once per 5 seconds via Redis)
      const lockKey = `courier_loc_lock:${courierId}`
      const locked = await import('../../src/lib/redis').then(m =>
        m.redis.set(lockKey, '1', 'EX', 5, 'NX')
      )

      if (locked) {
        await prisma.courierAssignment.update({
          where: { orderId },
          data: { currentLat: lat, currentLng: lng, lastLocationUpdate: new Date() },
        })
      }

      // Always broadcast to customer (no throttle for smooth animation)
      namespace.to(`order:${orderId}`).emit('courier:position', { lat, lng, orderId })
      
      // Also broadcast directly to Admin (tenant dashboard)
      namespace.to(`tenant:${tenantId}`).emit('admin:courier_position', { courierId, orderId, lat, lng })
    })

    // Courier picked up order
    socket.on('courier:picked_up', async (orderId: string) => {
      await prisma.courierAssignment.update({
        where: { orderId },
        data: { pickedUpAt: new Date() },
      })
      namespace.to(`order:${orderId}`).emit('order:status', {
        orderId,
        status: 'PICKED_UP',
        message: 'Vozač preuzeo narudžbinu',
      })
    })

    // Courier delivered
    socket.on('courier:delivered', async (data: {
      orderId: string
      podImageUrl?: string
      podSignature?: string
    }) => {
      await prisma.courierAssignment.update({
        where: { orderId: data.orderId },
        data: {
          deliveredAt: new Date(),
          podImageUrl: data.podImageUrl,
          podSignature: data.podSignature,
        },
      })
      namespace.to(`order:${data.orderId}`).emit('order:delivered', {
        orderId: data.orderId,
        message: 'Narudžbina isporučena!',
      })
    })

    socket.on('disconnect', () => {
      console.log(`[Courier] Driver ${courierId} offline`)
    })
  })
}
