import type { NextApiRequest, NextApiResponse } from 'next';
import { requireAuth } from '@/lib/auth';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const user = requireAuth(req, res, ['super_admin', 'admin', 'pengajar']);
  if (!user) return;

  return res.status(503).json({
    message: 'Integrasi AI ditunda dan belum dikonfigurasi untuk instalasi ini.',
  });
}
