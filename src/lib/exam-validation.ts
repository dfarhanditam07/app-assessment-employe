export interface ExamInput {
  title: string;
  description: string;
  subject: string;
  access_token: string | null;
  duration_minutes: number;
  passing_score: number;
  start_time: string | null;
  end_time: string | null;
  question_ids: number[];
  shuffle_questions: boolean;
  shuffle_options: boolean;
  max_attempts: number;
  show_result: boolean;
  show_explanation: boolean;
  allow_certificate: boolean;
  instructions: string;
  status: 'draft' | 'published' | 'archived';
}

type ValidationResult = { success: true; value: ExamInput } | { success: false; message: string };

export function formatDateTimeForClient(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value.replace(' ', 'T').slice(0, 19);
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
}

function parseDateTime(value: unknown): string | null | undefined {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return undefined;
  const [, year, month, day, hour, minute] = match;
  const date = new Date(Date.UTC(+year, +month - 1, +day, +hour, +minute));
  if (
    date.getUTCFullYear() !== +year ||
    date.getUTCMonth() !== +month - 1 ||
    date.getUTCDate() !== +day ||
    +hour > 23 ||
    +minute > 59
  ) {
    return undefined;
  }
  return `${year}-${month}-${day} ${hour}:${minute}:00`;
}

function booleanValue(value: unknown, fallback: boolean): boolean | undefined {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') return undefined;
  return value;
}

export function validateExamInput(input: unknown): ValidationResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { success: false, message: 'Data ujian tidak valid' };
  }
  const body = input as Record<string, unknown>;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const instructions = typeof body.instructions === 'string' ? body.instructions.trim() : '';
  const status = body.status ?? 'draft';
  const duration = Number(body.duration_minutes);
  const passingScore = Number(body.passing_score);
  const maxAttempts = Number(body.max_attempts);
  const questionIds = body.question_ids;
  const accessTokenInput = body.access_token;
  const startTime = parseDateTime(body.start_time);
  const endTime = parseDateTime(body.end_time);
  const shuffleQuestions = booleanValue(body.shuffle_questions, true);
  const shuffleOptions = booleanValue(body.shuffle_options, true);
  const showResult = booleanValue(body.show_result, true);
  const showExplanation = booleanValue(body.show_explanation, false);
  const allowCertificate = booleanValue(body.allow_certificate, false);

  if (!title || title.length > 200) {
    return { success: false, message: 'Judul wajib diisi (maksimal 200 karakter)' };
  }
  if (!subject || subject.length > 100) {
    return { success: false, message: 'Mata pelajaran wajib diisi (maksimal 100 karakter)' };
  }
  if (
    description.length > 5000 ||
    instructions.length > 5000 ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 600 ||
    !Number.isFinite(passingScore) ||
    passingScore < 0 ||
    passingScore > 100 ||
    !Number.isInteger(maxAttempts) ||
    maxAttempts < 1 ||
    maxAttempts > 20
  ) {
    return {
      success: false,
      message: 'Periksa durasi, nilai kelulusan, jumlah percobaan, dan teks ujian',
    };
  }
  if (
    !['draft', 'published', 'archived'].includes(String(status)) ||
    !Array.isArray(questionIds) ||
    questionIds.length > 500 ||
    questionIds.some(id => !Number.isSafeInteger(Number(id)) || Number(id) < 1) ||
    new Set(questionIds.map(Number)).size !== questionIds.length
  ) {
    return { success: false, message: 'Status atau daftar soal tidak valid' };
  }
  if (status === 'published' && questionIds.length === 0) {
    return { success: false, message: 'Ujian terbit harus memiliki minimal satu soal' };
  }
  if (
    startTime === undefined ||
    endTime === undefined ||
    (startTime && endTime && startTime >= endTime)
  ) {
    return { success: false, message: 'Jadwal ujian tidak valid' };
  }
  if (
    [shuffleQuestions, shuffleOptions, showResult, showExplanation, allowCertificate].some(
      value => value === undefined
    )
  ) {
    return { success: false, message: 'Pengaturan ujian tidak valid' };
  }

  let accessToken: string | null = null;
  if (accessTokenInput !== undefined && accessTokenInput !== null && accessTokenInput !== '') {
    if (typeof accessTokenInput !== 'string' || !/^[a-zA-Z0-9-]{4,32}$/.test(accessTokenInput)) {
      return {
        success: false,
        message: 'Token akses harus 4-32 karakter alfanumerik atau tanda hubung',
      };
    }
    accessToken = accessTokenInput.toUpperCase();
  }

  return {
    success: true,
    value: {
      title,
      description,
      subject,
      access_token: accessToken,
      duration_minutes: duration,
      passing_score: passingScore,
      start_time: startTime,
      end_time: endTime,
      question_ids: questionIds.map(Number),
      shuffle_questions: shuffleQuestions!,
      shuffle_options: shuffleOptions!,
      max_attempts: maxAttempts,
      show_result: showResult!,
      show_explanation: showExplanation!,
      allow_certificate: allowCertificate!,
      instructions,
      status: status as ExamInput['status'],
    },
  };
}
