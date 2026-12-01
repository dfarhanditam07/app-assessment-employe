import React from 'react';
import Layout from '@/components/Layout';
import { LEADERSHIP_STYLES, LeadershipStyleKey } from '@/data/leadershipStyles';
import { CheckCircle2, ArrowRight, Compass } from 'lucide-react';
import Link from 'next/link';

export default function GuidePage() {
  const stylesOrder: LeadershipStyleKey[] = ['Telling', 'Selling', 'Participating', 'Delegating'];

  return (
    <Layout>
      <div className="space-y-6">
        {/* Intro Banner */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <Compass size={14} />
                Model Hersey & Blanchard
              </div>
              <h2 className="mt-3 text-xl font-extrabold text-slate-900">
                Memahami Kepemimpinan Situasional (S1 – S4)
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Kepemimpinan yang efektif menyesuaikan tingkat arahan tugas (<em>Task Behavior</em>)
                dan dukungan hubungan (<em>Relationship Behavior</em>) sesuai kesiapan anggota tim.
              </p>
            </div>
            <Link
              href="/assessment"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              Mulai Assessment
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        {/* 4 Styles Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {stylesOrder.map(key => {
            const style = LEADERSHIP_STYLES[key];
            return (
              <div
                key={key}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:shadow-md"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold ${style.bgSoftClass} ${style.textClass}`}
                      >
                        {style.code}
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{style.title}</h3>
                        <p className="text-xs text-slate-500">{style.subtitle}</p>
                      </div>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${style.badgeClass}`}>
                      Tugas: {style.taskFocus} • Hubungan: {style.relationshipFocus}
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700">
                    <span className="font-bold text-slate-900">Kesiapan Pengikut: </span>
                    {style.followerReadiness}
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-600">
                    {style.characteristics}
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Kekuatan
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                      {style.strengths.map((s, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-600" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Tips Penerapan
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                      {style.developmentTips.map((t, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <ArrowRight size={13} className="mt-0.5 shrink-0 text-blue-600" />
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Layout>
  );
}
