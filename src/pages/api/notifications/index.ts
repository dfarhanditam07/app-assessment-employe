import type { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';

interface NotificationRow extends RowDataPacket {
  id: number;
  user_nik: string | null;
  target_role: 'all' | 'admin' | 'user';
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  is_read: number;
  created_at: Date;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const authUser = requireAuth(req, res);
  if (!authUser) return;

  try {
    if (req.method === 'GET') {
      const rows = await query<NotificationRow[]>(
        `SELECT id, user_nik, target_role, title, message, type, is_read, created_at
         FROM notifications
         WHERE user_nik = ? OR (user_nik IS NULL AND target_role IN ('all', ?))
         ORDER BY created_at DESC
         LIMIT 15`,
        [authUser.nik, authUser.role]
      );

      return res.status(200).json(
        rows.map(r => ({
          ...r,
          is_read: Boolean(r.is_read),
        }))
      );
    }

    if (req.method === 'PATCH') {
      const { id, markAll } = req.body || {};

      if (markAll) {
        await execute(
          `UPDATE notifications SET is_read = 1
           WHERE user_nik = ? OR (user_nik IS NULL AND target_role IN ('all', ?))`,
          [authUser.nik, authUser.role]
        );
      } else if (id) {
        await execute('UPDATE notifications SET is_read = 1 WHERE id = ?', [Number(id)]);
      }

      return res.status(200).json({ message: 'Notifikasi ditandai telah dibaca' });
    }

    res.setHeader('Allow', ['GET', 'PATCH']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  } catch (error) {
    console.error('Notifications API error:', error);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
}
