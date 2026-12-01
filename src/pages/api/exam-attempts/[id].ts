import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { getPool } from '@/lib/mysql';
import { getAuthUserFromRequest, isParticipantRole } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import type { QuestionType } from '@/models/CBT';

interface AttemptRow extends RowDataPacket {
  id: number;
  exam_id: number;
  user_nik: string;
  user_nama: string;
  question_order: unknown;
  option_orders: unknown;
  answers: unknown;
  flagged_questions: unknown;
  score: number;
  max_score: number;
  percentage: number;
  passed: number;
  needs_manual_grading: number;
  status: 'in_progress' | 'submitted' | 'graded';
  started_at: Date | string;
  submitted_at: Date | string | null;
  remaining_seconds: number;
  exam_title: string;
  exam_subject: string;
  duration_minutes: number;
  passing_score: number;
  show_result: number;
  show_explanation: number;
}

interface AttemptQuestionRow extends RowDataPacket {
  id: number;
  question_text: string;
  type: QuestionType;
  options: unknown;
  correct_answer: unknown;
  explanation: string | null;
  points: number;
  media_url: string | null;
  attachment_url: string | null;
  table_data: unknown;
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return value as T;
    }
  }
  return value == null ? fallback : (value as T);
}

function parseId(value: string | string[] | undefined): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLocaleLowerCase() : '';
}

function isCorrectAnswer(type: QuestionType, answer: unknown, correctAnswer: unknown): boolean {
  const expected = parseJson<string | string[]>(correctAnswer, '');
  if (type === 'complex_multiple_choice') {
    if (!Array.isArray(answer) || !Array.isArray(expected)) return false;
    const actualValues = [...new Set(answer.map(String))].sort();
    const expectedValues = [...new Set(expected.map(String))].sort();
    return (
      actualValues.length === expectedValues.length &&
      actualValues.every((value, index) => value === expectedValues[index])
    );
  }
  if (type === 'short_answer') {
    const possibleAnswers = Array.isArray(expected) ? expected : [expected];
    return possibleAnswers.some(value => normalizeText(answer) === normalizeText(value));
  }
  return typeof answer === 'string' && typeof expected === 'string' && answer === expected;
}

