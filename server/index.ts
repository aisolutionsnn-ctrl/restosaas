import 'dotenv/config'
import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { tenantMiddleware } from './middleware/tenant'
import { authMiddleware } from './middleware/auth'
import { rateLimitMiddleware } from './middleware/rateLimit'
import { registerOrderHandlers } from './socket/orderHandlers'
import { registerKdsHandlers } from './socket/kdsHandlers'
import { registerCourierHandlers } from './socket/courierHandlers'

// Routes
import authRoutes from './routes/auth'
import tenantRoutes from './routes/tenants'
import menuRoutes from './routes/menu'
import orderRoutes from './routes/orders'
import staffRoutes from './routes/staff'
import customerRoutes from './routes/customers'
import analyticsRoutes from './routes/analytics'
import promotionRoutes from './routes/promotions'
import webhookRoutes from './routes/webhooks'
import deliveryRoutes from './routes/delivery'
import inventoryRoutes from './routes/inventory'
import stripeRoutes from './routes/stripe'

const app = express()
const httpServer = createServer(app)

// Socket.io with CORS
const io = new Server(httpServer, {
  cors: {
    origin: [
      process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
      /^http:\/\/.*\.localhost(:\d+)?$/,
    ],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})

// ─── Global Middleware ───────────────────────
app.use(helmet())
app.use(cors({
  origin: [
    process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    /^http:\/\/.*\.localhost(:\d+)?$/,
  ],
  credentials: true,
}))
app.use(morgan('dev'))
// Debug logger for all requests
app.use((req, _res, next) => {
  console.log(`[API ${new Date().toISOString()}] ${req.method} ${req.url}`)
  next()
})

// Stripe webhook raw body (must be before express.json)
app.use('/api/stripe/webhook', express.raw({ type: 'application/json' }))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// Rate limiting
app.use(rateLimitMiddleware)

// ─── Health Check ────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// ─── API Routes ──────────────────────────────
app.use('/api/auth', authRoutes)
app.use('/api/tenants', tenantRoutes)
app.use('/api/menu', tenantMiddleware, menuRoutes)
app.use('/api/orders', tenantMiddleware, authMiddleware, orderRoutes)
app.use('/api/staff', tenantMiddleware, authMiddleware, staffRoutes)
app.use('/api/customers', tenantMiddleware, customerRoutes)
app.use('/api/analytics', tenantMiddleware, authMiddleware, analyticsRoutes)
app.use('/api/promotions', tenantMiddleware, promotionRoutes)
app.use('/api/webhooks', tenantMiddleware, authMiddleware, webhookRoutes)
app.use('/api/delivery', tenantMiddleware, deliveryRoutes)
app.use('/api/inventory', tenantMiddleware, authMiddleware, inventoryRoutes)
app.use('/api/stripe', stripeRoutes)

// ─── Socket.io Namespaces ─────────────────────
// /orders   → restaurant order management
// /kds      → kitchen display system  
// /courier  → driver real-time tracking
// /customer → customer status updates

registerOrderHandlers(io.of('/orders'))
registerKdsHandlers(io.of('/kds'))
registerCourierHandlers(io.of('/courier'))

// Customer namespace for live order tracking
io.of('/customer').on('connection', (socket) => {
  const { orderId, customerId } = socket.handshake.auth
  if (orderId) socket.join(`order:${orderId}`)
  if (customerId) socket.join(`customer:${customerId}`)
})

// Expose io for route handlers
app.set('io', io)

// ─── 404 Handler ─────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found' })
})

// ─── Error Handler ───────────────────────────
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err.stack)
  res.status(500).json({ error: 'Internal Server Error', message: err.message })
})

const PORT = parseInt(process.env.API_PORT || '4000')
httpServer.listen(PORT, () => {
  console.log(`🚀 API Server running on http://localhost:${PORT}`)
  console.log(`🔌 Socket.io ready`)
})

export { io }
