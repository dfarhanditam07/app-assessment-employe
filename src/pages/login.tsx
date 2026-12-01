import { useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Image from 'next/image';
import Layout from '@/components/Layout';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { Eye, EyeOff, Lock, User, ArrowRight, ShieldCheck, BarChart3, Users } from 'lucide-react';

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [formData, setFormData] = useState({ nik: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Terjadi kesalahan saat login');

      login(data.user);
      router.push(data.user.role === 'admin' ? '/dashboard' : '/');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Login | Situational Leadership Assessment</title>
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <Layout>
        <div className="grid min-h-screen lg:grid-cols-2">
          {/* Left Brand Panel */}
          <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-12 text-white lg:flex">
            <div
              className="absolute inset-0 bg-cover bg-center opacity-20"
              style={{ backgroundImage: "url('/images/bg-login.jpg')" }}
            />
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900/95 via-blue-950/90 to-indigo-950/95" />

            <div className="relative z-10 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1.5 shadow-lg">
                <Image
                  src="/images/logo.png"
                  alt="PT. Surveyor Indonesia"
                  width={34}
                  height={34}
                  className="object-contain"
                  priority
                />
              </div>
              <div>
                <p className="text-base font-bold tracking-tight">PT. Surveyor Indonesia</p>
                <p className="text-xs text-blue-300">Human Capital & Leadership Portal</p>
              </div>
            </div>

            <div className="relative z-10 max-w-lg space-y-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold text-blue-300">
                <ShieldCheck size={14} />
                Situational Leadership Platform
              </span>
              <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
                Ukur & Kembangkan Gaya Kepemimpinan Adaptif
              </h1>
              <p className="text-sm leading-relaxed text-slate-300">
                Platform asesmen berbasis model Hersey & Blanchard untuk memetakan kecenderungan
                kepemimpinan <strong className="text-white">Telling</strong>,{' '}
                <strong className="text-white">Selling</strong>,{' '}
                <strong className="text-white">Participating</strong>, dan{' '}
                <strong className="text-white">Delegating</strong> secara objektif.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-4">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
                  <BarChart3 className="mb-2 text-blue-400" size={20} />
                  <p className="text-sm font-semibold">Analitik Real-Time</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Visualisasi distribusi gaya & profil skor per unit kerja.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
                  <Users className="mb-2 text-emerald-400" size={20} />
                  <p className="text-sm font-semibold">Pemetaan Talenta</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Rekomendasi pengembangan pemimpin yang terstruktur.
                  </p>
                </div>
              </div>
            </div>

            <p className="relative z-10 text-xs text-slate-400">
              © {new Date().getFullYear()} PT. Surveyor Indonesia. All rights reserved.
            </p>
          </div>

          {/* Right Login Form */}
          <div className="flex items-center justify-center bg-slate-50 px-4 py-12 sm:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/50 sm:p-10"
            >
              <div className="mb-8 text-center lg:text-left">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 p-2 lg:hidden">
                  <Image
                    src="/images/logo.png"
                    alt="Logo"
                    width={36}
                    height={36}
                    className="object-contain"
                    priority
                  />
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                  Masuk ke Portal
                </h2>
                <p className="mt-1.5 text-sm text-slate-500">
                  Gunakan NIK dan kata sandi akun Anda untuk melanjutkan.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label htmlFor="nik" className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    NIK / Username
                  </label>
                  <div className="relative mt-2">
                    <User
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="nik"
                      name="nik"
                      type="text"
                      required
                      autoComplete="username"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-3 pl-10 pr-4 text-sm text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
                      placeholder="Contoh: 1001 atau admin"
                      value={formData.nik}
                      onChange={e => setFormData({ ...formData, nik: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
                  >
                    Password
                  </label>
                  <div className="relative mt-2">
                    <Lock
                      size={18}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-3 pl-10 pr-11 text-sm text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
                      placeholder="Masukkan password"
                      value={formData.password}
                      onChange={e => setFormData({ ...formData, password: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(prev => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>{loading ? 'Memverifikasi...' : 'Masuk Sekarang'}</span>
                  {!loading && <ArrowRight size={17} />}
                </button>
              </form>

              <div className="mt-8 border-t border-slate-100 pt-5 text-center text-xs text-slate-400">
                Sistem Asesmen Kepemimpinan Situasional • PT. Surveyor Indonesia
              </div>
            </motion.div>
          </div>
        </div>
      </Layout>
    </>
  );
}
