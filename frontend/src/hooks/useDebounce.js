import { useEffect, useState } from 'react'

/**
 * Debounce rapidly changing input values (default 300ms per AGENT.md).
 */
export default function useDebounce(value, delayMs = 300) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value)
    }, delayMs)

    return () => window.clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}
