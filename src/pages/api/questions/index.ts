import type { NextApiRequest, NextApiResponse } from 'next';
import { randomUUID } from 'crypto';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, SqlParam } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { validateQuestionInput } from '@/lib/question-validation';

interface QuestionRow extends RowDataPacket {
  id: number;
  code: string;
  subject: string;
  category: string;
  topic: string;
  difficulty: 'mudah' | 'sedang' | 'sulit';
  type: 'multiple_choice' | 'complex_multiple_choice' | 'true_false' | 'essay' | 'short_answer';
  question_text: string;
  options: string | unknown[];
  correct_answer: string | unknown;
  explanation: string | null;
  points: number;
  media_url: string | null;
  attachment_url: string | null;
  table_data: string | unknown[] | null;
  is_published: number;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

function parseJsonSafe<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return val as T;
    }
  }
  return val as T;
}

export function mapQuestionRow(row: QuestionRow) {
  return {
    id: row.id,
    code: row.code,
    subject: row.subject,
    category: row.category,
    topic: row.topic,
    difficulty: row.difficulty,
    type: row.type,
    question_text: row.question_text,
    options: parseJsonSafe(row.options, []),
    correct_answer: parseJsonSafe(row.correct_answer, ''),
    explanation: row.explanation || '',
    points: Number(row.points || 10),
    media_url: row.media_url,
    attachment_url: row.attachment_url,
    table_data: parseJsonSafe(row.table_data, null),
    is_published: Boolean(row.is_published),
    created_by: row.created_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = requireAuth(req, res, ['super_admin', 'admin', 'pengajar']);
  if (!user) return;

  try {
    if (req.method === 'GET') {
      const { search, subject, category, difficulty, type, published } = req.query;
      const conditions: string[] = [];
      const params: SqlParam[] = [];

      if (search && typeof search === 'string' && search.trim()) {
        const term = `%${search.trim()}%`;
        conditions.push('(code LIKE ? OR question_text LIKE ? OR topic LIKE ? OR subject LIKE ?)');
        params.push(term, term, term, term);
      }
      if (subject && typeof subject === 'string' && subject.trim()) {
        conditions.push('subject = ?');
        params.push(subject.trim());
      }
      if (category && typeof category === 'string' && category.trim()) {
        conditions.push('category = ?');
        params.push(category.trim());
      }
      if (difficulty && typeof difficulty === 'string' && difficulty.trim()) {
        conditions.push('difficulty = ?');
        params.push(difficulty.trim());
      }
      if (type && typeof type === 'string' && type.trim()) {
        conditions.push('type = ?');
        params.push(type.trim());
      }
      if (published === 'true') {
        conditions.push('is_published = 1');
      } else if (published === 'false') {
        conditions.push('is_published = 0');
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const rows = await query<QuestionRow[]>(
        `SELECT * FROM question_banks ${whereClause} ORDER BY id DESC`,
        params
      );

      return res.status(200).json(rows.map(mapQuestionRow));
    }

    if (req.method === 'POST') {
      const validation = validateQuestionInput(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: validation.message });
      }
      const question = validation.value;
      const generatedCode =
        question.code || `QB-${randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;

      const result = await execute(
        `INSERT INTO question_banks (
          code, subject, category, topic, difficulty, type, question_text,
          options, correct_answer, explanation, points, media_url, attachment_url, table_data,
          is_published, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          generatedCode,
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
          user.nik,
        ]
      );

      await logAudit(
        user,
        'CREATE_QUESTION',
        'question_banks',
        result.insertId,
        `Menambahkan soal ${generatedCode} (${question.subject})`
      );

      return res.status(201).json({ id: result.insertId, code: generatedCode });
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  } catch (error) {
    console.error('Questions API error:', error);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
}
