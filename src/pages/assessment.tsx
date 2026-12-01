import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import Layout from '@/components/Layout';
import AssessmentQuestion from '@/components/AssessmentQuestion';
import { questions } from '@/data/questions';
import { LEADERSHIP_STYLES, LeadershipStyleKey } from '@/data/leadershipStyles';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Award,
  RotateCcw,
  FileSpreadsheet,
  Home,
  AlertCircle,
} from 'lucide-react';

interface Answer {
  questionId: number;
  answer: 'A' | 'B' | 'C' | 'D';
}

interface SubmittedResult {
  telling: number;
  selling: number;
  participating: number;
  delegating: number;
  dominantStyle: LeadershipStyleKey;
}

export default function AssessmentPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<SubmittedResult | null>(null);

  const totalQuestions = questions.length;
  const progress = Math.round((answers.length / totalQuestions) * 100);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace('/login');
      } else {
        setInitialized(true);
      }
    }
  }, [user, loading, router]);

  const handleAnswer = (questionId: number, answer: 'A' | 'B' | 'C' | 'D') => {
    setErrorMsg(null);
    setAnswers(prev =>
      prev.some(a => a.questionId === questionId)
        ? prev.map(a => (a.questionId === questionId ? { ...a, answer } : a))
        : [...prev, { questionId, answer }]
    );
  };

  const capitalize = (s: string): LeadershipStyleKey =>
    (s.charAt(0).toUpperCase() + s.slice(1)) as LeadershipStyleKey;

  const calculateResult = () => {
    const count = { telling: 0, selling: 0, participating: 0, delegating: 0 };
    answers.forEach(({ answer }) => {
      if (answer === 'A') count.telling++;
      else if (answer === 'B') count.participating++;
      else if (answer === 'C') count.selling++;
      else if (answer === 'D') count.delegating++;
    });

    const dominantKey = Object.entries(count).reduce((a, b) => (a[1] > b[1] ? a : b))[0];
    return { ...count, dominantStyle: capitalize(dominantKey) };
  };

  const handleSubmit = async () => {
    if (answers.length < totalQuestions) {
      const firstUnanswered = questions.findIndex(
        q => !answers.some(a => a.questionId === q.id)
      );
      if (firstUnanswered !== -1) {
        setCurrentIndex(firstUnanswered);
      }
      setErrorMsg(
        `Masih ada ${totalQuestions - answers.length} pertanyaan yang belum dijawab. Silakan lengkapi terlebih dahulu.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const result = calculateResult();
      const orderedAnswers = questions.map(
        q => answers.find(a => a.questionId === q.id)?.answer || 'A'
      );

      const res = await fetch('/api/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nik: user?.nik,
          nama: user?.nama,
          unit_kerja: user?.unit_kerja || '',
          jawaban: orderedAnswers,
          result: {
            telling: result.telling,
            selling: result.selling,
            participating: result.participating,
            delegating: result.delegating,
            dominantStyle: result.dominantStyle,
          },
          leadership_style: result.dominantStyle,
          created_at: new Date(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Gagal menyimpan assessment');
      }

      setSubmittedResult(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setAnswers([]);
    setCurrentIndex(0);
    setSubmittedResult(null);
    setErrorMsg(null);
  };

  if (loading || !initialized) {
    return (
      <Layout>
        <div className="flex h-80 items-center justify-center">
          <div className="text-center">
            <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />
            <p className="text-sm font-medium text-slate-500">Menyiapkan kuesioner...</p>
          </div>
        </div>
      </Layout>
    );
  }

  // Instant Result Screen after submission
  if (submittedResult) {
    const styleInfo = LEADERSHIP_STYLES[submittedResult.dominantStyle];
    const scoreItems = [
      { label: 'Telling (S1)', value: submittedResult.telling, color: 'bg-rose-500' },
      { label: 'Selling (S2)', value: submittedResult.selling, color: 'bg-amber-500' },
      { label: 'Participating (S3)', value: submittedResult.participating, color: 'bg-blue-600' },
      { label: 'Delegating (S4)', value: submittedResult.delegating, color: 'bg-emerald-600' },
    ];

    return (
      <Layout title="Hasil Assessment Anda" subtitle="Ringkasan profil gaya kepemimpinan situasional">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <Award size={28} />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-emerald-600">
                Assessment Selesai & Tersimpan
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                Gaya Dominan: {styleInfo.title}
              </h2>
              <span className={`mt-3 rounded-full px-3.5 py-1 text-xs font-semibold ${styleInfo.badgeClass}`}>
                {styleInfo.subtitle}
              </span>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600">
                {styleInfo.characteristics}
              </p>
            </div>

            {/* Score Breakdown */}
            <div className="mt-8 space-y-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
              <h3 className="text-sm font-bold text-slate-900">Distribusi Skor (Total 12 Situasi)</h3>
              <div className="space-y-3">
                {scoreItems.map(item => {
                  const pct = Math.round((item.value / totalQuestions) * 100);
                  return (
                    <div key={item.label}>
                      <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                        <span>{item.label}</span>
                        <span>
                          {item.value} / {totalQuestions} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${item.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Strengths & Tips */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/70 p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Kekuatan Utama
                </h4>
                <ul className="mt-2.5 space-y-2 text-xs text-slate-600">
                  {styleInfo.strengths.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-slate-200/70 p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Saran Pengembangan
                </h4>
                <ul className="mt-2.5 space-y-2 text-xs text-slate-600">
                  {styleInfo.developmentTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ArrowRight size={14} className="mt-0.5 shrink-0 text-blue-600" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/result"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                <FileSpreadsheet size={16} />
                Lihat Riwayat Hasil
              </Link>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw size={16} />
                Isi Ulang
              </button>
              <Link
                href={user?.role === 'admin' ? '/dashboard' : '/'}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Home size={16} />
                Beranda
              </Link>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  const currentQuestion = questions[currentIndex];
  const selectedAnswer = answers.find(a => a.questionId === currentQuestion.id)?.answer;

  return (
    <Layout>
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Progress & Navigator Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Progres Pengisian
              </p>
              <p className="text-sm font-bold text-slate-900">
                Pertanyaan {currentIndex + 1} dari {totalQuestions}
              </p>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              {answers.length}/{totalQuestions} Terjawab ({progress}%)
            </span>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* Question Navigator Pills */}
          <div className="mt-4 flex flex-wrap gap-2">
            {questions.map((q, idx) => {
              const isAnswered = answers.some(a => a.questionId === q.id);
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold transition ${
                    isCurrent
                      ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/25'
                      : isAnswered
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {q.id}
                </button>
              );
            })}
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Active Question */}
        <AssessmentQuestion
          question={currentQuestion}
          selectedAnswer={selectedAnswer}
          onAnswer={answer => handleAnswer(currentQuestion.id, answer)}
        />

        {/* Navigation Footer */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setCurrentIndex(prev => Math.max(prev - 1, 0))}
            disabled={currentIndex === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft size={16} />
            Sebelumnya
          </button>

          {currentIndex === totalQuestions - 1 ? (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <CheckCircle2 size={16} />
              {submitting ? 'Menyimpan...' : 'Selesai & Simpan'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCurrentIndex(prev => Math.min(prev + 1, totalQuestions - 1))}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Selanjutnya
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </Layout>
  );
}
