import type { NextApiRequest, NextApiResponse } from 'next';
import formidable from 'formidable';
import fs from 'fs';
import path from 'path';
import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import { execute } from '@/lib/mysql';
import { requireAuth } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { validateQuestionInput } from '@/lib/question-validation';

export const config = {
  api: {
    bodyParser: false,
  },
};

interface FailedRow {
  row: number;
  reason: string;
  preview: string;
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const cell = value as {
      text?: unknown;
      result?: unknown;
      richText?: { text?: unknown }[];
    };
    if (Array.isArray(cell.richText)) {
      return cell.richText.map(part => String(part.text || '')).join('');
    }
    if (typeof cell.text === 'string') return cell.text;
    if (cell.result !== undefined) return cellToString(cell.result);
  }
  return '';
}

function worksheetToRows(worksheet: ExcelJS.Worksheet) {
  const headers = new Map<number, string>();
  worksheet.getRow(1).eachCell({ includeEmpty: true }, (cell, column) => {
    const key = cellToString(cell.value).trim().toLowerCase();
    if (key) headers.set(column, key);
  });

  const rows: Record<string, unknown>[] = [];
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
    const row = worksheet.getRow(rowNumber);
    const values: Record<string, unknown> = {};
    for (const [column, key] of headers) {
      values[key] = cellToString(row.getCell(column).value);
    }
    if (Object.values(values).some(value => String(value).trim() !== '')) {
      rows.push(values);
    }
  }
  return rows;
}

