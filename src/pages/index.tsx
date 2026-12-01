import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ClipboardList,
  Award,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Assessment } from '@/models/Assessment';
import { LEADERSHIP_STYLES, LeadershipStyleKey } from '@/data/leadershipStyles';

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const [myAssessments, setMyAssessments] = useState<Assessment[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const fetchMyAssessments = async () => {
      try {
        const res = await fetch('/api/assessments');
        if (res.ok && active) {
          const data = await res.json();
          setMyAssessments(Array.isArray(data) ? data : []);
        }
      } catch {
        // Ignore
      } finally {
        if (active) setLoadingStats(false);
      }
    };
    fetchMyAssessments();
    return () => {
      active = false;
    };
  }, [user]);

  const latestAssessment = myAssessments[0];

  const instructions = [
    'Bacalah setiap skenario situasi kepemimpinan dengan seksama.',
    'Pilih satu dari empat opsi tindakan (A, B, C, atau D) yang paling sesuai.',
    'Tentukan respons yang paling mencerminkan tindakan nyata Anda.',
    'Pastikan seluruh 12 pertanyaan telah terjawab sebelum mengirim.',
    'Hanya diperbolehkan memilih satu jawaban untuk setiap situasi.',
    'Tidak ada jawaban benar atau salah—kejujuran menghasilkan pemetaan paling akurat.',
  ];

  return (
    <Layout>
      <div className="space-y-6">
        {/* Welcome Hero Banner */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 p-6 text-white shadow-xl sm:p-8"
        >
          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-blue-200">
                <Sparkles size={14} />
                Situational Leadership Assessment
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Selamat Datang, {user?.nama || 'Peserta'}
              </h2>
              <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                Kenali gaya kepemimpinan dominan Anda untuk membangun tim yang adaptif dan
                berkinerja tinggi di lingkungan{' '}
                <span className="font-semibold text-white">PT. Surveyor Indonesia</span>.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-300">
                <span className="rounded-lg bg-white/10 px-2.5 py-1">NIK: {user?.nik || '-'}</span>
                {user?.unit_kerja && (
                  <span className="rounded-lg bg-white/10 px-2.5 py-1">
                    Unit: {user.unit_kerja}
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
              <button
                type="button"
                onClick={() => router.push('/assessment')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-blue-700 shadow-lg transition hover:bg-blue-50"
              >
                <span>Mulai Assessment</span>
                <ArrowRight size={17} />
              </button>
              <Link
                href="/result"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                Lihat Riwayat Hasil
              </Link>
            </div>
          </div>
        </motion.div>

        {/* Personal Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Assessment
              </p>
              <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
                <ClipboardList size={18} />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-slate-900">
              {loadingStats ? '...' : myAssessments.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Asesmen yang telah diselesaikan</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Gaya Dominan Terakhir
              </p>
              <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
                <Award size={18} />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-slate-900">
              {loadingStats ? '...' : latestAssessment?.leadership_style || 'Belum Ada'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {latestAssessment
                ? `Diisi ${new Date(latestAssessment.created_at).toLocaleDateString('id-ID')}`
                : 'Mulai asesmen pertama Anda'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Estimasi Durasi
              </p>
              <div className="rounded-xl bg-amber-50 p-2 text-amber-600">
                <Clock size={18} />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-slate-900">~5 Menit</p>
            <p className="mt-1 text-xs text-slate-500">12 skenario situasi kepemimpinan</p>
          </div>
        </div>

        {/* Instructions & 4 Styles Preview */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Instructions Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-3">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Instruksi Pengisian Kuesioner
                </h3>
                <p className="text-xs text-slate-500">
                  Panduan singkat sebelum memulai asesmen kepemimpinan
                </p>
              </div>
            </div>

            <ol className="space-y-3">
              {instructions.map((text, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{text}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* 4 Styles Quick Reference */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BookOpen size={18} className="text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">4 Gaya Kepemimpinan</h3>
              </div>
              <Link href="/guide" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                Pelajari →
              </Link>
            </div>

            <div className="space-y-3">
              {(Object.keys(LEADERSHIP_STYLES) as LeadershipStyleKey[]).map(key => {
                const style = LEADERSHIP_STYLES[key];
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-slate-200 hover:bg-white"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        {style.code} • {style.key}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${style.badgeClass}`}>
                        {style.subtitle}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{style.summary}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
