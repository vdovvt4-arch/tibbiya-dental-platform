export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8" aria-busy="true" aria-label="جارٍ التحميل">
      {/* هيكل رأس الصفحة */}
      <div className="h-44 animate-pulse rounded-3xl bg-slate-200/80 dark:bg-slate-800/70" />

      {/* هيكل مؤشرات الأداء */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-2xl border border-slate-200/60 bg-slate-100/90 dark:border-slate-800 dark:bg-slate-900/60"
          />
        ))}
      </div>

      {/* هيكل بطاقات المحتوى */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-3xl border border-slate-200/60 bg-white dark:border-slate-800 dark:bg-slate-900/60"
          >
            <div className="h-24 animate-pulse bg-slate-200/80 dark:bg-slate-800" />
            <div className="space-y-3 p-5">
              <div className="h-5 w-3/4 animate-pulse rounded-lg bg-slate-200/80 dark:bg-slate-800" />
              <div className="h-3.5 w-1/2 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/60" />
              <div className="h-9 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
