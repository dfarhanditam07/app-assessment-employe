import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Layout from '@/components/Layout';
import {
  AlertTriangle,
  Copy,
  Download,
  Eye,
  FileUp,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { QuestionBankItem, QuestionOption, QuestionType } from '@/models/CBT';

type QuestionForm = Omit<QuestionBankItem, 'id' | 'created_by' | 'created_at' | 'updated_at'>;

interface ImportFailure {
  row: number;
  reason: string;
  preview: string;
}

const EMPTY_FORM: QuestionForm = {
  code: '',
  subject: '',
  category: 'Umum',
  topic: '',
  difficulty: 'sedang',
  type: 'multiple_choice',
  question_text: '',
  options: [
    { key: 'A', text: '' },
    { key: 'B', text: '' },
    { key: 'C', text: '' },
    { key: 'D', text: '' },
  ],
  correct_answer: '',
  explanation: '',
  points: 10,
  media_url: null,
  attachment_url: null,
  table_data: null,
  is_published: false,
};

const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: 'multiple_choice', label: 'Pilihan ganda' },
  { value: 'complex_multiple_choice', label: 'Pilihan ganda kompleks' },
  { value: 'true_false', label: 'Benar atau salah' },
  { value: 'essay', label: 'Essay' },
  { value: 'short_answer', label: 'Isian singkat' },
];

function answerKeys(answer: string | string[]) {
  return Array.isArray(answer) ? answer : answer ? [answer] : [];
}

function optionsForType(type: QuestionType, existing: QuestionOption[] = []) {
  if (type === 'essay' || type === 'short_answer') return [];
  if (type === 'true_false') {
    return [
      { key: 'BENAR', text: 'Benar', isCorrect: false },
      { key: 'SALAH', text: 'Salah', isCorrect: false },
    ];
  }
  if (existing.length) return existing;
  return ['A', 'B', 'C', 'D'].map(key => ({ key, text: '', isCorrect: false }));
}

