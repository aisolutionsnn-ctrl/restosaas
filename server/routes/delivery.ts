import { Router } from 'express'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'

const router = Router()

// Delivery zones
router.get('/zones', async (req: TenantRequest, res) => {
  const zones = await prisma.deliveryZone.findMany({ where: { tenantId: req.tenant!.id, isActive: true } })
  res.json(zones)
})

router.post('/zones', async (req: TenantRequest, res) => {
  const zone = await prisma.deliveryZone.create({ data: { tenantId: req.tenant!.id, ...req.body } })
  res.status(201).json(zone)
})

router.patch('/zones/:id', async (req: TenantRequest, res) => {
  const zone = await prisma.deliveryZone.update({ where: { id: req.params.id }, data: req.body })
  res.json(zone)
})

router.delete('/zones/:id', async (req: TenantRequest, res) => {
  await prisma.deliveryZone.delete({ where: { id: req.params.id } })
  res.json({ success: true })
})

// Check if address is in delivery zone
router.post('/zones/check', async (req: TenantRequest, res) => {
  const { lat, lng } = req.body
  const zones = await prisma.deliveryZone.findMany({ where: { tenantId: req.tenant!.id, isActive: true } })

  // Point-in-polygon test (Ray casting)
  function pointInPolygon(point: [number, number], polygon: [number, number][]) {
    const [x, y] = point
    let inside = false
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [xi, yi] = polygon[i]
      const [xj, yj] = polygon[j]
      const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
      if (intersect) inside = !inside
    }
    return inside
  }

  const matchedZone = zones.find(zone => {
    const polygon = (zone.polygon as any[]).map((p: any) => [p.lat, p.lng] as [number, number])
    return pointInPolygon([lat, lng], polygon)
  })

  if (matchedZone) {
    res.json({ inZone: true, zone: matchedZone })
  } else {
    res.json({ inZone: false })
  }
})

export default router
