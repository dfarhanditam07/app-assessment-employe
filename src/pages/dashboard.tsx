import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import {
  ClipboardCheck,
  Users,
  Award,
  Building2,
  RefreshCw,
  ArrowUpRight,
  AlertTriangle,
} from 'lucide-react';
import { LEADERSHIP_STYLES, LeadershipStyleKey } from '@/data/leadershipStyles';

interface Statistics {
  totalAssessments: number;
  uniqueParticipants: number;
  totalUsers: number;
  styleDistribution: { _id: string; count: number }[];
  averageScores: {
    avgTelling: number;
    avgSelling: number;
    avgParticipating: number;
    avgDelegating: number;
  };
  assessmentsByDate: { _id: string; count: number }[];
  unitKerjaDistribution: { unit_kerja: string; count: number }[];
  recentAssessments: {
    id: number;
    nik: string;
    nama: string;
    unit_kerja: string;
    leadership_style: string;
    created_at: string;
  }[];
}

const STYLE_COLORS: Record<string, string> = {
  Telling: '#E11D48',
  Selling: '#D97706',
  Participating: '#2563EB',
  Delegating: '#059669',
};

const FALLBACK_COLORS = ['#2563EB', '#059669', '#D97706', '#E11D48'];

const Dashboard: React.FC = () => {
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatistics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/statistics');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.message || data.error || `Gagal mengambil data statistik (HTTP ${res.status})`
        );
      }
      setStatistics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatistics();
  }, [fetchStatistics]);

  if (loading) {
    return (
      <Layout>
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="h-80 rounded-2xl bg-slate-200/70" />
            <div className="h-80 rounded-2xl bg-slate-200/70" />
          </div>
        </div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white p-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle size={24} />
          </div>
          <h3 className="mt-4 text-base font-bold text-slate-900">Gagal Memuat Statistik</h3>
          <p className="mt-1 text-sm text-slate-500">{error}</p>
          <button
            type="button"
            onClick={fetchStatistics}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <RefreshCw size={14} />
            Coba Lagi
          </button>
        </div>
      </Layout>
    );
  }

  if (!statistics) return null;

  const {
    totalAssessments,
    uniqueParticipants,
    totalUsers,
    averageScores,
    styleDistribution,
    assessmentsByDate,
    unitKerjaDistribution,
    recentAssessments,
  } = statistics;

  const dominantStyle =
    styleDistribution.length > 0
      ? styleDistribution.reduce((a, b) => (a.count > b.count ? a : b))._id
      : '-';

  const radarData = [
    { style: 'Telling', score: averageScores.avgTelling },
    { style: 'Selling', score: averageScores.avgSelling },
    { style: 'Participating', score: averageScores.avgParticipating },
    { style: 'Delegating', score: averageScores.avgDelegating },
  ];

  const kpis = [
    {
      title: 'Total Assessment',
      value: totalAssessments,
      subtitle: 'Total pengisian tersimpan',
      icon: <ClipboardCheck size={20} />,
      iconBg: 'bg-blue-50 text-blue-600',
    },
    {
      title: 'Partisipan Unik',
      value: uniqueParticipants,
      subtitle: `Dari ${totalUsers} akun aktif`,
      icon: <Users size={20} />,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      title: 'Gaya Dominan',
      value: dominantStyle,
      subtitle: 'Kecenderungan terbanyak',
      icon: <Award size={20} />,
      iconBg: 'bg-amber-50 text-amber-600',
    },
    {
      title: 'Unit Kerja Aktif',
      value: unitKerjaDistribution.length,
      subtitle: 'Unit telah berpartisipasi',
      icon: <Building2 size={20} />,
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
  ];

  return (
    <Layout>
      <div className="space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-slate-500">
            Data analitik diperbarui secara langsung dari database MySQL
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchStatistics}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw size={14} />
              Refresh Data
            </button>
            <Link
              href="/result"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Lihat Semua Laporan
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>

        {totalAssessments === 0 && (
          <div className="flex items-start gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950/30">
            <div className="rounded-xl bg-white p-2.5 text-blue-600 shadow-sm dark:bg-blue-900 dark:text-blue-200">
              <ClipboardCheck size={20} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-blue-950 dark:text-blue-100">
                Belum ada data assessment
              </h2>
              <p className="mt-1 text-sm text-blue-800 dark:text-blue-200">
                Statistik akan terisi setelah peserta menyelesaikan assessment. Untuk saat ini,
                ringkasan di bawah menampilkan nilai awal.
              </p>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(kpi => (
            <div
              key={kpi.title}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {kpi.title}
                </span>
                <div className={`rounded-xl p-2.5 ${kpi.iconBg}`}>{kpi.icon}</div>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">{kpi.value}</p>
              <p className="mt-1 text-xs text-slate-500">{kpi.subtitle}</p>
            </div>
          ))}
        </div>

        {/* Row 1: Pie Chart & Trend Chart */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h3 className="text-base font-bold text-slate-900">Distribusi Gaya Kepemimpinan</h3>
            <p className="text-xs text-slate-500">Proporsi gaya dominan seluruh peserta</p>
            <div className="mt-4 h-72">
              {styleDistribution.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Belum ada data assessment
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={styleDistribution}
                      dataKey="count"
                      nameKey="_id"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={3}
                      label
                    >
                      {styleDistribution.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={
                            STYLE_COLORS[entry._id] ||
                            FALLBACK_COLORS[index % FALLBACK_COLORS.length]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h3 className="text-base font-bold text-slate-900">Tren Pengisian (14 Hari Terakhir)</h3>
            <p className="text-xs text-slate-500">Jumlah assessment harian yang masuk</p>
            <div className="mt-4 h-72">
              {assessmentsByDate.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Belum ada aktivitas dalam 14 hari terakhir
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={assessmentsByDate}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="_id" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      fill="#2563EB"
                      radius={[6, 6, 0, 0]}
                      name="Jumlah Assessment"
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Radar Chart & Unit Kerja + Recent */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h3 className="text-base font-bold text-slate-900">Profil Skor Rata-Rata</h3>
            <p className="text-xs text-slate-500">Keseimbangan 4 dimensi gaya (maks. 12)</p>
            <div className="mt-4 h-64">
              {totalAssessments === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Belum ada skor untuk ditampilkan
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#E2E8F0" />
                    <PolarAngleAxis dataKey="style" tick={{ fontSize: 11, fill: '#475569' }} />
                    <PolarRadiusAxis angle={30} domain={[0, 12]} tick={{ fontSize: 10 }} />
                    <Radar
                      name="Rata-rata Skor"
                      dataKey="score"
                      stroke="#2563EB"
                      fill="#3B82F6"
                      fillOpacity={0.35}
                    />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Assessment Terbaru</h3>
                <p className="text-xs text-slate-500">5 pengisian terakhir yang masuk ke sistem</p>
              </div>
              <Link href="/result" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                Semua →
              </Link>
            </div>

            {recentAssessments.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Belum ada riwayat assessment.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentAssessments.map(item => {
                  const styleMeta = LEADERSHIP_STYLES[item.leadership_style as LeadershipStyleKey];
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{item.nama}</p>
                        <p className="text-xs text-slate-500">
                          NIK: {item.nik} • {item.unit_kerja || 'Umum'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            styleMeta?.badgeClass || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {item.leadership_style}
                        </span>
                        <span className="text-xs text-slate-400">
                          {new Date(item.created_at).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;
