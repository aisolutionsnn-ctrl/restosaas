import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../../src/lib/prisma'
import { TenantRequest } from '../middleware/tenant'

const router = Router()

router.get('/', async (req: TenantRequest, res) => {
  const staff = await prisma.staff.findMany({
    where: { tenantId: req.tenant!.id },
    select: { id: true, name: true, email: true, role: true, isActive: true, phone: true, avatarUrl: true, createdAt: true },
  })
  res.json(staff)
})

router.post('/', async (req: TenantRequest, res) => {
  const { name, email, password, role, phone } = req.body
  const hashed = await bcrypt.hash(password, 12)
  const staff = await prisma.staff.create({
    data: { tenantId: req.tenant!.id, name, email, password: hashed, role, phone },
  })
  res.status(201).json({ id: staff.id, name: staff.name, role: staff.role })
})

router.patch('/:id', async (req: TenantRequest, res) => {
  const { password, ...data } = req.body
  if (password) data.password = await bcrypt.hash(password, 12)
  const staff = await prisma.staff.update({ where: { id: req.params.id }, data })
  res.json(staff)
})

router.delete('/:id', async (req: TenantRequest, res) => {
  await prisma.staff.update({ where: { id: req.params.id }, data: { isActive: false } })
  res.json({ success: true })
})

export default router
