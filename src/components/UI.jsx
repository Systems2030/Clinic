export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-[var(--brand-primary-light)] text-[var(--brand-primary)] flex items-center justify-center mb-3.5">
          <Icon className="w-7 h-7" />
        </div>
      )}
      <h3 className="text-base font-bold text-[var(--text-primary)]">{title}</h3>
      {description && (
        <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-md leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageLoader({ label = 'جاري مزامنة البيانات...' }) {
  return (
    <div className="min-h-[260px] flex flex-col items-center justify-center gap-3 text-[var(--text-secondary)]">
      <div className="w-10 h-10 rounded-full border-4 border-[var(--border-color)] border-t-[var(--brand-primary)] animate-spin" />
      <p className="text-sm font-semibold">{label}</p>
    </div>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'teal' }) {
  const accentClasses = {
    teal: 'bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
    blue: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
    indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
  };

  return (
    <div className="clinic-card p-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-bold text-[var(--text-secondary)] truncate">{title}</p>
        <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-1 truncate">{value}</p>
        {subtitle && (
          <p className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5 truncate">{subtitle}</p>
        )}
      </div>
      {Icon && (
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${accentClasses[accent] || accentClasses.teal}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
