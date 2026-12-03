import { Link } from 'react-router-dom'
import {
  HiOutlineAcademicCap,
  HiOutlineArrowRight,
  HiOutlineBuildingOffice2,
  HiOutlineCheckCircle,
  HiOutlineMapPin,
} from 'react-icons/hi2'
import { formatEventDate, formatTimeRange } from '../../utils/formatters'
import Button from '../common/Button'
import StatusBadge from '../common/StatusBadge'

export default function EventCard({ event }) {
  const registered = Number(event.registered_count || 0)
  const maxSeats = Math.max(1, Number(event.max_seats || 1))
  const seatsLeft = Math.max(0, Number(event.seats_left ?? maxSeats - registered))
  const fillPercent = Math.min(100, Math.round((registered / maxSeats) * 100))
  const isFull = seatsLeft === 0
  const isLowSeats = !isFull && seatsLeft / maxSeats < 0.1
  const isRegistered = Boolean(event.user_registration)
  const isClosed = event.status === 'cancelled' || event.status === 'completed'

  const barColor = isFull
    ? 'bg-rose-600'
    : isLowSeats
      ? 'bg-amber-500'
      : 'bg-indigo-800'

  let ctaLabel = 'Register'
  let ctaVariant = 'primary'
  let CtaIcon = HiOutlineArrowRight

  if (isRegistered) {
    ctaLabel = 'Registered'
    ctaVariant = 'secondary'
    CtaIcon = HiOutlineCheckCircle
  } else if (isClosed) {
    ctaLabel = 'View Details'
    ctaVariant = 'secondary'
    CtaIcon = null
  } else if (isFull) {
    ctaLabel = 'Full'
    ctaVariant = 'secondary'
    CtaIcon = null
  }

  return (
    <article className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-slate-300 transition-colors flex flex-col">
      {/* 16:9 Banner Header */}
      <Link
        to={`/events/${event.event_id}`}
        className="relative aspect-video w-full bg-slate-100 border-b border-slate-200 overflow-hidden block group"
      >
        {event.banner_url ? (
          <img
            src={event.banner_url}
            alt={event.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="h-full w-full relative bg-slate-100 flex flex-col justify-between p-5 select-none">
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-45"
              style={{
                backgroundImage:
                  'radial-gradient(#cbd5e1 1px, transparent 1px)',
                backgroundSize: '18px 18px',
              }}
            />
            <div className="relative z-10 flex justify-end">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-indigo-800">
                <HiOutlineAcademicCap className="w-5 h-5" aria-hidden="true" />
              </span>
            </div>
            <div className="relative z-10">
              <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                {event.organizer_department || 'Campus Society'}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800 line-clamp-1">
                {event.category}
              </p>
            </div>
          </div>
        )}

        <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/95 px-2.5 py-0.5 text-xs font-medium text-slate-800">
            {event.category}
          </span>
          <StatusBadge status={event.status} />
        </div>
      </Link>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col">
        <p className="text-xs font-medium text-indigo-800 uppercase tracking-wide tabular-nums">
          {formatEventDate(event.event_date)} &bull; {formatTimeRange(event.start_time, event.end_time)}
        </p>

        <h3 className="mt-1.5 text-lg font-semibold text-slate-900 line-clamp-2 leading-snug">
          <Link
            to={`/events/${event.event_id}`}
            className="hover:text-indigo-800 transition-colors focus-visible:outline-none focus-visible:underline"
          >
            {event.title}
          </Link>
        </h3>

        <div className="mt-3 space-y-1.5 text-sm text-slate-600">
          <p className="flex items-center gap-2 min-w-0">
            <HiOutlineMapPin className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">{event.venue}</span>
          </p>
          <p className="flex items-center gap-2 min-w-0">
            <HiOutlineBuildingOffice2
              className="w-4 h-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span className="truncate">
              {event.organizer_department || event.organizer_name}
            </span>
          </p>
        </div>
      </div>

      {/* Card Footer */}
      <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${barColor}`}
              style={{ width: `${fillPercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-slate-900">{registered}</span> / {maxSeats} seats filled
          </p>
        </div>

        <Link to={`/events/${event.event_id}`} className="shrink-0">
          <Button
            variant={ctaVariant}
            size="sm"
            leftIcon={isRegistered ? CtaIcon : null}
            rightIcon={!isRegistered ? CtaIcon : null}
          >
            {ctaLabel}
          </Button>
        </Link>
      </div>
    </article>
  )
}
