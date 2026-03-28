import { Request, Response, NextFunction } from 'express'
import { verifyAccessToken, JwtPayload } from '../../src/lib/jwt'

export interface AuthRequest extends Request {
  user?: JwtPayload
  tenant?: any
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' })
  }

  const token = authHeader.split(' ')[1]
  try {
    const payload = verifyAccessToken(token) as any

    // Ensure token belongs to this tenant
    // If it's a GLOBAL OWNER token (no tenantId in payload but role=OWNER), allow it
    if (req.tenant && payload.tenantId && payload.tenantId !== req.tenant.id) {
      if (payload.role !== 'OWNER') {
        process.stdout.write(`[AUTH DEBUG] Mismatch: token_tenant=${payload.tenantId} req_tenant=${req.tenant.id} role=${payload.role}\n`)
        return res.status(403).json({ error: 'Token tenant mismatch' })
      }
    }

    req.user = payload
    next()
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' })
  }
}

export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' })
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Required role: ${roles.join(' or ')}` })
    }
    next()
  }
}
