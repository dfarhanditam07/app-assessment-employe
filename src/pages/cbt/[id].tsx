import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import Image from 'next/image';
import Link from 'next/link';
import Layout from '@/components/Layout';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flag,
  Send,
} from 'lucide-react';

interface ExamQuestion {
  id: number;
  question_text: string;
  type: 'multiple_choice' | 'complex_multiple_choice' | 'true_false' | 'essay' | 'short_answer';
  options: Array<{ key: string; text: string }>;
  points: number;
  media_url: string | null;
  attachment_url: string | null;
  table_data: string[][] | null;
  answer: string | string[] | null;
  flagged: boolean;
  is_correct?: boolean;
  explanation?: string;
}

interface AttemptData {
  attempt_id: number;
  exam_id: number;
  exam_title: string;
  exam_subject: string;
  status: 'in_progress' | 'submitted' | 'graded';
  duration_minutes: number;
  remaining_seconds: number;
  questions: ExamQuestion[];
  result: null | {
    score: number;
    max_score: number;
    percentage: number;
    passed: boolean;
    needs_manual_grading: boolean;
  };
}

type SavePatch = { answer?: string | string[] | null; flagged?: boolean };

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function answerLabel(question: ExamQuestion) {
  switch (question.type) {
    case 'multiple_choice':
      return 'Pilih satu jawaban';
    case 'complex_multiple_choice':
      return 'Pilih semua jawaban yang benar';
    case 'true_false':
      return 'Pilih benar atau salah';
    case 'essay':
      return 'Tulis jawaban Anda';
    default:
      return 'Isi jawaban singkat';
  }
}

