export default function Footer() {
  return (
    <footer className="border-t border-slate-200/80 bg-white px-6 py-4 text-xs text-slate-500 transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 sm:flex-row">
        <p>
          © {new Date().getFullYear()}{' '}
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            PT. Surveyor Indonesia
          </span>{' '}
          — CBT & Leadership Assessment Platform
        </p>
        <p className="text-slate-400 dark:text-slate-500">Enterprise Evaluation Suite</p>
      </div>
    </footer>
  );
}
