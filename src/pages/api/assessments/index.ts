import type { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, SqlParam } from '@/lib/mysql';
import { getAuthUserFromRequest } from '@/lib/auth';
import { Assessment, LeadershipStyle } from '@/models/Assessment';

interface AssessmentRow extends RowDataPacket {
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
  leadership_style: LeadershipStyle;
  notes: string | null;
  created_at: Date;
}

function mapAssessmentRow(row: AssessmentRow): Assessment {
  let parsedJawaban: unknown[] = [];
  if (typeof row.jawaban === 'string') {
    try {
      parsedJawaban = JSON.parse(row.jawaban);
    } catch {
      parsedJawaban = [];
    }
  } else if (Array.isArray(row.jawaban)) {
    parsedJawaban = row.jawaban;
  }

  return {
    id: row.id,
    nik: row.nik,
    nama: row.nama,
    unit_kerja: row.unit_kerja,
    jawaban: parsedJawaban as Assessment['jawaban'],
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
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const authUser = getAuthUserFromRequest(req);

    switch (req.method) {
      case 'GET': {
        if (!authUser) {
          return res.status(401).json({ error: 'Unauthorized' });
        }

        const { nik, style, unit_kerja, search, startDate, endDate } = req.query;
        const conditions: string[] = [];
        const params: SqlParam[] = [];

        // Non-admin users can only view their own assessments
        if (authUser.role !== 'admin') {
          conditions.push('nik = ?');
          params.push(authUser.nik);
        } else if (nik && typeof nik === 'string' && nik.trim()) {
          conditions.push('nik LIKE ?');
          params.push(`%${nik.trim()}%`);
        }

        if (style && typeof style === 'string' && style.trim()) {
          conditions.push('leadership_style = ?');
          params.push(style.trim());
        }

        if (unit_kerja && typeof unit_kerja === 'string' && unit_kerja.trim()) {
          conditions.push('unit_kerja = ?');
          params.push(unit_kerja.trim());
        }

        if (search && typeof search === 'string' && search.trim()) {
          const term = `%${search.trim()}%`;
          conditions.push('(nik LIKE ? OR nama LIKE ? OR unit_kerja LIKE ?)');
          params.push(term, term, term);
        }

        if (startDate && typeof startDate === 'string') {
          conditions.push('DATE(created_at) >= ?');
          params.push(startDate);
        }

        if (endDate && typeof endDate === 'string') {
          conditions.push('DATE(created_at) <= ?');
          params.push(endDate);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        const rows = await query<AssessmentRow[]>(
          `SELECT id, nik, nama, unit_kerja, jawaban, telling_score, selling_score, participating_score, delegating_score, dominant_style, leadership_style, notes, created_at
           FROM assessments
           ${whereClause}
           ORDER BY created_at DESC`,
          params
        );

        return res.status(200).json(rows.map(mapAssessmentRow));
      }

      case 'POST': {
        const body = req.body as Partial<Assessment>;

        if (!body.nik || !body.nama) {
          return res.status(400).json({ error: 'NIK dan nama harus diisi' });
        }

        if (!Array.isArray(body.jawaban) || body.jawaban.length === 0) {
          return res.status(400).json({ error: 'Jawaban tidak valid' });
        }

        if (
          !body.result ||
          typeof body.result.telling !== 'number' ||
          typeof body.result.selling !== 'number' ||
          typeof body.result.participating !== 'number' ||
          typeof body.result.delegating !== 'number'
        ) {
          return res.status(400).json({ error: 'Data hasil tidak valid' });
        }

        if (
          !body.leadership_style ||
          !['Telling', 'Selling', 'Participating', 'Delegating'].includes(body.leadership_style)
        ) {
          return res.status(400).json({ error: 'Gaya kepemimpinan tidak valid' });
        }

        const dominantStyle = body.result.dominantStyle || body.leadership_style;
        const unitKerja = body.unit_kerja || authUser?.unit_kerja || '';

        const insertResult = await execute(
          `INSERT INTO assessments (
            nik, nama, unit_kerja, jawaban,
            telling_score, selling_score, participating_score, delegating_score,
            dominant_style, leadership_style, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            body.nik,
            body.nama,
            unitKerja,
            JSON.stringify(body.jawaban),
            body.result.telling,
            body.result.selling,
            body.result.participating,
            body.result.delegating,
            dominantStyle,
            body.leadership_style,
            body.notes || null,
          ]
        );

        // Create notification for admin & user
        try {
          await execute(
            `INSERT INTO notifications (user_nik, target_role, title, message, type)
             VALUES (?, ?, ?, ?, ?)`,
            [
              null,
              'admin',
              'Assessment Baru Masuk',
              `${body.nama} (${body.nik}) telah menyelesaikan assessment dengan gaya dominan ${body.leadership_style}.`,
              'success',
            ]
          );
          await execute(
            `INSERT INTO notifications (user_nik, target_role, title, message, type)
             VALUES (?, ?, ?, ?, ?)`,
            [
              body.nik,
              'user',
              'Hasil Assessment Tersimpan',
              `Assessment Situational Leadership Anda telah selesai. Gaya dominan Anda: ${body.leadership_style}.`,
              'info',
            ]
          );
        } catch (notifErr) {
          console.warn('Failed to insert notification:', notifErr);
        }

        return res.status(201).json({
          id: insertResult.insertId,
          nik: body.nik,
          nama: body.nama,
          unit_kerja: unitKerja,
          jawaban: body.jawaban,
          result: {
            telling: body.result.telling,
            selling: body.result.selling,
            participating: body.result.participating,
            delegating: body.result.delegating,
            dominantStyle,
          },
          leadership_style: body.leadership_style,
          created_at: new Date(),
        });
      }

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
    }
  } catch (error) {
    console.error('Database error in /api/assessments:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
