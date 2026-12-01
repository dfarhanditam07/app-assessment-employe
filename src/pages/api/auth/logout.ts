import { NextApiRequest, NextApiResponse } from 'next';
import { clearAuthCookies } from '@/lib/auth';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  clearAuthCookies(res);
  return res.status(200).json({ message: 'Logout berhasil' });
}