async function insertValidatedQuestion(
  userNik: string,
  candidate: Record<string, unknown>,
  row: number,
  failedRows: FailedRow[]
) {
  const validation = validateQuestionInput(candidate);
  if (!validation.success) {
    const preview =
      typeof candidate.question_text === 'string'
        ? candidate.question_text.slice(0, 60)
        : '(kosong)';
    failedRows.push({ row, reason: validation.message, preview });
    return false;
  }

  const question = validation.value;
  await execute(
    `INSERT INTO question_banks (
      code, subject, category, topic, difficulty, type, question_text,
      options, correct_answer, explanation, points, media_url, attachment_url, table_data,
      is_published, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      question.code || `IMP-${Date.now()}-${row}`,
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
      userNik,
    ]
  );
  return true;
}

function parseDocxTextToQuestions(text: string) {
  // Format supported in Word: blocks separated by blank lines or starting with "Q:" / "Soal:"
  const blocks = text
    .split(/\n\s*\n+/)
    .map(b => b.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    const lines = block
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);
    const questionLine = lines[0]?.replace(/^(\d+[\.\)]\s*|Soal:\s*|Q:\s*)/i, '') || '';
    const opts: { key: string; text: string; isCorrect: boolean }[] = [];
    let answer = '';
    let explanation = '';
    let subject = 'Umum';

    for (const line of lines.slice(1)) {
      const optMatch = line.match(/^([A-D])[\.\)]\s*(.+)$/i);
      if (optMatch) {
        opts.push({ key: optMatch[1].toUpperCase(), text: optMatch[2].trim(), isCorrect: false });
      } else if (/^(Jawaban|Kunci|Answer)\s*:/i.test(line)) {
        answer = line.split(':').slice(1).join(':').trim().toUpperCase();
      } else if (/^(Pembahasan|Explanation)\s*:/i.test(line)) {
        explanation = line.split(':').slice(1).join(':').trim();
      } else if (/^(Mapel|Subject)\s*:/i.test(line)) {
        subject = line.split(':').slice(1).join(':').trim() || 'Umum';
      }
    }

    opts.forEach(o => {
      o.isCorrect = answer
        .split(',')
        .map(s => s.trim())
        .includes(o.key);
    });

    return {
      rowNum: index + 1,
      code: `DOC-${Date.now()}-${index + 1}`,
      subject,
      category: 'Import Word',
      topic: '',
      difficulty: 'sedang',
      type:
        opts.length > 0
          ? answer.includes(',')
            ? 'complex_multiple_choice'
            : 'multiple_choice'
          : 'essay',
      question_text: questionLine,
      options: opts,
      correct_answer: answer.includes(',') ? answer.split(',').map(s => s.trim()) : answer,
      explanation,
      points: 10,
    };
  });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const user = requireAuth(req, res, ['super_admin', 'admin', 'pengajar']);
  if (!user) return;

  const form = formidable({ maxFileSize: 10 * 1024 * 1024, maxFiles: 1 });
  let temporaryFilePath: string | undefined;

  try {
    const [, files] = await form.parse(req);
    const uploaded = Array.isArray(files.file) ? files.file[0] : files.file;
    if (!uploaded) {
      return res.status(400).json({ message: 'File import tidak ditemukan' });
    }
    temporaryFilePath = uploaded.filepath;

    const ext = path.extname(uploaded.originalFilename || uploaded.filepath).toLowerCase();
    const failedRows: FailedRow[] = [];
    let importedCount = 0;

    if (ext === '.xlsx' || ext === '.csv') {
      const workbook = new ExcelJS.Workbook();
      if (ext === '.csv') {
        await workbook.csv.readFile(uploaded.filepath);
      } else {
        await workbook.xlsx.readFile(uploaded.filepath);
      }
      const worksheet = workbook.worksheets[0];
      if (!worksheet) {
        return res.status(400).json({ message: 'File spreadsheet tidak memiliki sheet soal' });
      }
      const rows = worksheetToRows(worksheet);

      for (let i = 0; i < rows.length; i++) {
        const raw = rows[i];
        const rowNum = i + 2; // Excel row number (header = 1)
        const questionText = String(raw.pertanyaan || raw.question_text || '').trim();
        const subject = String(raw.mata_pelajaran || raw.subject || '').trim();
        const type = String(raw.tipe || raw.type || 'multiple_choice')
          .trim()
          .toLowerCase();
        const difficulty = String(raw.kesulitan || raw.difficulty || 'sedang')
          .trim()
          .toLowerCase();
        const rawAns = String(raw.jawaban_benar || raw.correct_answer || '').trim();
        const ansList = rawAns
          .split(',')
          .map(s => s.trim().toUpperCase())
          .filter(Boolean);

        const options: { key: string; text: string; isCorrect: boolean }[] = [];
        if (type === 'multiple_choice' || type === 'complex_multiple_choice') {
          const keys = ['A', 'B', 'C', 'D', 'E', 'F'];
          keys.forEach(k => {
            const val = String(raw[`opsi_${k.toLowerCase()}`] || '').trim();
            if (val) {
              options.push({ key: k, text: val, isCorrect: ansList.includes(k) });
            }
          });
        }

        const correctAnswerValue =
          type === 'complex_multiple_choice'
            ? ansList
            : type === 'true_false'
              ? rawAns.toUpperCase()
              : type === 'essay'
                ? ''
                : type === 'multiple_choice'
                  ? ansList[0] || ''
                  : rawAns;

        const code =
          String(raw.kode || raw.code || '').trim() ||
          `IMP-${Date.now().toString().slice(-4)}-${rowNum}`;

        const inserted = await insertValidatedQuestion(
          user.nik,
          {
            code,
            subject,
            category: String(raw.kategori || raw.category || 'Umum').trim(),
            topic: String(raw.topik || raw.topic || '').trim(),
            difficulty,
            type,
            question_text: questionText,
            options,
            correct_answer: correctAnswerValue,
            explanation: String(raw.pembahasan || raw.explanation || '').trim(),
            points: raw.poin ?? raw.points ?? 10,
            is_published: true,
          },
          rowNum,
          failedRows
        );
        if (inserted) importedCount++;
      }
    } else if (ext === '.docx') {
      const result = await mammoth.extractRawText({ path: uploaded.filepath });
      const parsed = parseDocxTextToQuestions(result.value);

      for (const item of parsed) {
        const inserted = await insertValidatedQuestion(
          user.nik,
          { ...item, is_published: true },
          item.rowNum,
          failedRows
        );
        if (inserted) importedCount++;
      }
    } else {
      return res.status(400).json({
        message: 'Format file tidak didukung. Gunakan .xlsx, .csv, atau .docx',
      });
    }

    await logAudit(
      user,
      'IMPORT_QUESTIONS',
      'question_banks',
      null,
      `Import soal: ${importedCount} berhasil, ${failedRows.length} gagal`
    );

    return res.status(200).json({
      importedCount,
      failedCount: failedRows.length,
      failedRows,
    });
  } catch (error) {
    console.error('Import questions error:', error);
    return res.status(500).json({ message: 'Gagal memproses file import' });
  } finally {
    if (temporaryFilePath) {
      try {
        await fs.promises.unlink(temporaryFilePath);
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
          console.warn('Temporary import cleanup failed:', error);
        }
      }
    }
  }
}
