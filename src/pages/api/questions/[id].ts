import type { NextApiRequest, NextApiResponse } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { mapQuestionRow } from './index';
import { validateQuestionInput } from '@/lib/question-validation';

function serializeJsonColumn(value: unknown): string {
  if (typeof value === 'string') {
    try {
      return JSON.stringify(JSON.parse(value));
    } catch {
      return JSON.stringify(value);
    }
  }
  return JSON.stringify(value ?? null);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = requireAuth(req, res, ['super_admin', 'admin', 'pengajar']);
  if (!user) return;

  const numericId = Number(req.query.id);
  if (!Number.isSafeInteger(numericId) || numericId < 1) {
    return res.status(400).json({ message: 'ID soal tidak valid' });
  }

  try {
    if (req.method === 'GET') {
      const rows = await query<RowDataPacket[]>(
        'SELECT * FROM question_banks WHERE id = ? LIMIT 1',
        [numericId]
      );
      if (rows.length === 0) {
        return res.status(404).json({ message: 'Soal tidak ditemukan' });
      }
      return res.status(200).json(mapQuestionRow(rows[0] as never));
    }

    if (req.method === 'PUT') {
      const validation = validateQuestionInput(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: validation.message });
      }
      const existing = await query<RowDataPacket[]>(
        'SELECT id FROM question_banks WHERE id = ? LIMIT 1',
        [numericId]
      );
      if (existing.length === 0) {
        return res.status(404).json({ message: 'Soal tidak ditemukan' });
      }
      const attempts = await query<RowDataPacket[]>(
        `SELECT COUNT(*) AS total
         FROM exam_questions eq
         JOIN exam_attempts ea ON ea.exam_id = eq.exam_id
         WHERE eq.question_id = ?`,
        [numericId]
      );
      if (Number(attempts[0]?.total || 0) > 0) {
        return res.status(409).json({
          message: 'Soal tidak dapat diubah setelah digunakan dalam pengerjaan ujian.',
        });
      }
      const question = validation.value;

      await execute(
        `UPDATE question_banks SET
          code = ?, subject = ?, category = ?, topic = ?, difficulty = ?, type = ?,
          question_text = ?, options = ?, correct_answer = ?, explanation = ?, points = ?,
          media_url = ?, attachment_url = ?, table_data = ?, is_published = ?
         WHERE id = ?`,
        [
          question.code || `QB-${numericId}`,
          question.subject,
          question.category,
          question.topic,
          question.difficulty,
          question.type,
          question.question_text,
          JSON.stringify(question.options),
          JSON.stringify(question.correct_answer),
          question.explanation || null,
          question.points,
          question.media_url,
          question.attachment_url,
          question.table_data ? JSON.stringify(question.table_data) : null,
          question.is_published ? 1 : 0,
          numericId,
        ]
      );

      await logAudit(
        user,
        'UPDATE_QUESTION',
        'question_banks',
        numericId,
        `Memperbarui soal #${numericId}`
      );
      return res.status(200).json({ message: 'Soal berhasil diperbarui' });
    }

    // POST on [id] duplicates the question
    if (req.method === 'POST') {
      const rows = await query<RowDataPacket[]>(
        'SELECT * FROM question_banks WHERE id = ? LIMIT 1',
        [numericId]
      );
      if (rows.length === 0) {
        return res.status(404).json({ message: 'Soal tidak ditemukan' });
      }
      const src = rows[0];
      const newCode = `${src.code}-COPY-${Date.now().toString().slice(-4)}`;

      const result = await execute(
        `INSERT INTO question_banks (
          code, subject, category, topic, difficulty, type, question_text,
          options, correct_answer, explanation, points, media_url, attachment_url, table_data,
          is_published, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newCode,
          src.subject,
          src.category,
          src.topic,
          src.difficulty,
          src.type,
          `${src.question_text} (Salinan)`,
          serializeJsonColumn(src.options ?? []),
          serializeJsonColumn(src.correct_answer),
          src.explanation,
          src.points,
          src.media_url,
          src.attachment_url,
          src.table_data ? serializeJsonColumn(src.table_data) : null,
          0,
          user.nik,
        ]
      );

      await logAudit(
        user,
        'DUPLICATE_QUESTION',
        'question_banks',
        result.insertId,
        `Duplikasi dari soal #${numericId}`
      );
      return res.status(201).json({ id: result.insertId, code: newCode });
    }

    if (req.method === 'DELETE') {
      const usage = await query<RowDataPacket[]>(
        'SELECT COUNT(*) AS total FROM exam_questions WHERE question_id = ?',
        [numericId]
      );
      if (Number(usage[0]?.total || 0) > 0) {
        return res.status(409).json({
          message: 'Keluarkan soal dari semua ujian terlebih dahulu sebelum menghapusnya.',
        });
      }
      await execute('DELETE FROM question_banks WHERE id = ?', [numericId]);
      await logAudit(
        user,
        'DELETE_QUESTION',
        'question_banks',
        numericId,
        `Menghapus soal #${numericId}`
      );
      return res.status(200).json({ message: 'Soal berhasil dihapus' });
    }

    res.setHeader('Allow', ['GET', 'PUT', 'POST', 'DELETE']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  } catch (error) {
    console.error('Question detail API error:', error);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
}