async function loadAttempt(connection: PoolConnection, id: number) {
  const [rows] = await connection.execute<AttemptRow[]>(
    `SELECT a.*, e.title AS exam_title, e.subject AS exam_subject, e.duration_minutes,
       e.passing_score, e.show_result, e.show_explanation,
       GREATEST(0, e.duration_minutes * 60 - TIMESTAMPDIFF(SECOND, a.started_at, CURRENT_TIMESTAMP)) AS remaining_seconds
     FROM exam_attempts a JOIN exams e ON e.id = a.exam_id WHERE a.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function finalizeAttempt(connection: PoolConnection, attempt: AttemptRow) {
  const questionOrder = parseJson<number[]>(attempt.question_order, []);
  const answers = parseJson<Record<string, string | string[]>>(attempt.answers, {});
  const [questionRows] = await connection.execute<AttemptQuestionRow[]>(
    `SELECT qb.id, qb.type, qb.correct_answer, eq.points
     FROM exam_questions eq JOIN question_banks qb ON qb.id = eq.question_id
     WHERE eq.exam_id = ? AND qb.id IN (${questionOrder.map(() => '?').join(',') || 'NULL'})`,
    [attempt.exam_id, ...questionOrder]
  );
  const byId = new Map(questionRows.map(row => [Number(row.id), row]));
  let score = 0;
  let needsManualGrading = false;
  for (const questionId of questionOrder) {
    const question = byId.get(Number(questionId));
    if (!question) continue;
    if (question.type === 'essay') {
      needsManualGrading = true;
    } else if (
      isCorrectAnswer(question.type, answers[String(questionId)], question.correct_answer)
    ) {
      score += Number(question.points);
    }
  }
  const maxScore = Number(attempt.max_score);
  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 10000) / 100 : 0;
  const passed = !needsManualGrading && percentage >= Number(attempt.passing_score);
  await connection.execute(
    `UPDATE exam_attempts SET score = ?, max_score = ?, percentage = ?, passed = ?,
       needs_manual_grading = ?, status = 'submitted', submitted_at = CURRENT_TIMESTAMP,
       time_remaining_seconds = 0
     WHERE id = ? AND status = 'in_progress'`,
    [score, maxScore, percentage, passed ? 1 : 0, needsManualGrading ? 1 : 0, attempt.id]
  );
  return {
    score,
    max_score: maxScore,
    percentage,
    passed,
    needs_manual_grading: needsManualGrading,
  };
}

function validateAnswer(
  question: AttemptQuestionRow,
  value: unknown
): string | string[] | null | undefined {
  if (value === null) return null;
  const options = parseJson<Array<{ key: string }>>(question.options, []);
  const allowedKeys = new Set(options.map(option => option.key));
  if (question.type === 'complex_multiple_choice') {
    if (
      !Array.isArray(value) ||
      value.length > options.length ||
      value.some(item => typeof item !== 'string' || !allowedKeys.has(item)) ||
      new Set(value).size !== value.length
    ) {
      return undefined;
    }
    return value;
  }
  if (question.type === 'essay' || question.type === 'short_answer') {
    const maxLength = question.type === 'essay' ? 10000 : 1000;
    if (typeof value !== 'string' || value.length > maxLength) return undefined;
    return value;
  }
  if (typeof value !== 'string' || !allowedKeys.has(value)) return undefined;
  return value;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = getAuthUserFromRequest(req);
  if (!user) return res.status(401).json({ message: 'Sesi tidak valid atau telah berakhir' });
  if (!isParticipantRole(user.role))
    return res.status(403).json({ message: 'Akses peserta diperlukan' });

  const id = parseId(req.query.id);
  if (!id) return res.status(400).json({ message: 'ID pengerjaan tidak valid' });

  if (!['GET', 'PATCH', 'POST'].includes(req.method || '')) {
    res.setHeader('Allow', ['GET', 'PATCH', 'POST']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  }

  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    let attempt = await loadAttempt(connection, id);
    if (!attempt || attempt.user_nik !== user.nik) {
      await connection.rollback();
      return res.status(404).json({ message: 'Pengerjaan tidak ditemukan' });
    }

    if (attempt.status === 'in_progress' && Number(attempt.remaining_seconds) <= 0) {
      await finalizeAttempt(connection, attempt);
      attempt = await loadAttempt(connection, id);
    } else if (req.method === 'POST' && attempt.status === 'in_progress') {
      await finalizeAttempt(connection, attempt);
      attempt = await loadAttempt(connection, id);
    } else if (req.method === 'PATCH') {
      if (attempt.status !== 'in_progress') {
        await connection.rollback();
        return res.status(409).json({ message: 'Pengerjaan sudah dikirim' });
      }

      const body = req.body as Record<string, unknown> | null;
      const questionId = Number(body?.question_id);
      const questionOrder = parseJson<number[]>(attempt.question_order, []);
      if (!Number.isSafeInteger(questionId) || !questionOrder.includes(questionId)) {
        await connection.rollback();
        return res.status(400).json({ message: 'Soal tidak termasuk dalam ujian ini' });
      }
      const [questionRows] = await connection.execute<AttemptQuestionRow[]>(
        `SELECT qb.id, qb.type, qb.options
         FROM exam_questions eq JOIN question_banks qb ON qb.id = eq.question_id
         WHERE eq.exam_id = ? AND qb.id = ? LIMIT 1`,
        [attempt.exam_id, questionId]
      );
      const question = questionRows[0];
      if (!question) {
        await connection.rollback();
        return res.status(409).json({ message: 'Soal sudah tidak tersedia' });
      }
      const hasAnswer = body && Object.prototype.hasOwnProperty.call(body, 'answer');
      const hasFlag = body && Object.prototype.hasOwnProperty.call(body, 'flagged');
      if (!hasAnswer && !hasFlag) {
        await connection.rollback();
        return res.status(400).json({ message: 'Tidak ada perubahan jawaban' });
      }

      if (hasAnswer) {
        const answer = validateAnswer(question, body.answer);
        if (answer === undefined) {
          await connection.rollback();
          return res.status(400).json({ message: 'Format jawaban tidak sesuai dengan tipe soal' });
        }
        const path = `$."${questionId}"`;
        await connection.execute(
          `UPDATE exam_attempts SET answers =
             IF(? = 1,
               JSON_SET(COALESCE(answers, JSON_OBJECT()), ?, CAST(? AS JSON)),
               JSON_REMOVE(COALESCE(answers, JSON_OBJECT()), ?))
           WHERE id = ? AND status = 'in_progress'`,
          [answer === null ? 0 : 1, path, JSON.stringify(answer ?? ''), path, id]
        );
      }
      if (hasFlag) {
        if (typeof body.flagged !== 'boolean') {
          await connection.rollback();
          return res.status(400).json({ message: 'Penanda tinjau tidak valid' });
        }
        await connection.execute(
          `UPDATE exam_attempts SET flagged_questions =
             CASE WHEN ? = 1 THEN
               IF(JSON_CONTAINS(COALESCE(flagged_questions, JSON_ARRAY()), JSON_QUOTE(?)),
                 COALESCE(flagged_questions, JSON_ARRAY()),
                 JSON_ARRAY_APPEND(COALESCE(flagged_questions, JSON_ARRAY()), '$', ?))
             ELSE IF(JSON_CONTAINS(COALESCE(flagged_questions, JSON_ARRAY()), JSON_QUOTE(?)),
               JSON_REMOVE(
                 COALESCE(flagged_questions, JSON_ARRAY()),
                 JSON_UNQUOTE(JSON_SEARCH(COALESCE(flagged_questions, JSON_ARRAY()), 'one', ?))
               ),
               COALESCE(flagged_questions, JSON_ARRAY())
             ) END
           WHERE id = ? AND status = 'in_progress'`,
          [
            body.flagged ? 1 : 0,
            String(questionId),
            String(questionId),
            String(questionId),
            String(questionId),
            id,
          ]
        );
      }
      await connection.execute(
        `UPDATE exam_attempts SET time_remaining_seconds =
           GREATEST(0, ? * 60 - TIMESTAMPDIFF(SECOND, started_at, CURRENT_TIMESTAMP))
         WHERE id = ? AND status = 'in_progress'`,
        [attempt.duration_minutes, id]
      );
      await connection.commit();
      return res.status(200).json({ saved: true });
    }

    if (!attempt) {
      await connection.rollback();
      return res.status(500).json({ message: 'Gagal memuat hasil pengerjaan' });
    }

    await connection.commit();
    if (req.method === 'POST') {
      await logAudit(
        user,
        'SUBMIT_EXAM',
        'exam_attempts',
        id,
        `Mengirim hasil ujian ${attempt.exam_title}`
      );
    }

    const questionOrder = parseJson<number[]>(attempt.question_order, []);
    const optionOrders = parseJson<Record<string, string[]>>(attempt.option_orders, {});
    const answers = parseJson<Record<string, string | string[]>>(attempt.answers, {});
    const flaggedQuestions = parseJson<string[]>(attempt.flagged_questions, []).map(Number);
    let questions: Array<Record<string, unknown>> = [];
    if (questionOrder.length) {
      const [questionRows] = await connection.execute<AttemptQuestionRow[]>(
        `SELECT qb.id, qb.question_text, qb.type, qb.options, qb.correct_answer, qb.explanation,
           qb.media_url, qb.attachment_url, qb.table_data, eq.points
         FROM exam_questions eq JOIN question_banks qb ON qb.id = eq.question_id
         WHERE eq.exam_id = ? AND qb.id IN (${questionOrder.map(() => '?').join(',')})`,
        [attempt.exam_id, ...questionOrder]
      );
      const byId = new Map(questionRows.map(row => [Number(row.id), row]));
      questions = questionOrder.flatMap(questionId => {
        const question = byId.get(questionId);
        if (!question) return [];
        const options = parseJson<Array<{ key: string; text: string }>>(question.options, []);
        const optionOrder = optionOrders[String(questionId)] || options.map(option => option.key);
        const orderedOptions = optionOrder.flatMap(key => {
          const option = options.find(item => item.key === key);
          return option ? [{ key: option.key, text: option.text }] : [];
        });
        const finished = attempt.status !== 'in_progress';
        return [
          {
            id: questionId,
            question_text: question.question_text,
            type: question.type,
            options: orderedOptions,
            points: Number(question.points),
            media_url: question.media_url,
            attachment_url: question.attachment_url,
            table_data: parseJson(question.table_data, null),
            answer: answers[String(questionId)] ?? null,
            flagged: flaggedQuestions.includes(questionId),
            ...(finished && Number(attempt.show_result)
              ? {
                  is_correct: isCorrectAnswer(
                    question.type,
                    answers[String(questionId)],
                    question.correct_answer
                  ),
                }
              : {}),
            ...(finished && Number(attempt.show_explanation)
              ? { explanation: question.explanation || '' }
              : {}),
          },
        ];
      });
    }

    return res.status(200).json({
      attempt_id: attempt.id,
      exam_id: attempt.exam_id,
      exam_title: attempt.exam_title,
      exam_subject: attempt.exam_subject,
      status: attempt.status,
      duration_minutes: Number(attempt.duration_minutes),
      remaining_seconds: Math.max(0, Number(attempt.remaining_seconds)),
      started_at: attempt.started_at,
      submitted_at: attempt.submitted_at,
      questions,
      result:
        attempt.status !== 'in_progress' && Number(attempt.show_result)
          ? {
              score: Number(attempt.score),
              max_score: Number(attempt.max_score),
              percentage: Number(attempt.percentage),
              passed: Boolean(attempt.passed),
              needs_manual_grading: Boolean(attempt.needs_manual_grading),
            }
          : null,
    });
  } catch (error) {
    await connection.rollback();
    console.error('Exam attempt API error:', error);
    return res.status(500).json({ message: 'Gagal memproses pengerjaan ujian' });
  } finally {
    connection.release();
  }
}
