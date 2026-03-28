import { Request, Response, NextFunction } from 'express'
import { prisma } from '../../src/lib/prisma'
import { getTenantFromCache, setTenantCache } from '../../src/lib/redis'

export interface TenantRequest extends Request {
  tenant?: {
    id: string
    slug: string
    name: string
    isActive: boolean
    currency: string
    timezone: string
    primaryColor: string
    taxRate: number
    stripeAccountId: string | null
  }
}

export async function tenantMiddleware(
  req: TenantRequest,
  res: Response,
  next: NextFunction
) {
  const slug =
    req.headers['x-tenant-slug'] as string ||
    req.query.tenant as string ||
    req.params.tenant

  if (!slug) {
    return res.status(400).json({ error: 'Tenant not specified' })
  }

  try {
    // Check Redis cache first
    let tenant = await getTenantFromCache(slug)

    if (!tenant) {
      tenant = await prisma.tenant.findUnique({
        where: { slug },
        select: {
          id: true,
          slug: true,
          name: true,
          isActive: true,
          currency: true,
          timezone: true,
          primaryColor: true,
          taxRate: true,
          stripeAccountId: true,
        },
      })

      if (tenant) {
        await setTenantCache(slug, tenant)
      }
    }

    if (!tenant || !tenant.isActive) {
      return res.status(404).json({ error: 'Tenant not found or inactive' })
    }

    req.tenant = tenant
    next()
  } catch (error) {
    console.error('Tenant middleware error:', error)
    res.status(500).json({ error: 'Failed to resolve tenant' })
  }
}
