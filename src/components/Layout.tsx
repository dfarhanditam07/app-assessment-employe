import { ReactNode, useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Header from './Header';
import Sidebar from './Sidebar';
import Footer from './Footer';

interface LayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
}

const ROUTE_META: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Dashboard Peserta',
    subtitle: 'Portal Ujian CBT & Asesmen Kepemimpinan Situasional',
  },
  '/dashboard': {
    title: 'Dashboard Analitik',
    subtitle: 'Ringkasan statistik CBT, asesmen kepemimpinan, dan aktivitas terbaru',
  },
  '/questions': {
    title: 'Bank Soal (Question Bank)',
    subtitle: 'Kelola soal multi-tipe, import Excel/CSV/Word, dan AI Question Generator',
  },
  '/exams': {
    title: 'Manajemen Ujian CBT',
    subtitle: 'Buat jadwal ujian, token akses, pengacakan soal, dan aturan kelulusan',
  },
  '/exam-templates': {
    title: 'Template Ujian',
    subtitle: 'Gunakan dan kelola blueprint standar untuk pembuatan ujian lebih cepat',
  },
  '/cbt': {
    title: 'Daftar Ujian CBT',
    subtitle: 'Pilih ujian aktif, masukkan token akses, dan mulai mengerjakan',
  },
  '/exam-results': {
    title: 'Hasil & Analisis Ujian CBT',
    subtitle: 'Rekap nilai, leaderboard, koreksi essay, ekspor Excel/PDF, dan sertifikat',
  },
  '/monitoring': {
    title: 'Monitoring Ujian Real-Time',
    subtitle: 'Pantau peserta yang sedang mengerjakan ujian secara langsung',
  },
  '/audit-logs': {
    title: 'Audit Log Aktivitas',
    subtitle: 'Jejak aktivitas administrator, pengajar, dan perubahan sistem',
  },
  '/backup': {
    title: 'Backup & Restore Data',
    subtitle: 'Ekspor dan pulihkan snapshot database sistem CBT & asesmen',
  },
  '/assessment': {
    title: 'Asesmen Kepemimpinan',
    subtitle: 'Kuesioner 12 situasi kepemimpinan Hersey & Blanchard',
  },
  '/result': {
    title: 'Hasil & Laporan Assessment',
    subtitle: 'Rekapitulasi skor, analisis gaya dominan, dan ekspor data',
  },
  '/employees': {
    title: 'Manajemen Pengguna & Peserta',
    subtitle: 'Kelola role (Super Admin, Admin, Pengajar, Peserta), kelas, dan import massal',
  },
  '/guide': {
    title: 'Panduan Model Situational Leadership',
    subtitle: 'Referensi gaya Telling, Selling, Participating, dan Delegating',
  },
  '/settings': {
    title: 'Pengaturan Akun',
    subtitle: 'Kelola informasi profil dan keamanan kata sandi Anda',
  },
};

export default function Layout({ children, title, subtitle }: LayoutProps) {
  const router = useRouter();
  const isLoginPage = router.pathname === '/login';

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (isLoginPage) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-950 text-slate-900">
        <main className="flex-grow">{children}</main>
      </div>
    );
  }

  const meta = ROUTE_META[router.pathname] || {
    title: 'Surveyor CBT Pro',
    subtitle: 'PT. Surveyor Indonesia',
  };
  const resolvedTitle = title || meta.title;
  const resolvedSubtitle = subtitle || meta.subtitle;

  return (
    <>
      <Head>
        <title>{resolvedTitle} | Surveyor CBT Pro</title>
      </Head>
      <div className="flex min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            pageTitle={resolvedTitle}
            pageSubtitle={resolvedSubtitle}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed(prev => !prev)}
            onOpenMobile={() => setMobileOpen(true)}
          />

          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl">{children}</div>
          </main>

          <Footer />
        </div>
      </div>
    </>
  );
}
