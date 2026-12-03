import {
  HiOutlineArrowUpCircle,
  HiOutlineCheckCircle,
  HiOutlineMagnifyingGlass,
  HiOutlineNoSymbol,
  HiOutlineUsers,
} from 'react-icons/hi2'
import Button from '../common/Button'
import EmptyState from '../common/EmptyState'
import SkeletonCard from '../common/SkeletonCard'
import StatusBadge from '../common/StatusBadge'

const ROLE_FILTERS = [
  { value: 'all', label: 'All Roles' },
  { value: 'participant', label: 'Participants' },
  { value: 'organizer', label: 'Organizers' },
  { value: 'admin', label: 'Admins' },
]

export default function UserGovernanceTable({
  users,
  loading,
  currentAdminId,
  search,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
  busyUserId,
  onUpdateUser,
}) {
  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
            <HiOutlineMagnifyingGlass className="w-4 h-4" aria-hidden="true" />
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by name, email, registration number, or department..."
            aria-label="Search campus users"
            className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-800/15"
          />
        </div>

        <div
          role="tablist"
          aria-label="Filter users by role"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 overflow-x-auto"
        >
          {ROLE_FILTERS.map((tab) => {
            const active = roleFilter === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onRoleFilterChange(tab.value)}
                className={[
                  'min-h-[36px] px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors',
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

      {loading ? (
        <SkeletonCard variant="table" count={5} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={HiOutlineUsers}
          title="No matching users found"
          description="Try adjusting your role filter or clearing the search keyword."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left">
              <thead className="bg-slate-100">
                <tr>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    User
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Reg No / Dept
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Role
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Status
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Governance Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {users.map((u) => {
                  const isSelf = Number(u.user_id) === Number(currentAdminId)
                  const isBusy = busyUserId === u.user_id
                  const isActive = Number(u.is_active) === 1

                  return (
                    <tr key={u.user_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {u.full_name}
                          {isSelf ? (
                            <span className="ml-2 text-xs font-normal text-slate-500">(You)</span>
                          ) : null}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>

                      <td className="px-5 py-3.5">
                        {u.reg_no ? (
                          <span className="inline-flex rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-800">
                            {u.reg_no}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                        <p className="mt-0.5 text-xs text-slate-600">{u.department || '—'}</p>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusBadge status={u.role} />
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusBadge status={isActive ? 'active' : 'suspended'} />
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        {isSelf ? (
                          <span className="text-xs text-slate-400">Protected session</span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {u.role === 'participant' ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                leftIcon={HiOutlineArrowUpCircle}
                                isLoading={isBusy}
                                onClick={() => onUpdateUser(u, { role: 'organizer' })}
                              >
                                Promote to Organizer
                              </Button>
                            ) : u.role === 'organizer' ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                isLoading={isBusy}
                                onClick={() => onUpdateUser(u, { role: 'participant' })}
                              >
                                Set Participant
                              </Button>
                            ) : null}

                            <Button
                              variant="ghost"
                              size="sm"
                              leftIcon={isActive ? HiOutlineNoSymbol : HiOutlineCheckCircle}
                              disabled={isBusy}
                              className={
                                isActive
                                  ? 'text-rose-700 hover:bg-rose-50 hover:text-rose-800'
                                  : 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'
                              }
                              onClick={() => onUpdateUser(u, { is_active: isActive ? 0 : 1 })}
                            >
                              {isActive ? 'Suspend' : 'Activate'}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
