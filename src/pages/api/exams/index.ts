import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getPool, query } from '@/lib/mysql';
import { getAuthUserFromRequest, isParticipantRole, isStaffRole } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { formatDateTimeForClient, validateExamInput } from '@/lib/exam-validation';

interface ExamRow extends RowDataPacket {
  id: number;
  title: string;
  description: string | null;
  subject: string;
  access_token: string | null;
  duration_minutes: number;
  passing_score: number;
  start_time: Date | string | null;
  end_time: Date | string | null;
  question_count: number;
  shuffle_questions: number;
  shuffle_options: number;
  max_attempts: number;
  show_result: number;
  show_explanation: number;
  allow_certificate: number;
  instructions: string | null;
  status: 'draft' | 'published' | 'archived';
  created_by: string;
  created_at: Date;
  attempts_used?: number;
  in_progress_attempt_id?: number | null;
  attempts_total?: number;
  current_question_count?: number;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = getAuthUserFromRequest(req);
  if (!user) return res.status(401).json({ message: 'Sesi tidak valid atau telah berakhir' });

  if (req.method === 'GET') {
    try {
      if (isStaffRole(user.role)) {
        const rows = await query<ExamRow[]>(
          `SELECT e.*,
             (SELECT COUNT(*) FROM exam_questions eq WHERE eq.exam_id = e.id) AS current_question_count,
             (SELECT COUNT(*) FROM exam_attempts a WHERE a.exam_id = e.id) AS attempts_total
           FROM exams e ORDER BY e.updated_at DESC`
        );
        return res.status(200).json(
          rows.map(row => ({
            ...row,
            question_count: Number(row.current_question_count ?? row.question_count),
            start_time: formatDateTimeForClient(row.start_time),
            end_time: formatDateTimeForClient(row.end_time),
          }))
        );
      }

      if (!isParticipantRole(user.role)) {
        return res.status(403).json({ message: 'Akses ditolak' });
      }

      const rows = await query<ExamRow[]>(
        `SELECT e.id, e.title, e.description, e.subject, e.duration_minutes, e.passing_score,
           e.start_time, e.end_time, e.question_count, e.max_attempts, e.show_result,
           e.show_explanation, e.allow_certificate, e.instructions, e.status,
           (SELECT COUNT(*) FROM exam_attempts a
             WHERE a.exam_id = e.id AND a.user_nik = ? AND a.status IN ('submitted', 'graded')) AS attempts_used,
           (SELECT a.id FROM exam_attempts a
             WHERE a.exam_id = e.id AND a.user_nik = ? AND a.status = 'in_progress'
             ORDER BY a.started_at DESC LIMIT 1) AS in_progress_attempt_id
         FROM exams e
         WHERE e.status = 'published'
         ORDER BY e.start_time IS NULL, e.start_time ASC, e.created_at DESC`,
        [user.nik, user.nik]
      );
      return res.status(200).json(
        rows.map(row => ({
          ...row,
          start_time: formatDateTimeForClient(row.start_time),
          end_time: formatDateTimeForClient(row.end_time),
        }))
      );
    } catch (error) {
      console.error('Exams list API error:', error);
      return res.status(500).json({ message: 'Gagal memuat daftar ujian' });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  }
  if (!isStaffRole(user.role)) return res.status(403).json({ message: 'Akses ditolak' });

  const validation = validateExamInput(req.body);
  if (!validation.success) return res.status(400).json({ message: validation.message });

  const exam = validation.value;
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [questions] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM question_banks WHERE is_published = 1 AND id IN (${exam.question_ids.map(() => '?').join(',') || 'NULL'})`,
      exam.question_ids
    );
    if (questions.length !== exam.question_ids.length) {
      await connection.rollback();
      return res.status(400).json({ message: 'Semua soal harus ada dan sudah dipublikasikan' });
    }
    if (exam.access_token) {
      const [existingToken] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM exams WHERE access_token = ? LIMIT 1',
        [exam.access_token]
      );
      if (existingToken.length) {
        await connection.rollback();
        return res.status(409).json({ message: 'Token akses sudah digunakan' });
      }
    }

    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO exams (
        title, description, subject, access_token, duration_minutes, passing_score,
        start_time, end_time, question_count, shuffle_questions, shuffle_options,
        max_attempts, show_result, show_explanation, allow_certificate, instructions,
        status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        user.nik,
      ]
    );
    for (let index = 0; index < exam.question_ids.length; index++) {
      await connection.execute(
        'INSERT INTO exam_questions (exam_id, question_id, order_index, points) SELECT ?, id, ?, points FROM question_banks WHERE id = ? AND is_published = 1',
        [result.insertId, index + 1, exam.question_ids[index]]
      );
    }
    await connection.commit();
    await logAudit(user, 'CREATE_EXAM', 'exams', result.insertId, `Membuat ujian ${exam.title}`);
    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    await connection.rollback();
    console.error('Exam creation API error:', error);
    return res.status(500).json({ message: 'Gagal membuat ujian' });
  } finally {
    connection.release();
  }
}
