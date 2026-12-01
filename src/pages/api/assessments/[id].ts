import type { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';

interface AssessmentDetailRow extends RowDataPacket {
  id: number;
  nik: string;
  nama: string;
  unit_kerja: string;
  jawaban: string | unknown[];
  telling_score: number;
  selling_score: number;
  participating_score: number;
  delegating_score: number;
  dominant_style: string;
  leadership_style: string;
  notes: string | null;
  created_at: Date;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const authUser = requireAuth(req, res);
  if (!authUser) return;

  const { id } = req.query;
  const numericId = Number(id);
  if (!numericId || Number.isNaN(numericId)) {
    return res.status(400).json({ error: 'ID assessment tidak valid' });
  }

  try {
    if (req.method === 'GET') {
      const rows = await query<AssessmentDetailRow[]>(
        'SELECT * FROM assessments WHERE id = ? LIMIT 1',
        [numericId]
      );
      const row = rows[0];
      if (!row) {
        return res.status(404).json({ error: 'Assessment tidak ditemukan' });
      }
      if (authUser.role !== 'admin' && row.nik !== authUser.nik) {
        return res.status(403).json({ error: 'Akses ditolak' });
      }

      return res.status(200).json({
        id: row.id,
        nik: row.nik,
        nama: row.nama,
        unit_kerja: row.unit_kerja,
        jawaban: typeof row.jawaban === 'string' ? JSON.parse(row.jawaban) : row.jawaban,
        result: {
          telling: row.telling_score,
          selling: row.selling_score,
          participating: row.participating_score,
          delegating: row.delegating_score,
          dominantStyle: row.dominant_style,
        },
        leadership_style: row.leadership_style,
        notes: row.notes,
        created_at: row.created_at,
      });
    }

    if (req.method === 'DELETE') {
      if (authUser.role !== 'admin') {
        return res.status(403).json({ error: 'Hanya admin yang dapat menghapus data assessment' });
      }
      const result = await execute('DELETE FROM assessments WHERE id = ?', [numericId]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Assessment tidak ditemukan' });
      }
      return res.status(200).json({ message: 'Data assessment berhasil dihapus' });
    }

    res.setHeader('Allow', ['GET', 'DELETE']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  } catch (error) {
    console.error('Assessment detail API error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