export default function CbtAttemptPage() {
  const router = useRouter();
  const examId = typeof router.query.id === 'string' ? Number(router.query.id) : NaN;
  const attemptId =
    typeof router.query.attemptId === 'string' ? Number(router.query.attemptId) : NaN;
  const [attempt, setAttempt] = useState<AttemptData | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const saveTimers = useRef(new Map<number, number>());
  const queuedPatches = useRef(new Map<number, SavePatch>());
  const savingQueues = useRef(new Map<number, Promise<void>>());
  const failedSaves = useRef(new Set<number>());
  const submitLock = useRef(false);
  const submitRef = useRef<(automatic: boolean) => Promise<void>>(async () => undefined);

  const loadAttempt = useCallback(async () => {
    if (
      !Number.isSafeInteger(attemptId) ||
      attemptId < 1 ||
      !Number.isSafeInteger(examId) ||
      examId < 1
    ) {
      if (router.isReady) {
        setError('Tautan pengerjaan tidak valid. Kembali ke daftar ujian dan mulai kembali.');
        setLoading(false);
      }
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/exam-attempts/${attemptId}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Gagal memuat pengerjaan');
      if (Number(body.exam_id) !== examId)
        throw new Error('Pengerjaan tidak sesuai dengan ujian ini');
      setAttempt(body);
      setRemainingSeconds(Number(body.remaining_seconds) || 0);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat pengerjaan');
    } finally {
      setLoading(false);
    }
  }, [attemptId, examId, router.isReady]);

  useEffect(() => {
    if (router.isReady) void loadAttempt();
  }, [loadAttempt, router.isReady]);

  const flushQuestion = useCallback(
    (questionId: number) => {
      const timer = saveTimers.current.get(questionId);
      if (timer) {
        window.clearTimeout(timer);
        saveTimers.current.delete(questionId);
      }
      const patch = queuedPatches.current.get(questionId);
      if (!patch || !Number.isSafeInteger(attemptId)) return Promise.resolve();
      queuedPatches.current.delete(questionId);
      const previous = savingQueues.current.get(questionId) || Promise.resolve();
      const current = previous
        .catch(() => undefined)
        .then(async () => {
          const response = await fetch(`/api/exam-attempts/${attemptId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question_id: questionId, ...patch }),
          });
          const body = await response.json();
          if (!response.ok) throw new Error(body.message || 'Autosave gagal');
        });
      savingQueues.current.set(questionId, current);
      current.then(
        () => {
          failedSaves.current.delete(questionId);
          if (savingQueues.current.get(questionId) === current) setSaveState('saved');
        },
        () => {
          const queued = queuedPatches.current.get(questionId) || {};
          queuedPatches.current.set(questionId, { ...patch, ...queued });
          failedSaves.current.add(questionId);
          setSaveState('error');
        }
      );
      return current;
    },
    [attemptId]
  );

  const queueSave = useCallback(
    (questionId: number, patch: SavePatch) => {
      const current = queuedPatches.current.get(questionId) || {};
      queuedPatches.current.set(questionId, { ...current, ...patch });
      const previousTimer = saveTimers.current.get(questionId);
      if (previousTimer) window.clearTimeout(previousTimer);
      setSaveState('saving');
      saveTimers.current.set(
        questionId,
        window.setTimeout(() => {
          void flushQuestion(questionId).catch(() => undefined);
        }, 350)
      );
    },
    [flushQuestion]
  );

  const flushAllSaves = useCallback(async () => {
    const questionIds = [...queuedPatches.current.keys()];
    await Promise.all(questionIds.map(questionId => flushQuestion(questionId)));
    await Promise.all([...savingQueues.current.values()]);
    if (failedSaves.current.size > 0)
      throw new Error('Autosave gagal. Periksa koneksi lalu coba simpan lagi.');
  }, [flushQuestion]);

  const submitAttempt = useCallback(
    async (automatic: boolean) => {
      if (submitLock.current || !Number.isSafeInteger(attemptId)) return;
      submitLock.current = true;
      setSubmitting(true);
      setError('');
      try {
        try {
          await flushAllSaves();
        } catch (reason) {
          if (!automatic) throw reason;
        }
        const response = await fetch(`/api/exam-attempts/${attemptId}`, { method: 'POST' });
        const body = await response.json();
        if (!response.ok) throw new Error(body.message || 'Gagal mengirim jawaban');
        await loadAttempt();
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : 'Gagal mengirim jawaban';
        setError(
          automatic ? `${message} Server akan mengirim jawaban ketika waktu habis.` : message
        );
      } finally {
        submitLock.current = false;
        setSubmitting(false);
      }
    },
    [attemptId, flushAllSaves, loadAttempt]
  );

  useEffect(() => {
    submitRef.current = submitAttempt;
  }, [submitAttempt]);

  useEffect(() => {
    if (!attempt || attempt.status !== 'in_progress') return;
    const timer = window.setInterval(() => {
      setRemainingSeconds(current => {
        if (current <= 1) {
          window.clearInterval(timer);
          window.setTimeout(() => void submitRef.current(true), 0);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [attempt]);

  useEffect(
    () => () => {
      for (const timer of saveTimers.current.values()) window.clearTimeout(timer);
    },
    []
  );

  const activeQuestion = attempt?.questions[activeIndex];
  const updateAnswer = (questionId: number, answer: string | string[] | null) => {
    setAttempt(current =>
      current
        ? {
            ...current,
            questions: current.questions.map(question =>
              question.id === questionId ? { ...question, answer } : question
            ),
          }
        : current
    );
    queueSave(questionId, { answer });
  };

  const toggleFlag = (question: ExamQuestion) => {
    const flagged = !question.flagged;
    setAttempt(current =>
      current
        ? {
            ...current,
            questions: current.questions.map(item =>
              item.id === question.id ? { ...item, flagged } : item
            ),
          }
        : current
    );
    queueSave(question.id, { flagged });
  };

  const submitManually = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (window.confirm('Kirim jawaban sekarang? Jawaban tidak dapat diubah setelah dikirim.')) {
      await submitAttempt(false);
    }
  };

  const answeredCount =
    attempt?.questions.filter(question =>
      Array.isArray(question.answer) ? question.answer.length > 0 : Boolean(question.answer?.trim())
    ).length || 0;

  if (loading) {
    return (
      <Layout title="Mengerjakan Ujian">
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Memuat pengerjaan...
        </div>
      </Layout>
    );
  }
  if (!attempt) {
    return (
      <Layout title="Mengerjakan Ujian">
        <div className="mx-auto max-w-3xl rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertCircle className="mb-2" size={20} />
          {error || 'Pengerjaan tidak ditemukan'}
          <Link href="/cbt" className="mt-4 block font-bold underline">
            Kembali ke daftar ujian
          </Link>
        </div>
      </Layout>
    );
  }

  const finished = attempt.status !== 'in_progress';
  return (
    <Layout title={attempt.exam_title}>
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-600">
              {attempt.exam_subject}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              {attempt.exam_title}
            </h1>
          </div>
          <div
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 font-mono text-lg font-bold ${remainingSeconds < 300 && !finished ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-white'}`}
          >
            <Clock3 size={18} /> {formatTime(remainingSeconds)}
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        {finished && (
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950/30">
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                size={22}
              />
              <div>
                <h2 className="font-bold text-emerald-900 dark:text-emerald-100">
                  Jawaban telah dikirim
                </h2>
                {attempt.result?.needs_manual_grading ? (
                  <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-200">
                    Beberapa jawaban essay menunggu koreksi pengajar.
                  </p>
                ) : attempt.result ? (
                  <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-200">
                    Nilai {attempt.result.score}/{attempt.result.max_score} (
                    {attempt.result.percentage}%) ·{' '}
                    {attempt.result.passed ? 'Lulus' : 'Belum lulus'}
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-200">
                    Hasil akan ditampilkan sesuai pengaturan ujian.
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <form onSubmit={submitManually} className="space-y-4">
            {activeQuestion ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Soal {activeIndex + 1} dari {attempt.questions.length} ·{' '}
                      {activeQuestion.points} poin
                    </p>
                    <h2 className="mt-3 whitespace-pre-wrap text-lg font-semibold leading-8 text-slate-900 dark:text-white">
                      {activeQuestion.question_text}
                    </h2>
                  </div>
                  {!finished && (
                    <button
                      type="button"
                      onClick={() => toggleFlag(activeQuestion)}
                      aria-pressed={activeQuestion.flagged}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold ${activeQuestion.flagged ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
                    >
                      <Flag size={14} /> {activeQuestion.flagged ? 'Ditandai' : 'Tandai'}
                    </button>
                  )}
                </div>
                {activeQuestion.media_url && (
                  <Image
                    src={activeQuestion.media_url}
                    alt="Ilustrasi soal"
                    width={800}
                    height={600}
                    unoptimized
                    className="mt-5 max-h-80 w-auto rounded-xl object-contain"
                  />
                )}
                {activeQuestion.attachment_url && (
                  <a
                    className="mt-4 inline-block text-sm font-semibold text-blue-600 underline"
                    href={activeQuestion.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Buka lampiran soal
                  </a>
                )}
                {activeQuestion.table_data && (
                  <div className="mt-5 overflow-auto">
                    <table className="min-w-full border-collapse text-sm">
                      <tbody>
                        {activeQuestion.table_data.map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.map((cell, cellIndex) => (
                              <td
                                key={cellIndex}
                                className="border border-slate-200 px-3 py-2 dark:border-slate-700"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <p className="mb-3 mt-7 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {answerLabel(activeQuestion)}
                </p>
                {activeQuestion.type === 'essay' ? (
                  <textarea
                    disabled={finished}
                    rows={8}
                    maxLength={10000}
                    value={typeof activeQuestion.answer === 'string' ? activeQuestion.answer : ''}
                    onChange={event => updateAnswer(activeQuestion.id, event.target.value)}
                    placeholder="Ketik jawaban essay..."
                    className="w-full resize-y rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 outline-none focus:border-blue-500 disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:disabled:bg-slate-800"
                  />
                ) : activeQuestion.type === 'short_answer' ? (
                  <input
                    disabled={finished}
                    maxLength={1000}
                    value={typeof activeQuestion.answer === 'string' ? activeQuestion.answer : ''}
                    onChange={event => updateAnswer(activeQuestion.id, event.target.value)}
                    placeholder="Ketik jawaban singkat..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:disabled:bg-slate-800"
                  />
                ) : (
                  <div className="space-y-2.5">
                    {activeQuestion.options.map(option => {
                      const multi = activeQuestion.type === 'complex_multiple_choice';
                      const selected = multi
                        ? Array.isArray(activeQuestion.answer) &&
                          activeQuestion.answer.includes(option.key)
                        : activeQuestion.answer === option.key;
                      return (
                        <label
                          key={option.key}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${selected ? 'border-blue-400 bg-blue-50 dark:border-blue-700 dark:bg-blue-950/40' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'} ${finished ? 'cursor-default' : ''}`}
                        >
                          <input
                            disabled={finished}
                            type={multi ? 'checkbox' : 'radio'}
                            name={`question-${activeQuestion.id}`}
                            checked={selected}
                            onChange={event => {
                              if (multi) {
                                const oldValue = Array.isArray(activeQuestion.answer)
                                  ? activeQuestion.answer
                                  : [];
                                updateAnswer(
                                  activeQuestion.id,
                                  event.target.checked
                                    ? [...oldValue, option.key]
                                    : oldValue.filter(value => value !== option.key)
                                );
                              } else {
                                updateAnswer(activeQuestion.id, option.key);
                              }
                            }}
                            className="mt-1 size-4 accent-blue-600"
                          />
                          <span className="min-w-0 text-sm leading-6 text-slate-700 dark:text-slate-200">
                            <strong className="mr-2">{option.key}.</strong>
                            {option.text}
                          </span>
                          {finished &&
                            activeQuestion.is_correct !== undefined &&
                            selected === activeQuestion.is_correct &&
                            activeQuestion.is_correct && (
                              <Check size={16} className="ml-auto mt-1 shrink-0 text-emerald-600" />
                            )}
                        </label>
                      );
                    })}
                  </div>
                )}
                {finished && activeQuestion.is_correct !== undefined && (
                  <p
                    className={`mt-4 text-sm font-semibold ${activeQuestion.is_correct ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}
                  >
                    {activeQuestion.is_correct ? 'Jawaban benar' : 'Jawaban belum tepat'}
                  </p>
                )}
                {finished && activeQuestion.explanation && (
                  <div className="mt-4 rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-900 dark:bg-blue-950/40 dark:text-blue-100">
                    <strong>Pembahasan:</strong> {activeQuestion.explanation}
                  </div>
                )}

                <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => setActiveIndex(index => Math.max(0, index - 1))}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft size={17} /> Sebelumnya
                  </button>
                  <span className="text-xs text-slate-500">
                    {finished
                      ? 'Pengerjaan selesai'
                      : saveState === 'saving'
                        ? 'Menyimpan...'
                        : saveState === 'error'
                          ? 'Autosave gagal'
                          : 'Tersimpan'}
                  </span>
                  <button
                    type="button"
                    disabled={activeIndex >= attempt.questions.length - 1}
                    onClick={() =>
                      setActiveIndex(index => Math.min(attempt.questions.length - 1, index + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Berikutnya <ChevronRight size={17} />
                  </button>
                </div>
              </section>
            ) : (
              <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                Tidak ada soal tersedia.
              </section>
            )}

            {!finished && (
              <button
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 sm:w-auto"
              >
                <Send size={17} /> {submitting ? 'Mengirim...' : 'Kirim ujian'}
              </button>
            )}
          </form>

          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 dark:text-white">Navigasi soal</h2>
              <span className="text-xs text-slate-500">
                {answeredCount}/{attempt.questions.length} dijawab
              </span>
            </div>
            <div className="mt-4 grid grid-cols-5 gap-2">
              {attempt.questions.map((question, index) => (
                <button
                  key={question.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`Soal ${index + 1}${question.flagged ? ', ditandai' : ''}`}
                  className={`relative aspect-square rounded-lg text-sm font-bold transition ${activeIndex === index ? 'bg-blue-600 text-white' : question.answer ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
                >
                  {index + 1}
                  {question.flagged && (
                    <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-amber-500" />
                  )}
                </button>
              ))}
            </div>
            <div className="mt-4 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <p>Hijau: sudah dijawab</p>
              <p>Titik kuning: tandai untuk ditinjau</p>
            </div>
            {attempt.status === 'in_progress' && saveState === 'error' && (
              <button
                type="button"
                onClick={() => {
                  for (const questionId of failedSaves.current)
                    void flushQuestion(questionId).catch(() => undefined);
                }}
                className="mt-4 w-full rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950"
              >
                Coba simpan lagi
              </button>
            )}
            <Link
              href="/cbt"
              className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600"
            >
              <ChevronLeft size={14} /> Daftar ujian
            </Link>
          </aside>
        </div>
      </div>
    </Layout>
  );
}
