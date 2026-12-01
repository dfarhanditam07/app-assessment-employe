import React, { useEffect, useState, useCallback } from 'react';
import Layout from '@/components/Layout';
import { useAuth } from '@/context/AuthContext';
import { Assessment } from '@/models/Assessment';
import {
  getStyleDescription,
  LEADERSHIP_STYLES,
  LeadershipStyleKey,
} from '@/data/leadershipStyles';
import {
  Download,
  Search,
  RotateCcw,
  Eye,
  Trash2,
  X,
  CheckCircle2,
  ArrowRight,
  FileSpreadsheet,
} from 'lucide-react';

const leadershipStyles = [
  { value: '', label: 'Semua Gaya' },
  { value: 'Telling', label: 'Telling (S1)' },
  { value: 'Selling', label: 'Selling (S2)' },
  { value: 'Participating', label: 'Participating (S3)' },
  { value: 'Delegating', label: 'Delegating (S4)' },
];

const Result: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    search: '',
    style: '',
    startDate: '',
    endDate: '',
  });
  const [selectedAssessment, setSelectedAssessment] = useState<Assessment | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (filters.search.trim() !== '') params.append('search', filters.search.trim());
      if (filters.style !== '') params.append('style', filters.style);
      if (filters.startDate !== '') params.append('startDate', filters.startDate);
      if (filters.endDate !== '') params.append('endDate', filters.endDate);

      const res = await fetch(`/api/assessments?${params.toString()}`);
      if (!res.ok) throw new Error('Gagal mengambil data assessment');
      const data = await res.json();
      setAssessments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  const handleResetFilters = () => {
    setFilters({ search: '', style: '', startDate: '', endDate: '' });
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    try {
      const res = await fetch(`/api/assessments/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus data');
      setDeletingId(null);
      fetchAssessments();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menghapus data');
    }
  };

  const handleExportCSV = () => {
    if (assessments.length === 0) return;

    const headers = [
      'NIK',
      'Nama',
      'Unit Kerja',
      'Tanggal',
      'Gaya Kepemimpinan',
      'Skor Telling',
      'Skor Selling',
      'Skor Participating',
      'Skor Delegating',
      'Deskripsi',
    ];
    const rows = assessments.map(a => [
      a.nik,
      a.nama,
      a.unit_kerja,
      new Date(a.created_at).toLocaleDateString('id-ID'),
      a.leadership_style,
      a.result.telling,
      a.result.selling,
      a.result.participating,
      a.result.delegating,
      getStyleDescription(a.leadership_style).replace(/\n/g, ' '),
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `hasil_assessment_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  const styleCounts = assessments.reduce<Record<string, number>>((acc, cur) => {
    acc[cur.leadership_style] = (acc[cur.leadership_style] || 0) + 1;
    return acc;
  }, {});

  return (
    <Layout
      title={isAdmin ? 'Hasil & Laporan Assessment' : 'Riwayat & Hasil Saya'}
      subtitle={
        isAdmin
          ? 'Rekapitulasi skor, filter peserta, dan ekspor laporan CSV'
          : 'Daftar riwayat asesmen kepemimpinan situasional Anda'
      }
    >
      <div className="space-y-6">
        {/* Header Actions + Summary Chips */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
              Total: {assessments.length} data
            </span>
            {(['Telling', 'Selling', 'Participating', 'Delegating'] as LeadershipStyleKey[]).map(
              s => (
                <span
                  key={s}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${LEADERSHIP_STYLES[s].badgeClass}`}
                >
                  {s}: {styleCounts[s] || 0}
                </span>
              )
            )}
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={loading || assessments.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={15} />
            Export CSV
          </button>
        </div>

        {/* Filter Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label htmlFor="search" className="block text-xs font-semibold text-slate-600">
                Cari NIK, Nama, atau Unit Kerja
              </label>
              <div className="relative mt-1.5">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="search"
                  type="text"
                  value={filters.search}
                  onChange={e => setFilters({ ...filters, search: e.target.value })}
                  placeholder="Ketik kata kunci..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="style" className="block text-xs font-semibold text-slate-600">
                Gaya Kepemimpinan
              </label>
              <select
                id="style"
                value={filters.style}
                onChange={e => setFilters({ ...filters, style: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                {leadershipStyles.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="startDate" className="block text-xs font-semibold text-slate-600">
                Dari Tanggal
              </label>
              <input
                id="startDate"
                type="date"
                value={filters.startDate}
                onChange={e => setFilters({ ...filters, startDate: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor="endDate" className="block text-xs font-semibold text-slate-600">
                  Sampai
                </label>
                <input
                  id="endDate"
                  type="date"
                  value={filters.endDate}
                  onChange={e => setFilters({ ...filters, endDate: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset Filter"
                className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Table / Content */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center text-sm text-slate-500">
            Memuat data assessment...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm font-medium text-rose-700">
            {error}
          </div>
        ) : assessments.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-12 text-center">
            <FileSpreadsheet size={32} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">Tidak ada data ditemukan</p>
            <p className="mt-1 text-xs text-slate-500">
              Coba ubah filter pencarian atau mulai assessment baru.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50/80">
                  <tr>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Peserta
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Unit Kerja
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Tanggal
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Gaya Dominan
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Profil Skor (T / S / P / D)
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {assessments.map(a => {
                    const styleMeta = LEADERSHIP_STYLES[a.leadership_style];
                    return (
                      <tr
                        key={a.id || `${a.nik}-${a.created_at}`}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="whitespace-nowrap px-5 py-4">
                          <p className="text-sm font-semibold text-slate-900">{a.nama}</p>
                          <p className="text-xs text-slate-500">NIK: {a.nik}</p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                          {a.unit_kerja || '-'}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                          {new Date(a.created_at).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                              styleMeta?.badgeClass || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {a.leadership_style}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-xs font-medium text-slate-700">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-rose-50 px-2 py-0.5 text-rose-700">
                              T: {a.result.telling}
                            </span>
                            <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-700">
                              S: {a.result.selling}
                            </span>
                            <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-700">
                              P: {a.result.participating}
                            </span>
                            <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700">
                              D: {a.result.delegating}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedAssessment(a)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Eye size={14} />
                              Detail
                            </button>
                            {isAdmin && a.id && (
                              <button
                                type="button"
                                onClick={() => setDeletingId(a.id!)}
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                                title="Hapus Data"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedAssessment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                    LEADERSHIP_STYLES[selectedAssessment.leadership_style]?.badgeClass
                  }`}
                >
                  {LEADERSHIP_STYLES[selectedAssessment.leadership_style]?.title}
                </span>
                <h3 className="mt-2 text-xl font-extrabold text-slate-900">
                  {selectedAssessment.nama}
                </h3>
                <p className="text-xs text-slate-500">
                  NIK: {selectedAssessment.nik} • {selectedAssessment.unit_kerja || 'Umum'} •{' '}
                  {new Date(selectedAssessment.created_at).toLocaleString('id-ID')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAssessment(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Score Bars */}
              <div className="space-y-3 rounded-2xl bg-slate-50 p-4">
                {[
                  { label: 'Telling (S1)', val: selectedAssessment.result.telling, color: 'bg-rose-500' },
                  { label: 'Selling (S2)', val: selectedAssessment.result.selling, color: 'bg-amber-500' },
                  {
                    label: 'Participating (S3)',
                    val: selectedAssessment.result.participating,
                    color: 'bg-blue-600',
                  },
                  {
                    label: 'Delegating (S4)',
                    val: selectedAssessment.result.delegating,
                    color: 'bg-emerald-600',
                  },
                ].map(item => {
                  const pct = Math.round((item.val / 12) * 100);
                  return (
                    <div key={item.label}>
                      <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                        <span>{item.label}</span>
                        <span>
                          {item.val} / 12 ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div className={`h-full rounded-full ${item.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Description */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Karakteristik Gaya Kepemimpinan
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {LEADERSHIP_STYLES[selectedAssessment.leadership_style]?.characteristics}
                </p>
              </div>

              {/* Strengths & Tips */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200/80 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Kekuatan
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                    {LEADERSHIP_STYLES[selectedAssessment.leadership_style]?.strengths.map(
                      (s, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                          <span>{s}</span>
                        </li>
                      )
                    )}
                  </ul>
                </div>
                <div className="rounded-2xl border border-slate-200/80 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Rekomendasi
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                    {LEADERSHIP_STYLES[selectedAssessment.leadership_style]?.developmentTips.map(
                      (tip, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <ArrowRight size={14} className="mt-0.5 shrink-0 text-blue-600" />
                          <span>{tip}</span>
                        </li>
                      )
                    )}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">Hapus Data Assessment?</h3>
            <p className="mt-2 text-sm text-slate-500">
              Data yang sudah dihapus tidak dapat dikembalikan. Lanjutkan?
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deletingId)}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default Result;
