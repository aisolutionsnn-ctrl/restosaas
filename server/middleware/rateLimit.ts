import { Request, Response, NextFunction } from 'express'
import { redis } from '../../src/lib/redis'

// Rate limit config
const WINDOW_SECONDS = 60
const MAX_REQUESTS_PER_IP = 100
const MAX_REQUESTS_PER_TENANT = 500

export async function rateLimitMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown'
  const tenantSlug = req.headers['x-tenant-slug'] as string

  try {
    // Per-IP rate limiting
    const ipKey = `rl:ip:${ip}`
    const ipCount = await redis.incr(ipKey)
    if (ipCount === 1) await redis.expire(ipKey, WINDOW_SECONDS)

    if (ipCount > MAX_REQUESTS_PER_IP) {
      res.setHeader('Retry-After', WINDOW_SECONDS)
      return res.status(429).json({
        error: 'Too many requests from this IP',
        retryAfter: WINDOW_SECONDS,
      })
    }

    // Per-tenant rate limiting (noisy neighbor prevention)
    if (tenantSlug) {
      const tenantKey = `rl:tenant:${tenantSlug}`
      const tenantCount = await redis.incr(tenantKey)
      if (tenantCount === 1) await redis.expire(tenantKey, WINDOW_SECONDS)

      if (tenantCount > MAX_REQUESTS_PER_TENANT) {
        res.setHeader('Retry-After', WINDOW_SECONDS)
        return res.status(429).json({
          error: 'Tenant rate limit exceeded',
          retryAfter: WINDOW_SECONDS,
        })
      }

      res.setHeader('X-RateLimit-Remaining', MAX_REQUESTS_PER_TENANT - tenantCount)
    }

    next()
  } catch {
    // If Redis is down, allow the request (fail open)
    next()
  }
}
