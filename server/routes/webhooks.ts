import { Router } from 'express'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'
import { createHmac } from 'crypto'

const router = Router()

router.get('/', async (req: TenantRequest, res) => {
  const webhooks = await prisma.webhook.findMany({ where: { tenantId: req.tenant!.id } })
  res.json(webhooks)
})

router.post('/', async (req: TenantRequest, res) => {
  const { url, events } = req.body
  const secret = createHmac('sha256', Math.random().toString()).update(url).digest('hex')
  const webhook = await prisma.webhook.create({
    data: { tenantId: req.tenant!.id, url, events, secret },
  })
  res.status(201).json(webhook)
})

router.delete('/:id', async (req: TenantRequest, res) => {
  await prisma.webhook.delete({ where: { id: req.params.id } })
  res.json({ success: true })
})

// Internal: fire webhook for event
export async function fireWebhook(tenantId: string, event: string, payload: object) {
  const webhooks = await prisma.webhook.findMany({
    where: { tenantId, isActive: true, events: { has: event } },
  })

  for (const webhook of webhooks) {
    const body = JSON.stringify({ event, data: payload, timestamp: new Date().toISOString() })
    const signature = createHmac('sha256', webhook.secret).update(body).digest('hex')

    try {
      const resp = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
          'X-Webhook-Event': event,
        },
        body,
        signal: AbortSignal.timeout(10000),
      })

      await prisma.webhook.update({
        where: { id: webhook.id },
        data: { lastStatus: resp.status, lastFiredAt: new Date() },
      })
    } catch (error) {
      await prisma.webhook.update({
        where: { id: webhook.id },
        data: { lastStatus: 0, lastFiredAt: new Date() },
      })
    }
  }
}

export default router
