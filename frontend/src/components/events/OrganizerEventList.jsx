import { Link } from 'react-router-dom'
import {
  HiOutlinePencilSquare,
  HiOutlinePlayCircle,
  HiOutlineQrCode,
  HiOutlineXCircle,
} from 'react-icons/hi2'
import { formatEventDate, formatTimeRange } from '../../utils/formatters'
import Button from '../common/Button'
import StatusBadge from '../common/StatusBadge'

export default function OrganizerEventList({
  events,
  busyEventId = null,
  onEdit,
  onStartCheckIn,
  onRequestCancel,
}) {
  return (
    <div className="space-y-4">
      {/* Desktop Data Table */}
      <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left">
            <thead className="bg-slate-100">
              <tr>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Event
                </th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Schedule
                </th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Attendance / Seats
                </th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Status
                </th>
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {events.map((event) => {
                const isBusy = busyEventId === event.event_id
                const isEditable = event.status === 'upcoming' || event.status === 'ongoing'

                return (
                  <tr key={event.event_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 max-w-xs">
                      <Link
                        to={`/events/${event.event_id}`}
                        className="font-semibold text-slate-900 hover:text-indigo-800 line-clamp-1"
                      >
                        {event.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {event.category} &bull; {event.venue}
                      </p>
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap tabular-nums">
                      <p className="font-medium text-slate-900">
                        {formatEventDate(event.event_date, true)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatTimeRange(event.start_time, event.end_time)}
                      </p>
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap tabular-nums">
                      <p className="font-medium text-slate-900">
                        {event.registered_count} / {event.max_seats} booked
                      </p>
                      <p className="text-xs text-slate-500">
                        {event.attended_count} checked in
                      </p>
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap">
                      <StatusBadge status={event.status} />
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Link to={`/organizer/events/${event.event_id}`}>
                          <Button variant="primary" size="sm" leftIcon={HiOutlineQrCode}>
                            Roster &amp; Scanner
                          </Button>
                        </Link>

                        {event.status === 'upcoming' ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={HiOutlinePlayCircle}
                            isLoading={isBusy}
                            onClick={() => onStartCheckIn(event)}
                          >
                            Start Check-In
                          </Button>
                        ) : null}

                        {isEditable ? (
                          <>
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={HiOutlinePencilSquare}
                              disabled={isBusy}
                              onClick={() => onEdit(event)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              leftIcon={HiOutlineXCircle}
                              disabled={isBusy}
                              className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                              onClick={() => onRequestCancel(event)}
                            >
                              Cancel
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Stacked Event Cards */}
      <div className="md:hidden space-y-3">
        {events.map((event) => {
          const isBusy = busyEventId === event.event_id
          const isEditable = event.status === 'upcoming' || event.status === 'ongoing'

          return (
            <article
              key={event.event_id}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    to={`/events/${event.event_id}`}
                    className="text-sm font-semibold text-slate-900 hover:text-indigo-800"
                  >
                    {event.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {event.category} &bull; {event.venue}
                  </p>
                </div>
                <StatusBadge status={event.status} />
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs tabular-nums">
                <div>
                  <p className="text-slate-500">Schedule</p>
                  <p className="font-medium text-slate-900">{formatEventDate(event.event_date)}</p>
                  <p className="text-slate-600">
                    {formatTimeRange(event.start_time, event.end_time)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Seats &amp; Check-In</p>
                  <p className="font-medium text-slate-900">
                    {event.registered_count} / {event.max_seats} booked
                  </p>
                  <p className="text-slate-600">{event.attended_count} checked in</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <Link to={`/organizer/events/${event.event_id}`} className="flex-1 min-w-[160px]">
                  <Button variant="primary" size="sm" fullWidth leftIcon={HiOutlineQrCode}>
                    Roster &amp; Scanner
                  </Button>
                </Link>

                {event.status === 'upcoming' ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={HiOutlinePlayCircle}
                    isLoading={isBusy}
                    onClick={() => onStartCheckIn(event)}
                  >
                    Start Check-In
                  </Button>
                ) : null}

                {isEditable ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={HiOutlinePencilSquare}
                      disabled={isBusy}
                      onClick={() => onEdit(event)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={HiOutlineXCircle}
                      disabled={isBusy}
                      className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                      onClick={() => onRequestCancel(event)}
                    >
                      Cancel
                    </Button>
                  </>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
