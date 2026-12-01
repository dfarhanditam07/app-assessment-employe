import { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import { getAuthUserFromRequest } from '@/lib/auth';
import { query } from '@/lib/mysql';

interface UserRow extends RowDataPacket {
  id: number;
  nik: string;
  nama: string;
  role: 'admin' | 'user';
  unit_kerja: string;
  jabatan: string;
  email: string;
  is_active: number;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const sessionUser = getAuthUserFromRequest(req);
  if (!sessionUser) {
    return res.status(401).json({ message: 'Tidak ada sesi login atau token kedaluwarsa' });
  }

  try {
    const rows = await query<UserRow[]>(
      'SELECT id, nik, nama, role, unit_kerja, jabatan, email, is_active FROM users WHERE nik = ? LIMIT 1',
      [sessionUser.nik]
    );

    if (rows[0]) {
      const dbUser = rows[0];
      return res.status(200).json({
        id: dbUser.id,
        nik: dbUser.nik,
        nama: dbUser.nama,
        role: dbUser.role,
        unit_kerja: dbUser.unit_kerja || '',
        jabatan: dbUser.jabatan || '',
        email: dbUser.email || '',
      });
    }
  } catch (error) {
    console.warn('Database lookup failed in /api/auth/me, falling back to token:', error);
  }

  return res.status(200).json(sessionUser);
}
