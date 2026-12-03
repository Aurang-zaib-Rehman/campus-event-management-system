import { HiOutlineCheckBadge, HiOutlineCheckCircle } from 'react-icons/hi2'
import { formatDateTime } from '../../utils/formatters'
import Button from '../common/Button'
import StatusBadge from '../common/StatusBadge'

function formatMethod(method) {
  if (method === 'qr_scan') return 'QR Gate Scan'
  if (method === 'manual') return 'Manual Override'
  return 'Not checked in'
}

export default function AttendeeRosterList({
  attendees,
  busyRegId = null,
  disabled = false,
  onManualCheckIn,
}) {
  return (
    <div className="space-y-4">
      {/* Desktop Table */}
      <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left">
            <thead className="bg-slate-100">
              <tr>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Participant
                </th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Reg No
                </th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Department
                </th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Registered At
                </th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Check-In Method
                </th>
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Attendance
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {attendees.map((row) => {
                const isAttended = Number(row.is_attended) === 1
                const isBusy = busyRegId === row.reg_id

                return (
                  <tr key={row.reg_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{row.full_name}</p>
                      <p className="text-xs text-slate-500">{row.email}</p>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="inline-flex rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-800">
                        {row.reg_no || 'N/A'}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 text-slate-700">
                      {row.department || '—'}
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs text-slate-600 tabular-nums">
                      {formatDateTime(row.registered_at)}
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap text-xs text-slate-600">
                      <p className="font-medium text-slate-800">
                        {formatMethod(row.checkin_method)}
                      </p>
                      {isAttended && row.checked_in_at ? (
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {formatDateTime(row.checked_in_at)}
                        </p>
                      ) : null}
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      {isAttended ? (
                        <StatusBadge status="attended" label="Present" />
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={HiOutlineCheckCircle}
                          disabled={disabled}
                          isLoading={isBusy}
                          onClick={() => onManualCheckIn(row)}
                        >
                          Mark Present
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Stacked Gate Cards (44px+ one-tap toggle) */}
      <div className="md:hidden space-y-3">
        {attendees.map((row) => {
          const isAttended = Number(row.is_attended) === 1
          const isBusy = busyRegId === row.reg_id

          return (
            <article
              key={row.reg_id}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{row.full_name}</p>
                  <p className="text-xs text-slate-500 truncate">{row.email}</p>
                </div>
                <StatusBadge status={isAttended ? 'attended' : 'pending'} />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono font-medium text-slate-800">
                  {row.reg_no || 'N/A'}
                </span>
                <span>{row.department || 'No department'}</span>
              </div>

              {isAttended ? (
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <HiOutlineCheckBadge className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {formatMethod(row.checkin_method)}
                  </span>
                  <span className="font-mono tabular-nums">
                    {row.checked_in_at ? formatDateTime(row.checked_in_at) : ''}
                  </span>
                </div>
              ) : (
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  leftIcon={HiOutlineCheckCircle}
                  disabled={disabled}
                  isLoading={isBusy}
                  onClick={() => onManualCheckIn(row)}
                >
                  Mark Present
                </Button>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
