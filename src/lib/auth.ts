import { NextApiRequest, NextApiResponse } from 'next';
import { randomBytes } from 'crypto';
import jwt from 'jsonwebtoken';
import { serialize } from 'cookie';

const globalForAuth = globalThis as typeof globalThis & { __assessmentDevJwtSecret?: string };
const insecureJwtSecrets = new Set([
  'your-secret-key',
  'replace-this-with-a-random-32-byte-hex-secret',
]);

function getJwtSecret(): string {
  const configuredSecret = process.env.JWT_SECRET?.trim();
  if (
    configuredSecret &&
    configuredSecret.length >= 32 &&
    !insecureJwtSecrets.has(configuredSecret)
  ) {
    return configuredSecret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set to a unique random value of at least 32 characters');
  }

  if (!globalForAuth.__assessmentDevJwtSecret) {
    globalForAuth.__assessmentDevJwtSecret = randomBytes(32).toString('hex');
    console.warn('JWT_SECRET is missing or weak; using a temporary development-only secret');
  }

  return globalForAuth.__assessmentDevJwtSecret;
}

export type UserRole = 'super_admin' | 'admin' | 'pengajar' | 'peserta' | 'user';

export interface AuthUser {
  id?: number;
  nik: string;
  nama: string;
  role: UserRole;
  unit_kerja: string;
  jabatan?: string;
  kelas?: string;
  kelompok?: string;
  departemen?: string;
  email?: string;
}

export function isAdminRole(role?: string | null): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function isStaffRole(role?: string | null): boolean {
  return role === 'super_admin' || role === 'admin' || role === 'pengajar';
}

export function isParticipantRole(role?: string | null): boolean {
  return role === 'peserta' || role === 'user';
}

export function signAuthToken(payload: AuthUser): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '1d' });
}

export function verifyAuthToken(token: string): AuthUser | null {
  const secret = getJwtSecret();
  try {
    const decoded = jwt.verify(token, secret) as AuthUser;
    if (!decoded.nik || !decoded.nama || !decoded.role) {
      return null;
    }
    return {
      id: decoded.id,
      nik: decoded.nik,
      nama: decoded.nama,
      role: decoded.role,
      unit_kerja: decoded.unit_kerja || '',
      jabatan: decoded.jabatan || '',
      kelas: decoded.kelas || '',
      kelompok: decoded.kelompok || '',
      departemen: decoded.departemen || '',
      email: decoded.email || '',
    };
  } catch {
    return null;
  }
}

export function getAuthUserFromRequest(req: NextApiRequest): AuthUser | null {
  const token = req.cookies?.token;
  if (!token) return null;
  return verifyAuthToken(token);
}

export function requireAuth(
  req: NextApiRequest,
  res: NextApiResponse,
  allowedRoles?: UserRole | UserRole[]
): AuthUser | null {
  const user = getAuthUserFromRequest(req);
  if (!user) {
    res.status(401).json({ message: 'Sesi tidak valid atau telah berakhir' });
    return null;
  }
  if (allowedRoles) {
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    // Treat 'super_admin' as having 'admin' privileges too
    const effectiveMatch =
      roles.includes(user.role) || (roles.includes('admin') && user.role === 'super_admin');
    if (roles.length > 0 && !effectiveMatch) {
      res.status(403).json({ message: 'Akses ditolak: hak akses tidak mencukupi' });
      return null;
    }
  }
  return user;
}

export function setAuthCookies(res: NextApiResponse, token: string, role: string) {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge: 60 * 60 * 24,
  };

  res.setHeader('Set-Cookie', [
    serialize('token', token, cookieOptions),
    serialize('role', role, cookieOptions),
  ]);
}

export function clearAuthCookies(res: NextApiResponse) {
  const expiredOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    expires: new Date(0),
    path: '/',
  };

  res.setHeader('Set-Cookie', [
    serialize('token', '', expiredOptions),
    serialize('role', '', expiredOptions),
  ]);
}
