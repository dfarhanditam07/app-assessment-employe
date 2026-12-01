import type { QuestionDifficulty, QuestionOption, QuestionType } from '@/models/CBT';

export interface ValidatedQuestionInput {
  code: string;
  subject: string;
  category: string;
  topic: string;
  difficulty: QuestionDifficulty;
  type: QuestionType;
  question_text: string;
  options: QuestionOption[];
  correct_answer: string | string[];
  explanation: string;
  points: number;
  media_url: string | null;
  attachment_url: string | null;
  table_data: string[][] | null;
  is_published: boolean;
}

type ValidationResult =
  | { success: true; value: ValidatedQuestionInput }
  | { success: false; message: string };

const QUESTION_TYPES: QuestionType[] = [
  'multiple_choice',
  'complex_multiple_choice',
  'true_false',
  'essay',
  'short_answer',
];

const DIFFICULTIES: QuestionDifficulty[] = ['mudah', 'sedang', 'sulit'];

function trimmedString(value: unknown, fallback = ''): string | null {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string') return null;
  return value.trim();
}

function safeLocalUrl(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === '') return null;
  if (
    typeof value !== 'string' ||
    value.length > 500 ||
    /[\u0000-\u001f]/.test(value) ||
    !value.startsWith('/uploads/') ||
    value.split('/').some(segment => segment === '.' || segment === '..')
  ) {
    return undefined;
  }
  return value;
}

export function validateQuestionInput(input: unknown): ValidationResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { success: false, message: 'Data soal tidak valid' };
  }

  const body = input as Record<string, unknown>;
  const subject = trimmedString(body.subject);
  const categoryValue = trimmedString(body.category, 'Umum');
  const category = categoryValue === '' ? 'Umum' : categoryValue;
  const topic = trimmedString(body.topic);
  const questionText = trimmedString(body.question_text);
  const explanation = trimmedString(body.explanation);
  const code = trimmedString(body.code);

  if (!subject || subject.length > 100) {
    return { success: false, message: 'Mata pelajaran wajib diisi (maksimal 100 karakter)' };
  }
  if (!category || category.length > 100 || topic === null || topic.length > 120) {
    return { success: false, message: 'Kategori atau topik tidak valid' };
  }
  if (!questionText || questionText.length > 10000) {
    return { success: false, message: 'Teks soal wajib diisi (maksimal 10.000 karakter)' };
  }
  if (explanation === null || explanation.length > 5000) {
    return { success: false, message: 'Pembahasan maksimal 5.000 karakter' };
  }
  if (code === null || code.length > 40) {
    return { success: false, message: 'Kode soal maksimal 40 karakter' };
  }
  if (!QUESTION_TYPES.includes(body.type as QuestionType)) {
    return { success: false, message: 'Tipe soal tidak valid' };
  }
  if (!DIFFICULTIES.includes(body.difficulty as QuestionDifficulty)) {
    return { success: false, message: 'Tingkat kesulitan tidak valid' };
  }

  const points = Number(body.points);
  if (!Number.isInteger(points) || points < 1 || points > 1000) {
    return { success: false, message: 'Poin harus berupa bilangan bulat 1–1000' };
  }

  const type = body.type as QuestionType;
  let options: QuestionOption[] = [];
  let correctAnswer: string | string[] = '';
  if (type === 'multiple_choice' || type === 'complex_multiple_choice') {
    if (!Array.isArray(body.options) || body.options.length < 2 || body.options.length > 6) {
      return { success: false, message: 'Pilihan ganda harus memiliki 2–6 opsi' };
    }

    options = [];
    for (const rawOption of body.options) {
      if (!rawOption || typeof rawOption !== 'object' || Array.isArray(rawOption)) {
        return { success: false, message: 'Format opsi jawaban tidak valid' };
      }
      const option = rawOption as Record<string, unknown>;
      const key = trimmedString(option.key);
      const text = trimmedString(option.text);
      if (!key || !/^[A-F]$/.test(key) || !text || text.length > 2000) {
        return { success: false, message: 'Setiap opsi harus memiliki label A–F dan teks' };
      }
      if (options.some(existing => existing.key === key)) {
        return { success: false, message: 'Label opsi tidak boleh duplikat' };
      }
      options.push({ key, text, isCorrect: false });
    }

    const rawAnswers = Array.isArray(body.correct_answer)
      ? body.correct_answer
      : typeof body.correct_answer === 'string'
        ? [body.correct_answer]
        : [];
    const answers = rawAnswers.map(answer =>
      typeof answer === 'string' ? answer.trim().toUpperCase() : ''
    );
    if (
      answers.length === 0 ||
      answers.some(answer => !options.some(option => option.key === answer)) ||
      new Set(answers).size !== answers.length ||
      (type === 'multiple_choice' && answers.length !== 1)
    ) {
      return {
        success: false,
        message:
          type === 'multiple_choice'
            ? 'Pilih tepat satu jawaban benar'
            : 'Pilih satu atau lebih jawaban benar yang tersedia',
      };
    }
    options = options.map(option => ({ ...option, isCorrect: answers.includes(option.key) }));
    correctAnswer = type === 'complex_multiple_choice' ? answers : answers[0];
  } else if (type === 'true_false') {
    if (body.correct_answer !== 'BENAR' && body.correct_answer !== 'SALAH') {
      return { success: false, message: 'Pilih jawaban Benar atau Salah' };
    }
    correctAnswer = body.correct_answer;
    options = [
      { key: 'BENAR', text: 'Benar', isCorrect: correctAnswer === 'BENAR' },
      { key: 'SALAH', text: 'Salah', isCorrect: correctAnswer === 'SALAH' },
    ];
  } else if (type === 'short_answer') {
    const answer = trimmedString(body.correct_answer);
    if (!answer || answer.length > 1000) {
      return {
        success: false,
        message: 'Kunci jawaban isian wajib diisi (maksimal 1.000 karakter)',
      };
    }
    correctAnswer = answer;
  }

  const mediaUrl = safeLocalUrl(body.media_url);
  const attachmentUrl = safeLocalUrl(body.attachment_url);
  if (mediaUrl === undefined || attachmentUrl === undefined) {
    return { success: false, message: 'URL media atau lampiran tidak valid' };
  }

  let tableData: string[][] | null = null;
  if (body.table_data !== undefined && body.table_data !== null) {
    if (
      !Array.isArray(body.table_data) ||
      body.table_data.length > 50 ||
      body.table_data.some(
        row =>
          !Array.isArray(row) ||
          row.length > 20 ||
          row.some(cell => typeof cell !== 'string' || cell.length > 1000)
      )
    ) {
      return { success: false, message: 'Data tabel tidak valid (maksimal 50 × 20 sel)' };
    }
    tableData = body.table_data as string[][];
  }

  if (body.is_published !== undefined && typeof body.is_published !== 'boolean') {
    return { success: false, message: 'Status publikasi tidak valid' };
  }

  return {
    success: true,
    value: {
      code,
      subject,
      category,
      topic,
      difficulty: body.difficulty as QuestionDifficulty,
      type,
      question_text: questionText,
      options,
      correct_answer: correctAnswer,
      explanation,
      points,
      media_url: mediaUrl,
      attachment_url: attachmentUrl,
      table_data: tableData,
      is_published: body.is_published !== false,
    },
  };
}
