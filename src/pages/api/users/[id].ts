import type { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { execute, query } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const authUser = requireAuth(req, res, 'admin');
  if (!authUser) return;

  const numericId = Number(req.query.id);
  if (!numericId || Number.isNaN(numericId)) {
    return res.status(400).json({ message: 'ID pengguna tidak valid' });
  }

  try {
    if (req.method === 'PUT') {
      const { nama, role, unit_kerja, jabatan, email, is_active, password } = req.body;

      const existing = await query<RowDataPacket[]>('SELECT id, nik FROM users WHERE id = ? LIMIT 1', [
        numericId,
      ]);
      if (existing.length === 0) {
        return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
      }

      if (password && String(password).trim().length > 0) {
        if (String(password).length < 6) {
          return res.status(400).json({ message: 'Password minimal 6 karakter' });
        }
        const hash = await bcrypt.hash(String(password), 10);
        await execute(
          `UPDATE users SET nama = ?, role = ?, unit_kerja = ?, jabatan = ?, email = ?, is_active = ?, password = ?
           WHERE id = ?`,
          [
            String(nama || '').trim(),
            role === 'admin' ? 'admin' : 'user',
            String(unit_kerja || '').trim(),
            String(jabatan || '').trim(),
            String(email || '').trim(),
            is_active === false ? 0 : 1,
            hash,
            numericId,
          ]
        );
      } else {
        await execute(
          `UPDATE users SET nama = ?, role = ?, unit_kerja = ?, jabatan = ?, email = ?, is_active = ?
           WHERE id = ?`,
          [
            String(nama || '').trim(),
            role === 'admin' ? 'admin' : 'user',
            String(unit_kerja || '').trim(),
            String(jabatan || '').trim(),
            String(email || '').trim(),
            is_active === false ? 0 : 1,
            numericId,
          ]
        );
      }

      return res.status(200).json({ message: 'Data pengguna berhasil diperbarui' });
    }

    if (req.method === 'DELETE') {
      const existing = await query<(RowDataPacket & { nik: string })[]>(
        'SELECT nik FROM users WHERE id = ? LIMIT 1',
        [numericId]
      );
      if (existing.length === 0) {
        return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
      }
      if (existing[0].nik === authUser.nik) {
        return res.status(400).json({ message: 'Tidak dapat menghapus akun yang sedang digunakan' });
      }

      await execute('DELETE FROM users WHERE id = ?', [numericId]);
      return res.status(200).json({ message: 'Pengguna berhasil dihapus' });
    }

    res.setHeader('Allow', ['PUT', 'DELETE']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  } catch (error) {
    console.error('User detail API error:', error);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
}
