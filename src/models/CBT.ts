export type QuestionType =
  | 'multiple_choice'
  | 'complex_multiple_choice'
  | 'true_false'
  | 'essay'
  | 'short_answer';

export type QuestionDifficulty = 'mudah' | 'sedang' | 'sulit';

export interface QuestionOption {
  key: string;
  text: string;
  isCorrect?: boolean;
}

export interface QuestionBankItem {
  id: number;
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
  media_url?: string | null;
  attachment_url?: string | null;
  table_data?: string[][] | null;
  is_published: boolean;
  created_by: string;
  created_at: string;
  updated_at?: string;
}

export interface ExamTemplate {
  id: number;
  name: string;
  description: string;
  subject: string;
  duration_minutes: number;
  passing_score: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  max_attempts: number;
  show_result: boolean;
  show_explanation: boolean;
  question_count: number;
  created_by: string;
  created_at: string;
}

export interface Exam {
  id: number;
  title: string;
  description: string;
  subject: string;
  access_token?: string | null;
  duration_minutes: number;
  passing_score: number;
  start_time?: string | null;
  end_time?: string | null;
  question_count: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  max_attempts: number;
  show_result: boolean;
  show_explanation: boolean;
  allow_certificate: boolean;
  instructions: string;
  status: 'draft' | 'published' | 'archived';
  created_by: string;
  created_at: string;
  my_attempts_count?: number;
  in_progress_attempt_id?: number | null;
  attempts_total?: number;
}

export interface ExamAttempt {
  id: number;
  exam_id: number;
  exam_title?: string;
  exam_subject?: string;
  passing_score?: number;
  show_result?: boolean;
  show_explanation?: boolean;
  allow_certificate?: boolean;
  user_nik: string;
  user_nama: string;
  unit_kerja: string;
  attempt_number: number;
  question_order: number[];
  option_orders?: Record<number, string[]>;
  answers: Record<string, string | string[]>;
  flagged_questions: number[];
  score: number;
  max_score: number;
  percentage: number;
  passed: boolean;
  needs_manual_grading: boolean;
  manual_scores?: Record<string, number> | null;
  status: 'in_progress' | 'submitted' | 'graded';
  started_at: string;
  submitted_at?: string | null;
  time_remaining_seconds: number;
}

export interface AuditLogItem {
  id: number;
  actor_nik: string;
  actor_nama: string;
  actor_role: string;
  action: string;
  module: string;
  target_id: string | null;
  details: string | null;
  created_at: string;
}
