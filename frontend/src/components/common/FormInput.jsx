import { useId } from 'react'
import { HiOutlineExclamationCircle } from 'react-icons/hi2'

export default function FormInput({
  id,
  name,
  label,
  as = 'input',
  type = 'text',
  value,
  onChange,
  placeholder,
  error = '',
  helperText = '',
  required = false,
  disabled = false,
  mono = false,
  icon: Icon = null,
  options = [],
  rows = 4,
  className = '',
  inputClassName = '',
  children,
  ...rest
}) {
  const generatedId = useId()
  const fieldId = id || name || generatedId
  const errorId = `${fieldId}-error`
  const helperId = `${fieldId}-helper`
  const hasError = Boolean(error)

  const baseControlClasses = [
    'w-full rounded-lg border bg-white text-sm text-slate-900 placeholder:text-slate-400 transition-colors',
    'focus:outline-none focus:ring-2 focus:ring-offset-0',
    'disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed',
    as === 'textarea' ? 'py-2.5 px-3.5 min-h-[96px]' : 'min-h-[44px] py-2.5 pr-3.5',
    Icon && as !== 'textarea' ? 'pl-10' : 'pl-3.5',
    mono ? 'font-mono tracking-tight' : 'font-sans',
    hasError
      ? 'border-rose-300 focus:border-rose-600 focus:ring-rose-600/15'
      : 'border-slate-200 hover:border-slate-300 focus:border-indigo-800 focus:ring-indigo-800/15',
    inputClassName,
  ]
    .filter(Boolean)
    .join(' ')

  const describedBy = hasError ? errorId : helperText ? helperId : undefined

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label ? (
        <label htmlFor={fieldId} className="block text-sm font-medium text-slate-900">
          {label}
          {required ? (
            <span className="ml-0.5 text-rose-600" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div className="relative">
        {Icon && as !== 'textarea' ? (
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Icon className="w-4 h-4" aria-hidden="true" />
          </span>
        ) : null}

        {as === 'textarea' ? (
          <textarea
            id={fieldId}
            name={name}
            rows={rows}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            aria-invalid={hasError}
            aria-describedby={describedBy}
            className={baseControlClasses}
            {...rest}
          />
        ) : as === 'select' ? (
          <select
            id={fieldId}
            name={name}
            value={value}
            onChange={onChange}
            required={required}
            disabled={disabled}
            aria-invalid={hasError}
            aria-describedby={describedBy}
            className={baseControlClasses}
            {...rest}
          >
            {options.length > 0
              ? options.map((opt) =>
                  typeof opt === 'string' ? (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ) : (
                    <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                      {opt.label}
                    </option>
                  )
                )
              : children}
          </select>
        ) : (
          <input
            id={fieldId}
            name={name}
            type={type}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            aria-invalid={hasError}
            aria-describedby={describedBy}
            className={baseControlClasses}
            {...rest}
          />
        )}
      </div>

      {hasError ? (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-xs text-rose-700">
          <HiOutlineExclamationCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-slate-500">
          {helperText}
        </p>
      ) : null}
    </div>
  )
}
