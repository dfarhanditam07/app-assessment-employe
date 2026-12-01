import { useRouter } from 'next/router';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  ClipboardCheck,
  FileSpreadsheet,
  Users,
  BookOpen,
  Settings,
  Home,
  X,
  LogOut,
  ShieldCheck,
  UserCircle2,
  Database,
  FileQuestion,
  GraduationCap,
  Activity,
  History,
  HardDriveDownload,
  Award,
  Layers,
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
}

export default function Sidebar({ collapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  const router = useRouter();
  const { user, logout } = useAuth();

  const role = user?.role || 'peserta';
  const isAdmin = role === 'super_admin' || role === 'admin';
  const isStaff = isAdmin || role === 'pengajar';

  const mainMenu: NavItem[] = isStaff
    ? [
        { href: '/dashboard', label: 'Dashboard Analitik', icon: <LayoutDashboard size={18} /> },
        { href: '/monitoring', label: 'Monitoring Ujian', icon: <Activity size={18} />, badge: 'Live' },
      ]
    : [
        { href: '/', label: 'Dashboard Peserta', icon: <Home size={18} /> },
        { href: '/cbt', label: 'Daftar Ujian CBT', icon: <GraduationCap size={18} /> },
        { href: '/exam-results', label: 'Riwayat & Nilai CBT', icon: <Award size={18} /> },
      ];

  const cbtMenu: NavItem[] = isStaff
    ? [
        { href: '/questions', label: 'Bank Soal', icon: <FileQuestion size={18} /> },
        { href: '/exams', label: 'Manajemen Ujian', icon: <Database size={18} /> },
        { href: '/exam-templates', label: 'Template Ujian', icon: <Layers size={18} /> },
        { href: '/exam-results', label: 'Hasil & Analisis CBT', icon: <Award size={18} /> },
        { href: '/cbt', label: 'Preview Ujian CBT', icon: <GraduationCap size={18} /> },
      ]
    : [];

  const leadershipMenu: NavItem[] = [
    { href: '/assessment', label: 'Mulai Assessment', icon: <ClipboardCheck size={18} /> },
    {
      href: '/result',
      label: isStaff ? 'Hasil Assessment' : 'Riwayat Assessment',
      icon: <FileSpreadsheet size={18} />,
    },
    { href: '/guide', label: 'Panduan Model', icon: <BookOpen size={18} /> },
  ];

  const systemMenu: NavItem[] = [
    ...(isAdmin
      ? [
          { href: '/employees', label: 'Manajemen Pengguna', icon: <Users size={18} /> },
          { href: '/audit-logs', label: 'Audit Log', icon: <History size={18} /> },
          { href: '/backup', label: 'Backup & Restore', icon: <HardDriveDownload size={18} /> },
        ]
      : []),
    { href: '/settings', label: 'Pengaturan Akun', icon: <Settings size={18} /> },
  ];

  const renderNavLink = (item: NavItem) => {
    const isActive =
      item.href === '/'
        ? router.pathname === '/'
        : router.pathname === item.href || router.pathname.startsWith(`${item.href}/`);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onCloseMobile}
        title={collapsed ? item.label : undefined}
        className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
          isActive
            ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25'
            : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
        } ${collapsed ? 'md:justify-center md:px-2.5' : ''}`}
      >
        <span
          className={`shrink-0 transition-transform duration-200 ${
            isActive ? 'text-white' : 'text-slate-400 group-hover:text-blue-400'
          }`}
        >
          {item.icon}
        </span>
        <span className={`truncate ${collapsed ? 'md:hidden' : 'block'}`}>{item.label}</span>
        {item.badge && !collapsed && (
          <span className="ml-auto rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
            {item.badge}
          </span>
        )}
      </Link>
    );
  };

  const renderSection = (title: string, items: NavItem[]) => {
    if (items.length === 0) return null;
    return (
      <div>
        {!collapsed && (
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {title}
          </p>
        )}
        <nav className="space-y-1">{items.map(renderNavLink)}</nav>
      </div>
    );
  };

  const roleLabel: Record<string, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    pengajar: 'Pengajar',
    peserta: 'Peserta',
    user: 'Peserta',
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200 dark:bg-slate-950">
      {/* Brand Header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-slate-800/80 px-4 ${
          collapsed ? 'md:justify-center md:px-2' : 'justify-between'
        }`}
      >
        <Link
          href={isStaff ? '/dashboard' : '/'}
          onClick={onCloseMobile}
          className="flex items-center gap-3 overflow-hidden"
        >
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
            <Image
              src="/images/logo.png"
              alt="PT. Surveyor Indonesia"
              width={28}
              height={28}
              className="object-contain"
            />
          </div>
          <div className={`min-w-0 ${collapsed ? 'md:hidden' : 'block'}`}>
            <p className="truncate text-sm font-bold tracking-tight text-white">
              Surveyor CBT Pro
            </p>
            <p className="truncate text-[11px] font-medium text-blue-400">
              Exam & Leadership Suite
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white md:hidden"
          aria-label="Tutup menu"
        >
          <X size={20} />
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {renderSection('Utama', mainMenu)}
        {renderSection('Platform Ujian (CBT)', cbtMenu)}
        {renderSection('Leadership Assessment', leadershipMenu)}
        {renderSection('Administrasi & Akun', systemMenu)}
      </div>

      {/* Bottom User Card */}
      <div className="shrink-0 border-t border-slate-800/80 p-3">
        {user && (
          <div
            className={`mb-2 flex items-center gap-3 rounded-xl bg-slate-800/60 p-2.5 ${
              collapsed ? 'md:justify-center md:p-2' : ''
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400">
              {isStaff ? <ShieldCheck size={18} /> : <UserCircle2 size={18} />}
            </div>
            <div className={`min-w-0 flex-1 ${collapsed ? 'md:hidden' : 'block'}`}>
              <p className="truncate text-xs font-semibold text-white">{user.nama}</p>
              <p className="truncate text-[11px] text-slate-400">
                {user.nik} • {roleLabel[role] || 'Peserta'}
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={logout}
          title={collapsed ? 'Keluar' : undefined}
          className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-rose-500/15 hover:text-rose-400 ${
            collapsed ? 'md:justify-center md:px-2' : ''
          }`}
        >
          <LogOut size={18} className="shrink-0" />
          <span className={collapsed ? 'md:hidden' : 'block'}>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs transition-opacity md:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 ease-in-out md:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      <aside
        className={`hidden shrink-0 border-r border-slate-800 transition-all duration-300 md:block ${
          collapsed ? 'w-20' : 'w-68'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>
    </>
  );
}
