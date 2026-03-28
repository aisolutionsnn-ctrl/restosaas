import { Router } from 'express'
import Stripe from 'stripe'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'
import { redis } from '../../src/lib/redis'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-06-20',
})

const router = Router()

// Create payment intent for order
router.post('/payment-intent', async (req: TenantRequest, res) => {
  const { orderId } = req.body
  const tenantId = req.tenant!.id

  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId },
    include: { tenant: { select: { stripeAccountId: true } } },
  })

  if (!order) return res.status(404).json({ error: 'Order not found' })
  if (!order.tenant.stripeAccountId) {
    return res.status(400).json({ error: 'Restaurant not connected to Stripe' })
  }

  // Stripe Connect: split payment
  // Platform fee: 3% of order total
  const platformFeePercent = 0.03
  const platformFee = Math.round(order.totalAmount * platformFeePercent * 100)

  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(order.totalAmount * 100), // cents
    currency: req.tenant!.currency.toLowerCase(),
    application_fee_amount: platformFee,
    transfer_data: {
      destination: order.tenant.stripeAccountId,
    },
    metadata: {
      orderId: order.id,
      tenantId,
      orderNumber: order.orderNumber.toString(),
    },
  })

  await prisma.order.update({
    where: { id: orderId },
    data: { stripePaymentIntentId: paymentIntent.id },
  })

  res.json({ clientSecret: paymentIntent.client_secret })
})

// Stripe webhook (raw body)
router.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'] as string

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET || ''
    )
  } catch {
    return res.status(400).json({ error: 'Webhook signature invalid' })
  }

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object as Stripe.PaymentIntent
      const { orderId } = pi.metadata
      await prisma.order.update({
        where: { id: orderId },
        data: { paymentStatus: 'PAID', status: 'CONFIRMED' },
      })
      break
    }

    case 'payment_intent.payment_failed': {
      const pi = event.data.object as Stripe.PaymentIntent
      await prisma.order.update({
        where: { id: pi.metadata.orderId },
        data: { paymentStatus: 'FAILED' },
      })
      break
    }

    case 'refund.created': {
      const refund = event.data.object as Stripe.Refund
      const pi = refund.payment_intent as string
      const order = await prisma.order.findFirst({
        where: { stripePaymentIntentId: pi },
      })
      if (order) {
        await prisma.order.update({
          where: { id: order.id },
          data: {
            stripeRefundId: refund.id,
            paymentStatus: refund.status === 'succeeded' ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
            status: 'REFUNDED',
          },
        })
      }
      break
    }
  }

  res.json({ received: true })
})

// Onboard tenant to Stripe Connect
router.post('/connect/onboard', async (req: TenantRequest, res) => {
  const tenantId = req.tenant!.id

  let account = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { stripeAccountId: true },
  })

  let accountId = account?.stripeAccountId

  if (!accountId) {
    const stripeAccount = await stripe.accounts.create({
      type: 'express',
      metadata: { tenantId },
    })
    accountId = stripeAccount.id
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { stripeAccountId: accountId },
    })
  }

  const link = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: `${process.env.NEXT_PUBLIC_APP_URL}/admin/settings/billing?refresh=true`,
    return_url: `${process.env.NEXT_PUBLIC_APP_URL}/admin/settings/billing?success=true`,
    type: 'account_onboarding',
  })

  res.json({ url: link.url })
})

// Issue refund
router.post('/refund', async (req: TenantRequest, res) => {
  const { orderId, amount, reason } = req.body
  const tenantId = req.tenant!.id

  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId },
  })

  if (!order?.stripePaymentIntentId) {
    return res.status(400).json({ error: 'No payment to refund' })
  }

  const refund = await stripe.refunds.create({
    payment_intent: order.stripePaymentIntentId,
    amount: amount ? Math.round(amount * 100) : undefined, // undefined = full refund
    reason: reason || 'requested_by_customer',
  })

  res.json(refund)
})

export default router
