export default function Loading() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-3">
        <div className="size-10 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600 dark:border-slate-800 dark:border-t-brand-400" />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-300">جارٍ التحميل...</p>
      </div>
    </div>
  );
}
