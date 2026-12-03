import { Link } from 'react-router-dom'
import { HiOutlineInbox } from 'react-icons/hi2'
import Button from './Button'

export default function EmptyState({
  icon: Icon = HiOutlineInbox,
  title = 'Nothing here yet',
  description = '',
  actionLabel = '',
  onAction = null,
  actionTo = '',
  className = '',
}) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white px-6 py-12 text-center flex flex-col items-center justify-center ${className}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>

      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>

      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-slate-600">{description}</p>
      ) : null}

      {actionLabel && actionTo ? (
        <Link to={actionTo} className="mt-5 inline-flex">
          <Button variant="primary">{actionLabel}</Button>
        </Link>
      ) : actionLabel && onAction ? (
        <div className="mt-5">
          <Button variant="primary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
