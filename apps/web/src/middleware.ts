import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // Cookie-based gate placeholder — JWT lives in client store for foundation.
  // Harden with httpOnly cookies when auth cookie bridge is enabled.
  if (!isPublic && pathname.startsWith('/app')) {
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