export default function QuestionsPage() {
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [preview, setPreview] = useState<QuestionBankItem | null>(null);
  const [editing, setEditing] = useState<QuestionBankItem | null>(null);
  const [form, setForm] = useState<QuestionForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [tableText, setTableText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<{
    importedCount: number;
    failedRows: ImportFailure[];
  } | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const mediaInput = useRef<HTMLInputElement>(null);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (subject) params.set('subject', subject);
      if (difficulty) params.set('difficulty', difficulty);
      const response = await fetch(`/api/questions?${params.toString()}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Gagal memuat bank soal');
      setQuestions(body);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal memuat bank soal');
    } finally {
      setLoading(false);
    }
  }, [difficulty, search, subject]);

  useEffect(() => {
    const timer = window.setTimeout(loadQuestions, 250);
    return () => window.clearTimeout(timer);
  }, [loadQuestions]);

  const openNewQuestion = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, options: optionsForType('multiple_choice') });
    setMediaFile(null);
    setTableText('');
    setEditorOpen(true);
  };

  const openEditQuestion = (question: QuestionBankItem) => {
    const options = optionsForType(question.type, question.options || []);
    const correct = answerKeys(question.correct_answer);
    setEditing(question);
    setForm({
      ...EMPTY_FORM,
      ...question,
      options: options.map(option => ({ ...option, isCorrect: correct.includes(option.key) })),
    });
    setMediaFile(null);
    setTableText(JSON.stringify(question.table_data || [], null, 2));
    setEditorOpen(true);
  };

  const changeType = (type: QuestionType) => {
    setForm(current => ({
      ...current,
      type,
      options: optionsForType(type, current.type === type ? current.options : []),
      correct_answer: type === 'short_answer' ? '' : '',
    }));
  };

  const updateOption = (index: number, patch: Partial<QuestionOption>) => {
    setForm(current => ({
      ...current,
      options: current.options.map((option, optionIndex) =>
        optionIndex === index ? { ...option, ...patch } : option
      ),
    }));
  };

  const uploadMedia = async () => {
    if (!mediaFile) {
      return { mediaUrl: form.media_url || null, attachmentUrl: form.attachment_url || null };
    }
    const payload = new FormData();
    payload.append('file', mediaFile);
    const response = await fetch('/api/upload', { method: 'POST', body: payload });
    const body = await response.json();
    if (!response.ok) throw new Error(body.message || 'Gagal mengunggah media');
    return {
      mediaUrl: body.mimetype === 'application/pdf' ? form.media_url || null : body.url,
      attachmentUrl: body.mimetype === 'application/pdf' ? body.url : form.attachment_url || null,
    };
  };

  const saveQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { mediaUrl, attachmentUrl } = await uploadMedia();
      let tableData: string[][] | null = null;
      if (tableText.trim()) {
        const parsedTable: unknown = JSON.parse(tableText);
        if (
          !Array.isArray(parsedTable) ||
          parsedTable.some(row => !Array.isArray(row) || row.some(cell => typeof cell !== 'string'))
        ) {
          throw new Error('Tabel harus berupa JSON array dua dimensi yang berisi teks');
        }
        tableData = parsedTable as string[][];
      }
      const selectedAnswers = form.options.filter(option => option.isCorrect).map(o => o.key);
      const correctAnswer =
        form.type === 'complex_multiple_choice'
          ? selectedAnswers
          : form.type === 'multiple_choice' || form.type === 'true_false'
            ? selectedAnswers[0] || ''
            : form.correct_answer;
      const payload = {
        ...form,
        correct_answer: correctAnswer,
        options: form.options.filter(option => option.text.trim()),
        media_url: mediaUrl,
        attachment_url: attachmentUrl,
        table_data: tableData,
      };
      const response = await fetch(editing ? `/api/questions/${editing.id}` : '/api/questions', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Gagal menyimpan soal');
      setEditorOpen(false);
      setMediaFile(null);
      await loadQuestions();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal menyimpan soal');
    } finally {
      setSaving(false);
    }
  };

  const duplicateQuestion = async (question: QuestionBankItem) => {
    const response = await fetch(`/api/questions/${question.id}`, { method: 'POST' });
    const body = await response.json();
    if (!response.ok) {
      setError(body.message || 'Gagal menduplikasi soal');
      return;
    }
    await loadQuestions();
  };

  const deleteQuestion = async (question: QuestionBankItem) => {
    if (!window.confirm(`Hapus soal ${question.code}?`)) return;
    const response = await fetch(`/api/questions/${question.id}`, { method: 'DELETE' });
    const body = await response.json();
    if (!response.ok) {
      setError(body.message || 'Gagal menghapus soal');
      return;
    }
    await loadQuestions();
  };

  const importQuestions = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImporting(true);
    setImportReport(null);
    setError('');
    try {
      const payload = new FormData();
      payload.append('file', file);
      const response = await fetch('/api/questions/import', { method: 'POST', body: payload });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Gagal mengimpor soal');
      setImportReport({ importedCount: body.importedCount, failedRows: body.failedRows || [] });
      await loadQuestions();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Gagal mengimpor soal');
    } finally {
      setImporting(false);
    }
  };

  const allSubjects = [...new Set(questions.map(question => question.subject))];

  return (
    <Layout>
      <div className="space-y-5">
        <section className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 p-6 text-white shadow-lg sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">
              Manajemen konten
            </p>
            <h2 className="mt-1 text-2xl font-bold">Bank Soal</h2>
            <p className="mt-1 text-sm text-slate-300">
              Susun, tinjau, dan kelola soal yang siap digunakan dalam ujian.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewQuestion}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-blue-50"
          >
            <Plus size={17} /> Tambah soal
          </button>
        </section>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
            <button
              type="button"
              className="ml-auto"
              onClick={() => setError('')}
              aria-label="Tutup"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Cari soal, kode, topik..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <select
            value={subject}
            onChange={event => setSubject(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Semua mata pelajaran</option>
            {allSubjects.map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            value={difficulty}
            onChange={event => setDifficulty(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Semua kesulitan</option>
            <option value="mudah">Mudah</option>
            <option value="sedang">Sedang</option>
            <option value="sulit">Sulit</option>
          </select>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.location.assign('/api/questions/template')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <Download size={15} /> Template
            </button>
            <button
              type="button"
              onClick={() => importInput.current?.click()}
              disabled={importing}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {importing ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <FileUp size={15} />
              )}
              Import
            </button>
            <input
              ref={importInput}
              type="file"
              accept=".xlsx,.csv,.docx"
              className="hidden"
              onChange={importQuestions}
            />
          </div>
        </section>

        {importReport && (
          <section className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm dark:border-blue-900 dark:bg-blue-950/30">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-blue-950 dark:text-blue-100">
                Import selesai: {importReport.importedCount} soal berhasil,{' '}
                {importReport.failedRows.length} gagal.
              </p>
              <button type="button" onClick={() => setImportReport(null)} aria-label="Tutup">
                <X size={16} />
              </button>
            </div>
            {importReport.failedRows.length > 0 && (
              <div className="mt-3 max-h-56 overflow-auto rounded-lg border border-blue-200 bg-white dark:border-blue-900 dark:bg-slate-950">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr>
                      <th className="p-2">Baris</th>
                      <th className="p-2">Masalah</th>
                      <th className="p-2">Soal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importReport.failedRows.map((row, index) => (
                      <tr
                        key={`${row.row}-${index}`}
                        className="border-t border-slate-100 dark:border-slate-800"
                      >
                        <td className="p-2">{row.row}</td>
                        <td className="p-2">{row.reason}</td>
                        <td className="p-2">{row.preview}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">Semua soal</h3>
              <p className="mt-0.5 text-xs text-slate-500">{questions.length} soal ditemukan</p>
            </div>
            <span className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 sm:inline-flex">
              <Sparkles size={13} /> Generator AI ditunda
            </span>
          </div>
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
              <LoaderCircle size={18} className="animate-spin" /> Memuat bank soal...
            </div>
          ) : questions.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Belum ada soal yang sesuai filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950">
                  <tr>
                    <th className="px-5 py-3">Soal</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Tipe</th>
                    <th className="px-4 py-3">Kesulitan</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {questions.map(question => (
                    <tr
                      key={question.id}
                      className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="max-w-md px-5 py-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {question.question_text}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {question.code} · {question.subject}
                          {question.topic ? ` · ${question.topic}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                        {question.category}
                      </td>
                      <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                        {QUESTION_TYPES.find(type => type.value === question.type)?.label ||
                          question.type}
                      </td>
                      <td className="px-4 py-4 capitalize text-slate-600 dark:text-slate-300">
                        {question.difficulty}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${question.is_published ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
                        >
                          {question.is_published ? 'Terbit' : 'Draft'}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            title="Preview"
                            onClick={() => setPreview(question)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-slate-800"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            title="Duplikasi"
                            onClick={() => duplicateQuestion(question)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-slate-800"
                          >
                            <Copy size={16} />
                          </button>
                          <button
                            type="button"
                            title="Edit"
                            onClick={() => openEditQuestion(question)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-slate-800"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            title="Hapus"
                            onClick={() => deleteQuestion(question)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-slate-800"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {editorOpen && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6">
          <form
            onSubmit={saveQuestion}
            className="my-auto w-full max-w-3xl rounded-2xl bg-white shadow-2xl dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editing ? 'Edit soal' : 'Tambah soal'}
                </h2>
                <p className="text-xs text-slate-500">Lengkapi materi dan kunci jawaban.</p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Tutup"
                className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Mata pelajaran
                <input
                  required
                  maxLength={100}
                  value={form.subject}
                  onChange={e => setForm({ ...form, subject: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Kode soal (opsional)
                <input
                  maxLength={40}
                  value={form.code}
                  onChange={e => setForm({ ...form, code: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Kategori
                <input
                  maxLength={100}
                  value={form.category}
                  onChange={e => setForm({ ...form, category: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Topik
                <input
                  maxLength={120}
                  value={form.topic}
                  onChange={e => setForm({ ...form, topic: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tipe soal
                <select
                  value={form.type}
                  onChange={e => changeType(e.target.value as QuestionType)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                >
                  {QUESTION_TYPES.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Kesulitan
                  <select
                    value={form.difficulty}
                    onChange={e =>
                      setForm({ ...form, difficulty: e.target.value as QuestionForm['difficulty'] })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="mudah">Mudah</option>
                    <option value="sedang">Sedang</option>
                    <option value="sulit">Sulit</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Poin
                  <input
                    required
                    type="number"
                    min={1}
                    max={1000}
                    value={form.points}
                    onChange={e => setForm({ ...form, points: Number(e.target.value) })}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                  />
                </label>
              </div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2">
                Pertanyaan
                <textarea
                  required
                  maxLength={10000}
                  rows={4}
                  value={form.question_text}
                  onChange={e => setForm({ ...form, question_text: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              {form.options.length > 0 && (
                <fieldset className="space-y-2 sm:col-span-2">
                  <legend className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {form.type === 'complex_multiple_choice'
                      ? 'Opsi (pilih semua jawaban benar)'
                      : 'Opsi (pilih jawaban benar)'}
                  </legend>
                  {form.options.map((option, index) => (
                    <div key={option.key} className="flex items-center gap-2">
                      <input
                        type={form.type === 'complex_multiple_choice' ? 'checkbox' : 'radio'}
                        name="correctAnswer"
                        checked={Boolean(option.isCorrect)}
                        onChange={e =>
                          setForm(current => ({
                            ...current,
                            options: current.options.map((item, i) => ({
                              ...item,
                              isCorrect:
                                form.type === 'complex_multiple_choice'
                                  ? i === index
                                    ? e.target.checked
                                    : item.isCorrect
                                  : i === index,
                            })),
                          }))
                        }
                        aria-label={`Tandai ${option.key} benar`}
                      />
                      <span className="w-6 text-xs font-bold">{option.key}</span>
                      <input
                        required
                        value={option.text}
                        onChange={e => updateOption(index, { text: e.target.value })}
                        placeholder={`Teks opsi ${option.key}`}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  ))}
                </fieldset>
              )}
              {form.type === 'short_answer' && (
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2">
                  Kunci jawaban
                  <input
                    required
                    value={String(form.correct_answer)}
                    onChange={e => setForm({ ...form, correct_answer: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                  />
                </label>
              )}
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2">
                Pembahasan
                <textarea
                  rows={2}
                  maxLength={5000}
                  value={form.explanation}
                  onChange={e => setForm({ ...form, explanation: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 sm:col-span-2">
                Data tabel (opsional; JSON dua dimensi)
                <textarea
                  rows={3}
                  value={tableText}
                  onChange={event => setTableText(event.target.value)}
                  placeholder={'[["Kolom 1","Kolom 2"],["Nilai A","Nilai B"]]'}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-mono text-xs font-normal dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-slate-700">
                  <ImagePlus size={15} /> {mediaFile?.name || 'Tambah gambar / PDF (maks 5 MB)'}
                  <input
                    ref={mediaInput}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                    className="hidden"
                    onChange={e => setMediaFile(e.target.files?.[0] || null)}
                  />
                </label>
                {(form.media_url || form.attachment_url) && !mediaFile && (
                  <a
                    className="ml-3 text-xs text-blue-600 underline"
                    href={form.media_url || form.attachment_url || undefined}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Lihat lampiran saat ini
                  </a>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={e => setForm({ ...form, is_published: e.target.checked })}
                />{' '}
                Publikasikan agar dapat dipilih untuk ujian
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold dark:border-slate-700"
              >
                Batal
              </button>
              <button
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving && <LoaderCircle size={15} className="animate-spin" />}
                {saving ? 'Menyimpan...' : 'Simpan soal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm">
          <section className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-blue-600">
                  {preview.code} · {preview.subject} · {preview.difficulty}
                </p>
                <h2 className="mt-2 whitespace-pre-wrap text-lg font-bold text-slate-900 dark:text-white">
                  {preview.question_text}
                </h2>
              </div>
              <button type="button" onClick={() => setPreview(null)} aria-label="Tutup">
                <X size={18} />
              </button>
            </div>
            {preview.media_url && (
              <Image
                src={preview.media_url}
                alt="Media soal"
                width={640}
                height={360}
                unoptimized
                className="mt-4 max-h-64 rounded-xl object-contain"
              />
            )}
            {preview.attachment_url && (
              <a
                href={preview.attachment_url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-sm font-semibold text-blue-600 underline"
              >
                Buka lampiran
              </a>
            )}
            {preview.table_data && preview.table_data.length > 0 && (
              <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-sm">
                  <tbody>
                    {preview.table_data.map((row, rowIndex) => (
                      <tr
                        key={rowIndex}
                        className="border-b border-slate-100 last:border-0 dark:border-slate-800"
                      >
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex} className="px-3 py-2">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="mt-4 space-y-2">
              {(preview.options || []).map(option => (
                <div
                  key={option.key}
                  className={`rounded-lg border p-3 text-sm ${answerKeys(preview.correct_answer).includes(option.key) ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  <span className="mr-2 font-bold">{option.key}.</span>
                  {option.text}
                </div>
              ))}
            </div>
            {preview.type === 'short_answer' && (
              <p className="mt-4 text-sm">
                <b>Kunci:</b> {String(preview.correct_answer)}
              </p>
            )}
            {preview.explanation && (
              <div className="mt-4 rounded-xl bg-blue-50 p-4 text-sm text-blue-950 dark:bg-blue-950/30 dark:text-blue-100">
                <b>Pembahasan:</b> {preview.explanation}
              </div>
            )}
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-700"
            >
              Tutup preview
            </button>
          </section>
        </div>
      )}
    </Layout>
  );
}
