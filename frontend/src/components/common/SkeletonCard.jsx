function EventSkeleton() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden animate-pulse">
      <div className="aspect-video w-full bg-slate-200" />
      <div className="p-5 space-y-3">
        <div className="h-3 w-40 rounded bg-slate-200" />
        <div className="h-5 w-4/5 rounded bg-slate-200" />
        <div className="space-y-2 pt-1">
          <div className="h-3.5 w-3/5 rounded bg-slate-100" />
          <div className="h-3.5 w-1/2 rounded bg-slate-100" />
        </div>
      </div>
      <div className="border-t border-slate-200 bg-slate-50 px-5 py-3.5 flex items-center justify-between gap-4">
        <div className="flex-1 space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-slate-200" />
          <div className="h-3 w-28 rounded bg-slate-200" />
        </div>
        <div className="h-9 w-24 rounded-lg bg-slate-200" />
      </div>
    </div>
  )
}

function KpiSkeleton() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
      <div className="flex items-center justify-between">
        <div className="h-3.5 w-28 rounded bg-slate-200" />
        <div className="h-8 w-8 rounded-lg bg-slate-100" />
      </div>
      <div className="h-7 w-20 rounded bg-slate-200" />
      <div className="h-3 w-36 rounded bg-slate-100" />
    </div>
  )
}

function TableSkeleton({ rows = 5 }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden animate-pulse">
      <div className="h-11 bg-slate-100 border-b border-slate-200" />
      <div className="divide-y divide-slate-200">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 px-5 py-4">
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="h-4 w-24 rounded bg-slate-100" />
            <div className="hidden sm:block h-4 w-32 rounded bg-slate-100" />
            <div className="h-6 w-20 rounded-full bg-slate-200" />
          </div>
        ))}
      </div>
    </div>
  )
}

function PassSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 rounded-xl border border-slate-200 bg-white overflow-hidden animate-pulse">
      <div className="md:col-span-2 p-6 space-y-3">
        <div className="h-5 w-24 rounded-full bg-slate-200" />
        <div className="h-6 w-3/4 rounded bg-slate-200" />
        <div className="h-4 w-1/2 rounded bg-slate-100" />
        <div className="h-4 w-2/5 rounded bg-slate-100" />
      </div>
      <div className="md:col-span-1 border-t md:border-t-0 md:border-l border-dashed border-slate-200 bg-slate-50 p-6 flex flex-col items-center justify-center gap-3">
        <div className="h-32 w-32 rounded-lg bg-slate-200" />
        <div className="h-3.5 w-28 rounded bg-slate-200" />
      </div>
    </div>
  )
}

export default function SkeletonCard({ variant = 'event', count = 1 }) {
  if (variant === 'table') {
    return <TableSkeleton rows={count} />
  }

  const items = Array.from({ length: count })
  return (
    <>
      {items.map((_, index) => {
        if (variant === 'kpi') return <KpiSkeleton key={index} />
        if (variant === 'pass') return <PassSkeleton key={index} />
        return <EventSkeleton key={index} />
      })}
    </>
  )
}
