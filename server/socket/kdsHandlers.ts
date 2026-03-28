import { Namespace, Socket } from 'socket.io'
import { prisma } from '../../src/lib/prisma'

export function registerKdsHandlers(namespace: Namespace) {
  namespace.on('connection', async (socket: Socket) => {
    const { tenantId, stationId } = socket.handshake.auth

    if (!tenantId) { socket.disconnect(); return }

    socket.join(`tenant:${tenantId}`)
    if (stationId) socket.join(`station:${stationId}`)

    console.log(`[KDS] Station ${stationId || 'ALL'} connected for tenant ${tenantId}`)

    // Mark individual item as ready
    socket.on('item:ready', async (data: { orderItemId: string; orderId: string }) => {
      const item = await prisma.orderItem.update({
        where: { id: data.orderItemId },
        data: { status: 'READY' },
      })

      // Check if all items in this order are ready
      const pending = await prisma.orderItem.count({
        where: { orderId: data.orderId, status: { not: 'READY' } },
      })

      namespace.to(`tenant:${tenantId}`).emit('kds:item_ready', {
        orderItemId: data.orderItemId,
        orderId: data.orderId,
        allReady: pending === 0,
      })

      if (pending === 0) {
        // Auto-advance order to READY state
        namespace.to(`tenant:${tenantId}`).emit('kds:order_ready', { orderId: data.orderId })
      }
    })

    // Bump (complete) a ticket
    socket.on('ticket:bump', async (orderId: string) => {
      await prisma.order.update({
        where: { id: orderId },
        data: { status: 'READY' },
      })
      namespace.to(`tenant:${tenantId}`).emit('kds:ticket_bumped', { orderId })
    })

    // Voice TTS request
    socket.on('kds:tts_request', (data: { text: string }) => {
      // Relay to KDS clients that have TTS enabled
      namespace.to(`tenant:${tenantId}`).emit('kds:tts_play', data)
    })

    socket.on('disconnect', () => {
      console.log(`[KDS] Station ${stationId} disconnected`)
    })
  })
}
