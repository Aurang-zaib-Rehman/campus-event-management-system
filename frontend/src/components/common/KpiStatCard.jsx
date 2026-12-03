export default function KpiStatCard({
  label,
  value,
  subtitle = '',
  icon: Icon = null,
  tone = 'indigo',
  className = '',
}) {
  const toneStyles = {
    indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  }

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-600">{label}</p>
        {Icon ? (
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              toneStyles[tone] || toneStyles.indigo
            }`}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
          </span>
        ) : null}
      </div>

      <div className="mt-3">
        <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{value}</p>
        {subtitle ? <p className="mt-1 text-xs text-slate-500">{subtitle}</p> : null}
      </div>
    </div>
  )
}
