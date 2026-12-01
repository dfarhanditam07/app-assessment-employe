import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getPool } from '@/lib/mysql';
import { getAuthUserFromRequest, isStaffRole } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { formatDateTimeForClient, validateExamInput } from '@/lib/exam-validation';

function parseId(value: string | string[] | undefined): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = getAuthUserFromRequest(req);
  if (!user) return res.status(401).json({ message: 'Sesi tidak valid atau telah berakhir' });
  if (!isStaffRole(user.role)) return res.status(403).json({ message: 'Akses ditolak' });

  const id = parseId(req.query.id);
  if (!id) return res.status(400).json({ message: 'ID ujian tidak valid' });

  if (req.method === 'GET') {
    try {
      const connection = await getPool().getConnection();
      try {
        const [rows] = await connection.execute<RowDataPacket[]>(
          'SELECT * FROM exams WHERE id = ? LIMIT 1',
          [id]
        );
        if (!rows.length) return res.status(404).json({ message: 'Ujian tidak ditemukan' });
        const [questionRows] = await connection.execute<RowDataPacket[]>(
          'SELECT question_id FROM exam_questions WHERE exam_id = ? ORDER BY order_index, id',
          [id]
        );
        return res.status(200).json({
          ...rows[0],
          start_time: formatDateTimeForClient(rows[0].start_time),
          end_time: formatDateTimeForClient(rows[0].end_time),
          question_ids: questionRows.map(row => Number(row.question_id)),
        });
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Exam detail API error:', error);
      return res.status(500).json({ message: 'Gagal memuat detail ujian' });
    }
  }

  if (req.method !== 'PATCH') {
    res.setHeader('Allow', ['GET', 'PATCH']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  }

  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [examRows] = await connection.execute<RowDataPacket[]>(
      'SELECT id, title FROM exams WHERE id = ? FOR UPDATE',
      [id]
    );
    if (!examRows.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Ujian tidak ditemukan' });
    }

    const body = req.body as Record<string, unknown> | null;
    if (body && Object.keys(body).length === 1 && body.status === 'archived') {
      await connection.execute('UPDATE exams SET status = ? WHERE id = ?', ['archived', id]);
      await connection.commit();
      await logAudit(user, 'ARCHIVE_EXAM', 'exams', id, `Mengarsipkan ujian ${examRows[0].title}`);
      return res.status(200).json({ id, status: 'archived' });
    }

    const validation = validateExamInput(req.body);
    if (!validation.success) {
      await connection.rollback();
      return res.status(400).json({ message: validation.message });
    }

    const [attemptRows] = await connection.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM exam_attempts WHERE exam_id = ?',
      [id]
    );
    if (Number(attemptRows[0]?.total || 0) > 0) {
      await connection.rollback();
      return res.status(409).json({
        message:
          'Ujian tidak dapat diubah setelah peserta mulai mengerjakannya. Arsipkan ujian untuk menutupnya.',
      });
    }

    const exam = validation.value;
    if (exam.access_token) {
      const [existingToken] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM exams WHERE access_token = ? AND id <> ? LIMIT 1',
        [exam.access_token, id]
      );
      if (existingToken.length) {
        await connection.rollback();
        return res.status(409).json({ message: 'Token akses sudah digunakan' });
      }
    }
    if (exam.question_ids.length) {
      const [questions] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM question_banks WHERE is_published = 1 AND id IN (${exam.question_ids.map(() => '?').join(',')})`,
        exam.question_ids
      );
      if (questions.length !== exam.question_ids.length) {
        await connection.rollback();
        return res.status(400).json({ message: 'Semua soal harus ada dan sudah dipublikasikan' });
      }
    }

    await connection.execute(
      `UPDATE exams SET
        title = ?, description = ?, subject = ?, access_token = ?,
        duration_minutes = ?, passing_score = ?, start_time = ?, end_time = ?,
        question_count = ?, shuffle_questions = ?, shuffle_options = ?,
        max_attempts = ?, show_result = ?, show_explanation = ?,
        allow_certificate = ?, instructions = ?, status = ?
       WHERE id = ?`,
      [
        exam.title,
        exam.description || null,
        exam.subject,
        exam.access_token,
        exam.duration_minutes,
        exam.passing_score,
        exam.start_time,
        exam.end_time,
        exam.question_ids.length,
        exam.shuffle_questions ? 1 : 0,
        exam.shuffle_options ? 1 : 0,
        exam.max_attempts,
        exam.show_result ? 1 : 0,
        exam.show_explanation ? 1 : 0,
        exam.allow_certificate ? 1 : 0,
        exam.instructions || null,
        exam.status,
        id,
      ]
    );
    await connection.execute('DELETE FROM exam_questions WHERE exam_id = ?', [id]);
    for (let index = 0; index < exam.question_ids.length; index++) {
      await connection.execute<ResultSetHeader>(
        'INSERT INTO exam_questions (exam_id, question_id, order_index, points) SELECT ?, id, ?, points FROM question_banks WHERE id = ? AND is_published = 1',
        [id, index + 1, exam.question_ids[index]]
      );
    }
    await connection.commit();
    await logAudit(user, 'UPDATE_EXAM', 'exams', id, `Memperbarui ujian ${exam.title}`);
    return res.status(200).json({ id });
  } catch (error) {
    await connection.rollback();
    console.error('Exam update API error:', error);
    return res.status(500).json({ message: 'Gagal memperbarui ujian' });
  } finally {
    connection.release();
  }
}
