export type LeadershipStyle = 'Telling' | 'Selling' | 'Participating' | 'Delegating';

export interface AssessmentAnswerItem {
  questionId: number;
  answer: 'A' | 'B' | 'C' | 'D';
}

export interface Assessment {
  id?: number;
  nik: string;
  nama: string;
  unit_kerja: string;
  jawaban: (string | AssessmentAnswerItem)[];
  result: {
    telling: number;
    selling: number;
    participating: number;
    delegating: number;
    dominantStyle?: string;
  };
  leadership_style: LeadershipStyle;
  notes?: string | null;
  created_at: Date | string;
}

export interface AssessmentResult {
  total: number;
  telling: number;
  selling: number;
  participating: number;
  delegating: number;
  dominant_style: string;
}

export interface UserRecord {
  id: number;
  nik: string;
  nama: string;
  role: 'admin' | 'user';
  unit_kerja: string;
  jabatan: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_nik: string | null;
  target_role: 'all' | 'admin' | 'user';
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  is_read: boolean;
  created_at: string;
}
