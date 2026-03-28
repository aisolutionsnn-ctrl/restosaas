import Redis from 'ioredis'

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined
}

export const redis =
  globalForRedis.redis ??
  new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    maxRetriesPerRequest: 3,
    enableReadyCheck: false,
    lazyConnect: true,
  })

if (process.env.NODE_ENV !== 'production') globalForRedis.redis = redis

// Tenant config cache (5 minutes TTL)
export const TENANT_CACHE_TTL = 300

export async function getTenantFromCache(slug: string) {
  return null
}

export async function setTenantCache(slug: string, data: object) {
  return
}

export async function invalidateTenantCache(slug: string) {
  return
}
