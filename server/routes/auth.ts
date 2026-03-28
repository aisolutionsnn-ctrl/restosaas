import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../../src/lib/prisma'
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../src/lib/jwt'

const router = Router()

// Staff login (tenant-scoped)
router.post('/login', async (req, res) => {
  const { email, password, tenantSlug } = req.body
  if (!email || !password || !tenantSlug) {
    return res.status(400).json({ error: 'Missing credentials' })
  }

  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } })
  if (!tenant || !tenant.isActive) {
    return res.status(404).json({ error: 'Restaurant not found' })
  }

  const staff = await prisma.staff.findFirst({
    where: { email, tenantId: tenant.id, isActive: true },
  })

  if (!staff || !await bcrypt.compare(password, staff.password)) {
    return res.status(401).json({ error: 'Invalid credentials' })
  }

  const payload = {
    sub: staff.id,
    tenantId: tenant.id,
    role: staff.role,
    email: staff.email,
    type: 'staff' as const,
  }

  res.json({
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
    user: { id: staff.id, name: staff.name, role: staff.role, email: staff.email },
    tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug },
  })
})

// Customer login (tenant-scoped)
router.post('/customer/login', async (req, res) => {
  const { email, password, tenantSlug } = req.body
  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } })
  if (!tenant) return res.status(404).json({ error: 'Restaurant not found' })

  const customer = await prisma.customer.findFirst({
    where: { email, tenantId: tenant.id, isActive: true },
  })

  if (!customer || !customer.password || !await bcrypt.compare(password, customer.password)) {
    return res.status(401).json({ error: 'Invalid credentials' })
  }

  const payload = {
    sub: customer.id,
    tenantId: tenant.id,
    role: 'CUSTOMER',
    email: customer.email,
    type: 'customer' as const,
  }

  res.json({
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
    user: {
      id: customer.id,
      name: customer.name,
      loyaltyPoints: customer.loyaltyPoints,
      loyaltyTier: customer.loyaltyTier,
    },
  })
})

// Customer register
router.post('/customer/register', async (req, res) => {
  const { name, email, password, phone, tenantSlug } = req.body
  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } })
  if (!tenant) return res.status(404).json({ error: 'Restaurant not found' })

  const exists = await prisma.customer.findFirst({ where: { email, tenantId: tenant.id } })
  if (exists) return res.status(409).json({ error: 'Email already registered' })

  const hashed = await bcrypt.hash(password, 12)
  const customer = await prisma.customer.create({
    data: { name, email, password: hashed, phone, tenantId: tenant.id },
  })

  const payload = { sub: customer.id, tenantId: tenant.id, role: 'CUSTOMER', email, type: 'customer' as const }

  res.status(201).json({
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
    user: { id: customer.id, name: customer.name, loyaltyPoints: 0 },
  })
})

// Global login for owners (finds all restaurants they own)
router.post('/login-global', async (req, res) => {
  const { email, password } = req.body
  if (!email || !password) return res.status(400).json({ error: 'Missing credentials' })

  // Find any OWNER staff record with this email
  const staffRecords = await prisma.staff.findMany({
    where: { email, role: 'OWNER', isActive: true },
    include: { tenant: true }
  })

  if (staffRecords.length === 0) {
    return res.status(401).json({ error: 'Invalid credentials or not an owner' })
  }

  // Check password against the first record (passwords should be synced)
  const isValid = await bcrypt.compare(password, staffRecords[0].password)
  if (!isValid) return res.status(401).json({ error: 'Invalid credentials' })

  const payload = {
    sub: staffRecords[0].id,
    email: staffRecords[0].email,
    role: 'OWNER',
    type: 'staff' as const,
  }

  res.json({
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
    user: { id: staffRecords[0].id, name: staffRecords[0].name, email: staffRecords[0].email },
    tenants: staffRecords.map(s => ({ id: s.tenant.id, name: s.tenant.name, slug: s.tenant.slug }))
  })
})

// Register owner + their first restaurant
router.post('/register-owner', async (req, res) => {
  const { name, email, password, restaurantName, restaurantSlug } = req.body
  
  if (!name || !email || !password || !restaurantName || !restaurantSlug) {
    return res.status(400).json({ error: 'Missing required fields' })
  }

  // Check if slug is taken
  const slugExists = await prisma.tenant.findUnique({ where: { slug: restaurantSlug } })
  if (slugExists) return res.status(409).json({ error: 'Restaurant URL already taken' })

  const hashed = await bcrypt.hash(password, 12)

  try {
    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: { 
          name: restaurantName, 
          slug: restaurantSlug,
          primaryColor: '#E85D26',
          secondaryColor: '#1A1A2E'
        }
      })
      const staff = await tx.staff.create({
        data: { 
          name, 
          email, 
          password: hashed, 
          role: 'OWNER', 
          tenantId: tenant.id 
        }
      })
      return { tenant, staff }
    })

    const payload = { sub: result.staff.id, tenantId: result.tenant.id, role: 'OWNER', email, type: 'staff' as const }

    res.status(201).json({
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
      user: { id: result.staff.id, name: result.staff.name, email: result.staff.email },
      tenant: { id: result.tenant.id, name: result.tenant.name, slug: result.tenant.slug }
    })
  } catch (error: any) {
    console.error('Registration error:', error)
    res.status(500).json({ error: 'Failed to create restaurant. ' + error.message })
  }
})

// List all restaurants for current user
router.get('/my-tenants', async (req, res) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: 'Unauthorized' })
  
  try {
    const token = authHeader.split(' ')[1]
    const payload = verifyRefreshToken(token)
    
    const staffRecords = await prisma.staff.findMany({
      where: { email: payload.email, role: 'OWNER' },
      include: { tenant: true }
    })
    
    res.json(staffRecords.map(s => ({
      id: s.tenant.id,
      name: s.tenant.name,
      slug: s.tenant.slug,
      isActive: s.tenant.isActive
    })))
  } catch (e) {
    res.status(401).json({ error: 'Invalid token' })
  }
})

// Refresh tokens
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body
  if (!refreshToken) return res.status(400).json({ error: 'No refresh token' })

  try {
    const payload = verifyRefreshToken(refreshToken)
    const newPayload = { sub: payload.sub, tenantId: payload.tenantId, role: payload.role, email: payload.email, type: payload.type }
    res.json({ accessToken: signAccessToken(newPayload) })
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' })
  }
})

export default router

