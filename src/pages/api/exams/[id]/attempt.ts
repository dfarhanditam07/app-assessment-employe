import type { NextApiRequest, NextApiResponse } from 'next';
import { randomInt, timingSafeEqual } from 'crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getPool } from '@/lib/mysql';
import { getAuthUserFromRequest, isParticipantRole } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

interface ExamQuestionRow extends RowDataPacket {
  question_id: number;
  points: number;
  options: string | Array<{ key: string }>;
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value == null ? fallback : (value as T);
}

function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = randomInt(index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function tokenMatches(expected: string, provided: unknown): boolean {
  if (typeof provided !== 'string') return false;
  const actual = Buffer.from(provided.trim().toUpperCase());
  const required = Buffer.from(expected.toUpperCase());
  return actual.length === required.length && timingSafeEqual(actual, required);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = getAuthUserFromRequest(req);
  if (!user) return res.status(401).json({ message: 'Sesi tidak valid atau telah berakhir' });
  if (!isParticipantRole(user.role))
    return res.status(403).json({ message: 'Akses peserta diperlukan' });
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  }

  const rawId = req.query.id;
  if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) {
    return res.status(400).json({ message: 'ID ujian tidak valid' });
  }
  const examId = Number(rawId);
  if (!Number.isSafeInteger(examId) || examId < 1) {
    return res.status(400).json({ message: 'ID ujian tidak valid' });
  }

  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [examRows] = await connection.execute<RowDataPacket[]>(
      `SELECT *, (start_time IS NULL OR start_time <= CURRENT_TIMESTAMP) AS schedule_started,
         (end_time IS NULL OR end_time > CURRENT_TIMESTAMP) AS schedule_open
       FROM exams WHERE id = ? FOR UPDATE`,
      [examId]
    );
    const exam = examRows[0];
    if (!exam) {
      await connection.rollback();
      return res.status(404).json({ message: 'Ujian tidak ditemukan' });
    }
    if (exam.access_token && !tokenMatches(String(exam.access_token), req.body?.access_token)) {
      await connection.rollback();
      return res.status(403).json({ message: 'Token akses ujian salah' });
    }

    const [activeRows] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM exam_attempts
       WHERE exam_id = ? AND user_nik = ? AND status = 'in_progress'
       ORDER BY started_at DESC LIMIT 1`,
      [examId, user.nik]
    );
    if (activeRows.length) {
      await connection.commit();
      return res.status(200).json({ attempt_id: Number(activeRows[0].id), resumed: true });
    }
    if (exam.status !== 'published') {
      await connection.rollback();
      return res.status(404).json({ message: 'Ujian tidak ditemukan atau belum dipublikasikan' });
    }
    if (!exam.schedule_started || !exam.schedule_open) {
      await connection.rollback();
      return res.status(409).json({ message: 'Ujian belum dimulai atau jadwalnya telah berakhir' });
    }

    const [attemptCountRows] = await connection.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM exam_attempts WHERE exam_id = ? AND user_nik = ?',
      [examId, user.nik]
    );
    const attemptNumber = Number(attemptCountRows[0]?.total || 0) + 1;
    if (attemptNumber > Number(exam.max_attempts)) {
      await connection.rollback();
      return res.status(409).json({ message: 'Batas percobaan ujian telah tercapai' });
    }

    const [questionRows] = await connection.execute<ExamQuestionRow[]>(
      `SELECT eq.question_id, eq.points, qb.options
       FROM exam_questions eq
       JOIN question_banks qb ON qb.id = eq.question_id AND qb.is_published = 1
       WHERE eq.exam_id = ? ORDER BY eq.order_index, eq.id`,
      [examId]
    );
    if (!questionRows.length || questionRows.length !== Number(exam.question_count)) {
      await connection.rollback();
      return res
        .status(409)
        .json({ message: 'Soal ujian tidak lengkap atau sudah tidak tersedia' });
    }

    const orderedRows = exam.shuffle_questions ? shuffled(questionRows) : questionRows;
    const questionOrder = orderedRows.map(row => Number(row.question_id));
    const optionOrders: Record<string, string[]> = {};
    for (const row of questionRows) {
      const options = parseJson<Array<{ key: string }>>(row.options, []);
      optionOrders[String(row.question_id)] = exam.shuffle_options
        ? shuffled(options.map(option => option.key))
        : options.map(option => option.key);
    }
    const maxScore = questionRows.reduce((total, row) => total + Number(row.points), 0);
    const [inserted] = await connection.execute<ResultSetHeader>(
      `INSERT INTO exam_attempts (
        exam_id, user_nik, user_nama, unit_kerja, attempt_number,
        question_order, option_orders, answers, flagged_questions, max_score,
        time_remaining_seconds, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, JSON_OBJECT(), JSON_ARRAY(), ?, ?, 'in_progress')`,
      [
        examId,
        user.nik,
        user.nama,
        user.unit_kerja || '',
        attemptNumber,
        JSON.stringify(questionOrder),
        JSON.stringify(optionOrders),
        maxScore,
        Number(exam.duration_minutes) * 60,
      ]
    );
    await connection.commit();
    await logAudit(
      user,
      'START_EXAM',
      'exam_attempts',
      inserted.insertId,
      `Memulai ujian ${exam.title}`
    );
    return res.status(201).json({ attempt_id: inserted.insertId, resumed: false });
  } catch (error) {
    await connection.rollback();
    console.error('Exam attempt start API error:', error);
    return res.status(500).json({ message: 'Gagal memulai ujian' });
  } finally {
    connection.release();
  }
}
