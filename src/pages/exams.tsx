import { FormEvent, useCallback, useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import {
  AlertCircle,
  Archive,
  CalendarClock,
  CirclePlus,
  Clock3,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import type { Exam, QuestionBankItem } from '@/models/CBT';

type ExamForm = {
  title: string;
  description: string;
  subject: string;
  access_token: string;
  duration_minutes: number;
  passing_score: number;
  start_time: string;
  end_time: string;
  question_ids: number[];
  shuffle_questions: boolean;
  shuffle_options: boolean;
  max_attempts: number;
  show_result: boolean;
  show_explanation: boolean;
  allow_certificate: boolean;
  instructions: string;
  status: 'draft' | 'published' | 'archived';
};

const EMPTY_FORM: ExamForm = {
  title: '',
  description: '',
  subject: '',
  access_token: '',
  duration_minutes: 60,
  passing_score: 70,
  start_time: '',
  end_time: '',
  question_ids: [],
  shuffle_questions: true,
  shuffle_options: true,
  max_attempts: 1,
  show_result: true,
  show_explanation: false,
  allow_certificate: false,
  instructions: '',
  status: 'draft',
};

function dateTimeField(value: string | Date | null | undefined): string {
  if (!value) return '';
  const text = value instanceof Date ? value.toISOString() : value;
  return text.replace(' ', 'T').slice(0, 16);
}

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return 'Tanpa jadwal';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Jadwal tidak valid' : date.toLocaleString('id-ID');
}

export default function ExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [form, setForm] = useState<ExamForm>(EMPTY_FORM);
  const [editing, setEditing] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [examResponse, questionResponse] = await Promise.all([
        fetch('/api/exams'),
        fetch('/api/questions?published=true'),
      ]);
      const [examBody, questionBody] = await Promise.all([
        examResponse.json(),
        questionResponse.json(),
      ]);
      if (!examResponse.ok) throw new Error(examBody.message || 'Gagal memuat ujian');
      if (!questionResponse.ok) throw new Error(questionBody.message || 'Gagal memuat soal');
      setExams(examBody);
      setQuestions(questionBody);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat data ujian');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateForm = <K extends keyof ExamForm>(key: K, value: ExamForm[K]) => {
    setForm(current => ({ ...current, [key]: value }));
  };

  const resetForm = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError('');
  };

  const editExam = async (examId: number) => {
    setError('');
    try {
      const response = await fetch(`/api/exams/${examId}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Gagal memuat ujian');
      setEditing(examId);
      setForm({
        ...EMPTY_FORM,
        ...body,
        access_token: body.access_token || '',
        start_time: dateTimeField(body.start_time),
        end_time: dateTimeField(body.end_time),
        question_ids: (body.question_ids || []).map(Number),
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat ujian');
    }
  };

  const saveExam = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(editing ? `/api/exams/${editing}` : '/api/exams', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Gagal menyimpan ujian');
      setNotice(editing ? 'Perubahan ujian tersimpan.' : 'Ujian berhasil dibuat.');
      resetForm();
      await loadData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal menyimpan ujian');
    } finally {
      setSaving(false);
    }
  };

  const archiveExam = async (exam: Exam) => {
    if (
      !window.confirm(`Arsipkan ujian "${exam.title}"? Peserta tidak dapat memulai percobaan baru.`)
    ) {
      return;
    }
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/exams/${exam.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'archived' }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Gagal mengarsipkan ujian');
      setNotice('Ujian berhasil diarsipkan.');
      await loadData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal mengarsipkan ujian');
    }
  };

  return (
    <Layout title="Manajemen Ujian">
      <div className="mx-auto max-w-7xl space-y-7">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-blue-600">CBT</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Manajemen Ujian
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              Susun soal dari bank, tentukan jadwal dan aturan pengerjaan, lalu publikasikan untuk
              peserta.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw size={16} /> Muat ulang
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" /> {error}
          </div>
        )}
        {notice && (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            {notice}
          </p>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {editing ? 'Edit ujian' : 'Buat ujian baru'}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Ujian yang sudah memiliki percobaan peserta tidak dapat diubah.
              </p>
            </div>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Batal edit
              </button>
            )}
          </div>

          <form onSubmit={saveExam} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                Judul ujian
                <input
                  required
                  maxLength={200}
                  value={form.title}
                  onChange={event => updateForm('title', event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                Mata pelajaran
                <input
                  required
                  maxLength={100}
                  value={form.subject}
                  onChange={event => updateForm('subject', event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 md:col-span-2">
                Deskripsi
                <textarea
                  rows={2}
                  maxLength={5000}
                  value={form.description}
                  onChange={event => updateForm('description', event.target.value)}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                Durasi (menit)
                <input
                  required
                  type="number"
                  min={1}
                  max={600}
                  value={form.duration_minutes}
                  onChange={event => updateForm('duration_minutes', Number(event.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                Nilai lulus (%)
                <input
                  required
                  type="number"
                  min={0}
                  max={100}
                  value={form.passing_score}
                  onChange={event => updateForm('passing_score', Number(event.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                Maks. percobaan
                <input
                  required
                  type="number"
                  min={1}
                  max={20}
                  value={form.max_attempts}
                  onChange={event => updateForm('max_attempts', Number(event.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                Status
                <select
                  value={form.status}
                  onChange={event => updateForm('status', event.target.value as ExamForm['status'])}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Terbit</option>
                  <option value="archived">Arsip</option>
                </select>
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                Mulai
                <input
                  type="datetime-local"
                  value={form.start_time}
                  onChange={event => updateForm('start_time', event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                Berakhir
                <input
                  type="datetime-local"
                  value={form.end_time}
                  onChange={event => updateForm('end_time', event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                Token akses (opsional)
                <input
                  maxLength={32}
                  value={form.access_token}
                  onChange={event => updateForm('access_token', event.target.value.toUpperCase())}
                  placeholder="Contoh: CBT2026"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 uppercase outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
              Instruksi peserta
              <textarea
                rows={3}
                maxLength={5000}
                value={form.instructions}
                onChange={event => updateForm('instructions', event.target.value)}
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>

            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Pilih soal ({form.question_ids.length})
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Hanya soal yang telah dipublikasikan
                </span>
              </div>
              <div className="max-h-64 space-y-2 overflow-auto rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                {questions.length === 0 ? (
                  <p className="p-3 text-sm text-slate-500">Belum ada soal terbit di Bank Soal.</p>
                ) : (
                  questions.map(question => {
                    const checked = form.question_ids.includes(question.id);
                    return (
                      <label
                        key={question.id}
                        className="flex cursor-pointer items-start gap-3 rounded-lg p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={event =>
                            updateForm(
                              'question_ids',
                              event.target.checked
                                ? [...form.question_ids, question.id]
                                : form.question_ids.filter(id => id !== question.id)
                            )
                          }
                          className="mt-1 size-4 accent-blue-600"
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-blue-700 dark:text-blue-300">
                            {question.code} · {question.subject} · {question.points} poin
                          </span>
                          <span className="mt-1 line-clamp-2 block text-sm text-slate-700 dark:text-slate-200">
                            {question.question_text}
                          </span>
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ['shuffle_questions', 'Acak urutan soal'],
                  ['shuffle_options', 'Acak pilihan jawaban'],
                  ['show_result', 'Tampilkan hasil ke peserta'],
                  ['show_explanation', 'Tampilkan pembahasan setelah ujian'],
                  ['allow_certificate', 'Izinkan sertifikat kelulusan'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                >
                  <input
                    type="checkbox"
                    checked={form[key]}
                    onChange={event => updateForm(key, event.target.checked)}
                    className="size-4 accent-blue-600"
                  />
                  {label}
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
              <button
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
              >
                <CirclePlus size={17} />{' '}
                {saving ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Buat ujian'}
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ujian terbit memerlukan minimal satu soal terbit.
              </p>
            </div>
          </form>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Daftar ujian</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400">{exams.length} ujian</span>
          </div>
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              Memuat daftar ujian...
            </div>
          ) : exams.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
              Belum ada ujian. Buat ujian pertama dari formulir di atas.
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {exams.map(exam => (
                <article
                  key={exam.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-white">{exam.title}</h3>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {exam.subject} · {exam.question_count} soal
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${exam.status === 'published' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : exam.status === 'draft' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
                    >
                      {exam.status === 'published'
                        ? 'Terbit'
                        : exam.status === 'draft'
                          ? 'Draft'
                          : 'Arsip'}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 size={14} /> {exam.duration_minutes} menit · lulus{' '}
                      {exam.passing_score}%
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock size={14} /> {formatDate(exam.start_time)}
                    </span>
                    <span>{exam.attempts_total || 0} percobaan peserta</span>
                    {exam.access_token && (
                      <span className="col-span-2">
                        Token:{' '}
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {exam.access_token}
                        </code>
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={Boolean(exam.attempts_total)}
                      onClick={() => void editExam(exam.id)}
                      title={
                        exam.attempts_total
                          ? 'Ujian dikunci setelah peserta mulai mengerjakan'
                          : 'Edit ujian'
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Pencil size={14} /> Edit
                    </button>
                    {exam.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => void archiveExam(exam)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950"
                      >
                        <Archive size={14} /> Arsipkan
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
