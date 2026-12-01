import type { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { execute, query, SqlParam } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';

interface UserRow extends RowDataPacket {
  id: number;
  nik: string;
  nama: string;
  role: 'admin' | 'user';
  unit_kerja: string;
  jabatan: string;
  email: string;
  is_active: number;
  created_at: Date;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const authUser = requireAuth(req, res, 'admin');
  if (!authUser) return;

  try {
    if (req.method === 'GET') {
      const { search, role } = req.query;
      const conditions: string[] = [];
      const params: SqlParam[] = [];

      if (search && typeof search === 'string' && search.trim()) {
        const term = `%${search.trim()}%`;
        conditions.push('(nik LIKE ? OR nama LIKE ? OR unit_kerja LIKE ? OR jabatan LIKE ?)');
        params.push(term, term, term, term);
      }

      if (role && typeof role === 'string' && (role === 'admin' || role === 'user')) {
        conditions.push('role = ?');
        params.push(role);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const rows = await query<UserRow[]>(
        `SELECT id, nik, nama, role, unit_kerja, jabatan, email, is_active, created_at
         FROM users
         ${whereClause}
         ORDER BY created_at DESC`,
        params
      );

      return res.status(200).json(
        rows.map(r => ({
          ...r,
          is_active: Boolean(r.is_active),
        }))
      );
    }

    if (req.method === 'POST') {
      const { nik, nama, password, role, unit_kerja, jabatan, email } = req.body;

      if (!nik || !nama || !password) {
        return res.status(400).json({ message: 'NIK, nama, dan password wajib diisi' });
      }

      if (String(password).length < 6) {
        return res.status(400).json({ message: 'Password minimal 6 karakter' });
      }

      const existing = await query<RowDataPacket[]>('SELECT id FROM users WHERE nik = ? LIMIT 1', [
        String(nik).trim(),
      ]);
      if (existing.length > 0) {
        return res.status(409).json({ message: 'NIK sudah terdaftar' });
      }

      const passwordHash = await bcrypt.hash(String(password), 10);
      const userRole = role === 'admin' ? 'admin' : 'user';

      const result = await execute(
        `INSERT INTO users (nik, password, nama, role, unit_kerja, jabatan, email, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          String(nik).trim(),
          passwordHash,
          String(nama).trim(),
          userRole,
          String(unit_kerja || '').trim(),
          String(jabatan || '').trim(),
          String(email || '').trim(),
        ]
      );

      return res.status(201).json({
        id: result.insertId,
        nik: String(nik).trim(),
        nama: String(nama).trim(),
        role: userRole,
        unit_kerja: String(unit_kerja || '').trim(),
        jabatan: String(jabatan || '').trim(),
        email: String(email || '').trim(),
        is_active: true,
        created_at: new Date(),
      });
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  } catch (error) {
    console.error('Users API error:', error);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
}
