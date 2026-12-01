import { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { execute, query } from '@/lib/mysql';
import { requireAuth, setAuthCookies, signAuthToken } from '@/lib/auth';

interface UserPasswordRow extends RowDataPacket {
  id: number;
  nik: string;
  password: string;
  nama: string;
  role: 'admin' | 'user';
  unit_kerja: string;
  jabatan: string;
  email: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', ['PATCH']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  }

  const authUser = requireAuth(req, res);
  if (!authUser) return;

  try {
    const { nama, unit_kerja, jabatan, email, currentPassword, newPassword } = req.body;

    const rows = await query<UserPasswordRow[]>(
      'SELECT id, nik, password, nama, role, unit_kerja, jabatan, email FROM users WHERE nik = ? LIMIT 1',
      [authUser.nik]
    );

    const existing = rows[0];
    if (!existing) {
      return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    }

    let nextPassword = existing.password;
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Password saat ini wajib diisi untuk mengubah password' });
      }
      const isBcrypt = /^\$2[aby]\$/.test(existing.password);
      const valid = isBcrypt
        ? await bcrypt.compare(currentPassword, existing.password)
        : existing.password === currentPassword;

      if (!valid) {
        return res.status(400).json({ message: 'Password saat ini tidak sesuai' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ message: 'Password baru minimal 6 karakter' });
      }
      nextPassword = await bcrypt.hash(String(newPassword), 10);
    }

    const updatedNama = typeof nama === 'string' && nama.trim() ? nama.trim() : existing.nama;
    const updatedUnit = typeof unit_kerja === 'string' ? unit_kerja.trim() : existing.unit_kerja;
    const updatedJabatan = typeof jabatan === 'string' ? jabatan.trim() : existing.jabatan;
    const updatedEmail = typeof email === 'string' ? email.trim() : existing.email;

    await execute(
      'UPDATE users SET nama = ?, unit_kerja = ?, jabatan = ?, email = ?, password = ? WHERE nik = ?',
      [updatedNama, updatedUnit, updatedJabatan, updatedEmail, nextPassword, authUser.nik]
    );

    const refreshedUser = {
      id: existing.id,
      nik: existing.nik,
      nama: updatedNama,
      role: existing.role,
      unit_kerja: updatedUnit,
      jabatan: updatedJabatan,
      email: updatedEmail,
    };

    const newToken = signAuthToken(refreshedUser);
    setAuthCookies(res, newToken, existing.role);

    return res.status(200).json({
      message: newPassword ? 'Profil dan password berhasil diperbarui' : 'Profil berhasil diperbarui',
      user: refreshedUser,
    });
  } catch (error) {
    console.error('Profile update error:', error);
    return res.status(500).json({ message: 'Gagal memperbarui profil' });
  }
}
