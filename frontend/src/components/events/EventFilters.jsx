import { HiOutlineMagnifyingGlass, HiOutlineXMark } from 'react-icons/hi2'
import { EVENT_CATEGORIES } from '../../api/eventService'

const STATUS_TABS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
]

export default function EventFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  status,
  onStatusChange,
  totalCount = null,
}) {
  const categories = ['All', ...EVENT_CATEGORIES]

  return (
    <section
      aria-label="Event search and filters"
      className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
            <HiOutlineMagnifyingGlass className="w-4 h-4" aria-hidden="true" />
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by event title, venue, or department..."
            aria-label="Search events"
            className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-800/15"
          />
          {search ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search query"
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700"
            >
              <HiOutlineXMark className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* Status Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Filter by event status"
          className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1 overflow-x-auto"
        >
          {STATUS_TABS.map((tab) => {
            const active = status === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStatusChange(tab.value)}
                className={[
                  'min-h-[36px] px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-800',
                  active
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent',
                ].join(' ')}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mb-1">
          {categories.map((cat) => {
            const active = category === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryChange(cat)}
                className={[
                  'min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-800',
                  active
                    ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900',
                ].join(' ')}
              >
                {cat}
              </button>
            )
          })}
        </div>

        {totalCount !== null ? (
          <p className="hidden sm:block shrink-0 text-xs text-slate-500 tabular-nums">
            {totalCount} {totalCount === 1 ? 'event' : 'events'}
          </p>
        ) : null}
      </div>
    </section>
  )
}
