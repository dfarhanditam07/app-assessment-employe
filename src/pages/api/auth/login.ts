import { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/mysql';
import { AuthUser, setAuthCookies, signAuthToken } from '@/lib/auth';

interface UserRow extends RowDataPacket {
  id: number;
  nik: string;
  password: string;
  nama: string;
  role: 'admin' | 'user';
  unit_kerja: string;
  jabatan: string;
  email: string;
  is_active: number;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  try {
    const { nik, password } = req.body;

    if (!nik || !password) {
      return res.status(400).json({ message: 'NIK dan password harus diisi' });
    }

    const rows = await query<UserRow[]>(
      'SELECT id, nik, password, nama, role, unit_kerja, jabatan, email, is_active FROM users WHERE nik = ? LIMIT 1',
      [String(nik).trim()]
    );

    const user = rows[0];
    if (!user) {
      return res.status(401).json({ message: 'NIK tidak ditemukan' });
    }

    if (user.is_active === 0) {
      return res.status(403).json({ message: 'Akun Anda dinonaktifkan. Hubungi Administrator.' });
    }

    const isBcryptHash = /^\$2[aby]\$/.test(user.password);
    const passwordMatches = isBcryptHash
      ? await bcrypt.compare(password, user.password)
      : user.password === password;

    if (!passwordMatches) {
      return res.status(401).json({ message: 'Password salah' });
    }

    const payload: AuthUser = {
      id: user.id,
      nik: user.nik,
      nama: user.nama,
      role: user.role,
      unit_kerja: user.unit_kerja || '',
      jabatan: user.jabatan || '',
      email: user.email || '',
    };

    const token = signAuthToken(payload);
    setAuthCookies(res, token, user.role);

    return res.status(200).json({ message: 'Login berhasil', user: payload });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Terjadi kesalahan koneksi database server' });
  }
}
