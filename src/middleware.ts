import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const sessionCookie = request.cookies.get('sssso_session');
  
  if (!sessionCookie) {
    // Unauthenticated user trying to access a protected route
    return NextResponse.redirect(new URL('/', request.url));
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Apply middleware to all protected routes
    '/dashboard/:path*',
    '/activities/:path*',
    '/operator/:path*'
  ],
};
