import {
  HiOutlineCalendar,
  HiOutlineCheckBadge,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineNoSymbol,
  HiOutlineShieldCheck,
  HiOutlineSignal,
  HiOutlineTicket,
  HiOutlineUser,
  HiOutlineXCircle,
} from 'react-icons/hi2'

const STATUS_MAP = {
  upcoming: {
    label: 'Upcoming',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Icon: HiOutlineCalendar,
  },
  ongoing: {
    label: 'Ongoing',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: HiOutlineSignal,
  },
  completed: {
    label: 'Completed',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: HiOutlineCheckCircle,
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
    Icon: HiOutlineXCircle,
  },
  valid: {
    label: 'Valid',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: HiOutlineShieldCheck,
  },
  revoked: {
    label: 'Revoked',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
    Icon: HiOutlineNoSymbol,
  },
  attended: {
    label: 'Checked In',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: HiOutlineCheckBadge,
  },
  registered: {
    label: 'Registered',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Icon: HiOutlineTicket,
  },
  pending: {
    label: 'Pending',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: HiOutlineClock,
  },
  full: {
    label: 'Sold Out',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
    Icon: HiOutlineXCircle,
  },
  active: {
    label: 'Active',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: HiOutlineCheckCircle,
  },
  suspended: {
    label: 'Suspended',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
    Icon: HiOutlineNoSymbol,
  },
  admin: {
    label: 'Super Admin',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Icon: HiOutlineShieldCheck,
  },
  organizer: {
    label: 'Organizer',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: HiOutlineCalendar,
  },
  participant: {
    label: 'Participant',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: HiOutlineUser,
  },
}

export default function StatusBadge({
  status,
  label = null,
  showIcon = true,
  className = '',
}) {
  const key = String(status || '').toLowerCase()
  const config = STATUS_MAP[key] || {
    label: label || status || 'Unknown',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: null,
  }

  const Icon = showIcon ? config.Icon : null

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        config.classes,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {Icon ? <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : null}
      <span>{label || config.label}</span>
    </span>
  )
}
