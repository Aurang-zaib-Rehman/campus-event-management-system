/**
 * Format YYYY-MM-DD into concise institutional date strings (e.g., "THU, 18 DEC 2026").
 */
export function formatEventDate(dateStr, includeYear = false) {
  if (!dateStr) return 'TBD'
  const parts = String(dateStr).split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr

  const date = new Date(parts[0], parts[1] - 1, parts[2])
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  })
}

/**
 * Format HH:MM(:SS) into 12-hour clock (e.g., "10:00 AM").
 */
export function formatClockTime(timeStr) {
  if (!timeStr) return ''
  const [hStr, mStr] = String(timeStr).split(':')
  const hours = Number(hStr)
  const minutes = Number(mStr)
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return timeStr

  const period = hours >= 12 ? 'PM' : 'AM'
  const displayHour = hours % 12 === 0 ? 12 : hours % 12
  return `${String(displayHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`
}

export function formatTimeRange(startTime, endTime) {
  const start = formatClockTime(startTime)
  const end = formatClockTime(endTime)
  if (!start && !end) return 'Time TBD'
  if (!end) return start
  return `${start} – ${end}`
}

/**
 * Format MySQL DATETIME ("YYYY-MM-DD HH:MM:SS") for display.
 */
export function formatDateTime(dateTimeStr) {
  if (!dateTimeStr) return 'N/A'
  const normalized = String(dateTimeStr).replace(' ', 'T')
  const dt = new Date(normalized)
  if (Number.isNaN(dt.getTime())) return dateTimeStr

  return dt.toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Convert MySQL DATETIME ("YYYY-MM-DD HH:MM:SS") to <input type="datetime-local"> value ("YYYY-MM-DDTHH:MM").
 */
export function toDateTimeLocalValue(dateTimeStr) {
  if (!dateTimeStr) return ''
  const normalized = String(dateTimeStr).replace(' ', 'T')
  return normalized.slice(0, 16)
}

/**
 * Convert MySQL TIME ("HH:MM:SS") to <input type="time"> value ("HH:MM").
 */
export function toTimeInputValue(timeStr) {
  if (!timeStr) return ''
  return String(timeStr).slice(0, 5)
}
