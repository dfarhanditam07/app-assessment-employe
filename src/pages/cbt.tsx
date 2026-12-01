import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '@/components/Layout';
import { AlertCircle, ArrowRight, BookOpenCheck, Clock3, KeyRound, ListChecks } from 'lucide-react';

interface ParticipantExam {
  id: number;
  title: string;
  description: string | null;
  subject: string;
  duration_minutes: number;
  passing_score: number;
  start_time: string | null;
  end_time: string | null;
  question_count: number;
  max_attempts: number;
  attempts_used: number;
  in_progress_attempt_id: number | null;
  instructions: string | null;
}

function scheduleState(exam: ParticipantExam) {
  const now = Date.now();
  const start = exam.start_time ? new Date(exam.start_time).getTime() : null;
  const end = exam.end_time ? new Date(exam.end_time).getTime() : null;
  if (start && start > now) return { label: 'Belum dimulai', canStart: false };
  if (end && end <= now && !exam.in_progress_attempt_id) {
    return { label: 'Jadwal berakhir', canStart: false };
  }
  if (exam.in_progress_attempt_id) return { label: 'Sedang dikerjakan', canStart: true };
  if (exam.attempts_used >= exam.max_attempts) return { label: 'Percobaan habis', canStart: false };
  return { label: 'Tersedia', canStart: true };
}

function formatSchedule(value: string | null) {
  if (!value) return 'Tanpa batas jadwal';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Jadwal tidak valid' : date.toLocaleString('id-ID');
}

export default function CbtPage() {
  const router = useRouter();
  const [exams, setExams] = useState<ParticipantExam[]>([]);
  const [selected, setSelected] = useState<ParticipantExam | null>(null);
  const [accessToken, setAccessToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const loadExams = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/exams');
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Gagal memuat ujian');
      setExams(body);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat ujian');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadExams();
  }, [loadExams]);

  const startExam = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    setStarting(true);
    setError('');
    try {
      const response = await fetch(`/api/exams/${selected.id}/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ access_token: accessToken.trim() }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Tidak dapat memulai ujian');
      await router.push(`/cbt/${selected.id}?attemptId=${body.attempt_id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Tidak dapat memulai ujian');
    } finally {
      setStarting(false);
    }
  };

  const openInstructions = (exam: ParticipantExam) => {
    setSelected(exam);
    setAccessToken('');
    setError('');
  };

  return (
    <Layout title="Daftar Ujian CBT">
      <div className="mx-auto max-w-6xl space-y-7">
        <header className="rounded-3xl bg-gradient-to-br from-blue-700 via-indigo-700 to-violet-800 p-7 text-white shadow-xl shadow-blue-950/10 sm:p-10">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-blue-200">Peserta</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Ujian CBT Anda</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100">
            Baca instruksi sebelum memulai. Jawaban tersimpan otomatis dan waktu pengerjaan dihitung
            oleh server.
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            Memuat ujian yang tersedia...
          </div>
        ) : exams.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <BookOpenCheck className="mx-auto text-slate-400" size={32} />
            <p className="mt-3 font-semibold text-slate-800 dark:text-white">
              Belum ada ujian yang tersedia
            </p>
            <p className="mt-1 text-sm text-slate-500">Ujian terbit akan muncul di halaman ini.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {exams.map(exam => {
              const availability = scheduleState(exam);
              const isActive = Boolean(exam.in_progress_attempt_id);
              return (
                <article
                  key={exam.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                        {exam.subject}
                      </p>
                      <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
                        {exam.title}
                      </h2>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${isActive ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' : availability.canStart ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
                    >
                      {availability.label}
                    </span>
                  </div>
                  {exam.description && (
                    <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
                      {exam.description}
                    </p>
                  )}
                  <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 size={14} /> {exam.duration_minutes} menit
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ListChecks size={14} /> {exam.question_count} soal
                    </span>
                    <span>Nilai lulus: {exam.passing_score}%</span>
                    <span>
                      Percobaan: {exam.attempts_used}/{exam.max_attempts}
                    </span>
                    <span className="col-span-2">Mulai: {formatSchedule(exam.start_time)}</span>
                  </div>
                  <button
                    type="button"
                    disabled={!availability.canStart}
                    onClick={() => openInstructions(exam)}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
                  >
                    {isActive ? 'Lanjutkan ujian' : 'Lihat instruksi'} <ArrowRight size={16} />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={startExam}
            className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900 sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
                  Instruksi ujian
                </p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup"
                className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>
            <div className="mt-5 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {selected.instructions ||
                'Pastikan koneksi internet stabil. Jawaban akan tersimpan otomatis. Setelah dikirim, jawaban tidak dapat diubah.'}
            </div>
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
              Timer dimulai saat Anda memulai ujian. Ujian akan dikirim otomatis ketika waktu habis.
            </div>
            <label className="mt-5 block space-y-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Token akses (jika diminta)
              <span className="relative block">
                <KeyRound
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={accessToken}
                  onChange={event => setAccessToken(event.target.value)}
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </span>
            </label>
            {error && (
              <p role="alert" className="mt-3 text-sm font-medium text-rose-600">
                {error}
              </p>
            )}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Kembali
              </button>
              <button
                disabled={starting}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {starting
                  ? 'Menyiapkan ujian...'
                  : selected.in_progress_attempt_id
                    ? 'Lanjutkan'
                    : 'Saya siap, mulai ujian'}{' '}
                <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
