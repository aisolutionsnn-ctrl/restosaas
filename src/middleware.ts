import { NextRequest, NextResponse } from 'next/server'

export function middleware(req: NextRequest) {
  const host = req.headers.get('host') || ''
  const hostname = host.split(':')[0]

  // Determine base domain (works for localhost too)
  const baseDomain = 'localhost'

  // Skip for localhost root / platform routes
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return NextResponse.next()
  }

  // Subdomain routing: slug.localhost → inject tenant slug
  if (hostname.endsWith(`.${baseDomain}`)) {
    const slug = hostname.replace(`.${baseDomain}`, '')
    const response = NextResponse.next()
    response.headers.set('x-tenant-slug', slug)
    return response
  }

  // Custom domain → inject as-is, let API route resolve
  const response = NextResponse.next()
  response.headers.set('x-tenant-host', hostname)
  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api).*)',
  ],
}
