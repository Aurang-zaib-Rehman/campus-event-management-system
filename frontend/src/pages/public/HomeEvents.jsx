import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  HiOutlineCalendarDays,
  HiOutlineExclamationTriangle,
  HiOutlinePlus,
} from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import { getEvents } from '../../api/eventService'
import { useAuth } from '../../context/AuthContext'
import useDebounce from '../../hooks/useDebounce'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import Button from '../../components/common/Button'
import EmptyState from '../../components/common/EmptyState'
import SkeletonCard from '../../components/common/SkeletonCard'
import EventCard from '../../components/events/EventCard'
import EventFilters from '../../components/events/EventFilters'

export default function HomeEvents() {
  useDocumentTitle('Campus Events')

  const { isOrganizer, isAdmin } = useAuth()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [status, setStatus] = useState('all')
  const debouncedSearch = useDebounce(search, 300)

  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  const fetchFeed = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const response = await getEvents({
        search: debouncedSearch,
        category,
        status,
      })
      setEvents(response?.data?.events || [])
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to load campus events.')
      setErrorMsg(parsed.message)
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, category, status])

  useEffect(() => {
    fetchFeed()
  }, [fetchFeed])

  const hasActiveFilters =
    search.trim() !== '' || category !== 'All' || status !== 'all'

  const resetFilters = () => {
    setSearch('')
    setCategory('All')
    setStatus('all')
  }

  return (
    <div className="space-y-6">
      {/* Compact Utility Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Campus Events &amp; Workshops
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover departmental seminars, hands-on workshops, and hackathons with verified QR
            passes and official certificates.
          </p>
        </div>

        {isOrganizer || isAdmin ? (
          <Link to="/organizer" className="shrink-0">
            <Button variant="primary" leftIcon={HiOutlinePlus}>
              Manage Events
            </Button>
          </Link>
        ) : null}
      </div>

      {/* Unified Search & Filter Bar */}
      <EventFilters
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={setCategory}
        status={status}
        onStatusChange={setStatus}
        totalCount={loading ? null : events.length}
      />

      {/* Event Grid States */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <SkeletonCard variant="event" count={6} />
        </div>
      ) : errorMsg ? (
        <EmptyState
          icon={HiOutlineExclamationTriangle}
          title="Unable to load campus events"
          description={errorMsg}
          actionLabel="Try Again"
          onAction={fetchFeed}
        />
      ) : events.length === 0 ? (
        <EmptyState
          icon={HiOutlineCalendarDays}
          title={hasActiveFilters ? 'No matching events found' : 'No campus events published yet'}
          description={
            hasActiveFilters
              ? 'Try clearing your search keyword or adjusting the selected category and status filters.'
              : 'Upcoming workshops, seminars, and competitions published by university societies will appear here.'
          }
          actionLabel={hasActiveFilters ? 'Reset Filters' : ''}
          onAction={hasActiveFilters ? resetFilters : null}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => (
            <EventCard key={event.event_id} event={event} />
          ))}
        </div>
      )}
    </div>
  )
}
