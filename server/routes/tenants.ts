import { Router } from 'express'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'

const router = Router()

router.get('/', async (req: TenantRequest, res) => {
  const tenants = await prisma.tenant.findMany({ orderBy: { createdAt: 'desc' } })
  res.json(tenants)
})

router.post('/', async (req, res) => {
  const { name, slug, email, plan } = req.body
  const tenant = await prisma.tenant.create({ data: { name, slug, email, plan } })
  res.status(201).json(tenant)
})

router.get('/:slug', async (req, res) => {
  const tenant = await prisma.tenant.findUnique({
    where: { slug: req.params.slug },
    include: { loyaltyConfig: true, kdsStations: true, taxCategories: true },
  })
  if (!tenant) return res.status(404).json({ error: 'Not found' })
  res.json(tenant)
})

router.patch('/:id', async (req: TenantRequest, res) => {
  const tenant = await prisma.tenant.update({ where: { id: req.params.id }, data: req.body })
  res.json(tenant)
})

export default router
