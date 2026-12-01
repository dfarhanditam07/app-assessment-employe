import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ADMIN_ONLY_PREFIXES = ['/employees', '/audit-logs', '/backup'];

const STAFF_ALLOWED_PREFIXES = [
  '/dashboard',
  '/questions',
  '/exams',
  '/exam-templates',
  '/cbt',
  '/exam-results',
  '/monitoring',
  '/result',
  '/employees',
  '/audit-logs',
  '/backup',
  '/assessment',
  '/guide',
  '/settings',
];

const PARTICIPANT_ALLOWED_PREFIXES = [
  '/cbt',
  '/exam-results',
  '/assessment',
  '/result',
  '/guide',
  '/settings',
];

export function middleware(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  const role = request.cookies.get('role')?.value;
  const { pathname } = request.nextUrl;

  if (!token) {
    if (pathname !== '/login') {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    return NextResponse.next();
  }

  const isStaff = role === 'super_admin' || role === 'admin' || role === 'pengajar';
  const isAdmin = role === 'super_admin' || role === 'admin';

  if (pathname === '/login') {
    return NextResponse.redirect(new URL(isStaff ? '/dashboard' : '/', request.url));
  }

  if (isStaff) {
    if (!isAdmin && ADMIN_ONLY_PREFIXES.some(prefix => pathname.startsWith(prefix))) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    const allowed = STAFF_ALLOWED_PREFIXES.some(prefix => pathname.startsWith(prefix));
    if (!allowed) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
  } else {
    const allowed =
      pathname === '/' || PARTICIPANT_ALLOWED_PREFIXES.some(prefix => pathname.startsWith(prefix));
    if (!allowed) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/dashboard/:path*',
    '/questions/:path*',
    '/exams/:path*',
    '/exam-templates/:path*',
    '/cbt/:path*',
    '/exam-results/:path*',
    '/monitoring/:path*',
    '/employees/:path*',
    '/audit-logs/:path*',
    '/backup/:path*',
    '/assessment/:path*',
    '/result/:path*',
    '/guide/:path*',
    '/settings/:path*',
  ],
};
