import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertTriangle, ArrowUpDown, ChevronDown, Filter, FolderOpen,
  Plus, Search, Shield, SlidersHorizontal, Trash2, X
} from 'lucide-react'
import { api } from '../lib/api'
import { Case } from '../types'

export default function Cases() {
  const [cases, setCases] = useState<Case[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [sortField, setSortField] = useState('priority_score')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const navigate = useNavigate()

  useEffect(() => {
    loadCases()
  }, [statusFilter, priorityFilter, search])

  const loadCases = async () => {
    setLoading(true)
    try {
      const data = await api.getCases({
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        search: search || undefined,
        limit: 100
      })
      setCases(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const sortedCases = [...cases].sort((a, b) => {
    const aVal = a[sortField as keyof Case] as number
    const bVal = b[sortField as keyof Case] as number
    return sortDir === 'asc' ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1)
  })

  const toggleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDir('desc')
    }
  }

  const getPriorityClass = (p: string) => `priority-${p}`
  const getStatusClass = (s: string) => `status-${s}`

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-fbi-text flex items-center gap-3">
            <FolderOpen className="w-7 h-7 text-fbi-accent" />
            Case Management
          </h1>
          <p className="text-sm text-fbi-muted mt-1 font-mono">
            {cases.length} records in database
          </p>
        </div>
        <button className="intel-btn-primary">
          <Plus className="w-4 h-4" />
          New Case
        </button>
      </div>

      {/* Filters */}
      <div className="intel-card p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-fbi-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or case number..."
              className="intel-input w-full pl-10"
            />
          </div>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`intel-btn ${showFilters ? 'bg-fbi-accent/10 text-fbi-accent' : 'intel-btn-ghost'}`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {(statusFilter || priorityFilter) && (
              <span className="w-2 h-2 rounded-full bg-fbi-accent" />
            )}
          </button>
        </div>

        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            className="flex items-center gap-3 mt-3 pt-3 border-t border-fbi-border"
          >
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="intel-input"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="cold">Cold</option>
              <option value="closed">Closed</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="intel-input"
            >
              <option value="">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            {(statusFilter || priorityFilter) && (
              <button
                onClick={() => { setStatusFilter(''); setPriorityFilter('') }}
                className="intel-btn-ghost text-fbi-danger"
              >
                <X className="w-4 h-4" />
                Clear
              </button>
            )}
          </motion.div>
        )}
      </div>

      {/* Table */}
      <div className="intel-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="intel-table">
            <thead>
              <tr>
                <th className="cursor-pointer" onClick={() => toggleSort('case_number')}>
                  <div className="flex items-center gap-1">
                    Case #
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="cursor-pointer" onClick={() => toggleSort('debtor_name')}>
                  <div className="flex items-center gap-1">
                    Subject
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="cursor-pointer" onClick={() => toggleSort('priority_score')}>
                  <div className="flex items-center gap-1">
                    Priority Score
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th>Priority</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="flex items-center justify-center gap-2 text-fbi-muted">
                      <div className="w-4 h-4 border-2 border-fbi-accent border-t-transparent rounded-full animate-spin" />
                      Loading cases...
                    </div>
                  </td>
                </tr>
              ) : sortedCases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-fbi-muted">
                    No cases found matching criteria
                  </td>
                </tr>
              ) : (
                sortedCases.map((c, i) => (
                  <motion.tr
                    key={c.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.02 }}
                    onClick={() => navigate(`/cases/${c.id}`)}
                    className="cursor-pointer group"
                  >
                    <td className="font-mono text-fbi-accent">{c.case_number}</td>
                    <td className="font-medium">{c.debtor_name}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-fbi-dark rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              c.priority_score >= 75 ? 'bg-fbi-danger' :
                              c.priority_score >= 55 ? 'bg-fbi-warning' :
                              c.priority_score >= 30 ? 'bg-fbi-accent' : 'bg-fbi-success'
                            }`}
                            style={{ width: `${c.priority_score}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs">{c.priority_score}%</span>
                      </div>
                    </td>
                    <td>
                      <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${getPriorityClass(c.priority)}`}>
                        {c.priority === 'critical' && <AlertTriangle className="w-3 h-3 mr-1" />}
                        {c.priority.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <span className={`inline-flex items-center gap-1.5 text-xs ${getStatusClass(c.status)}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          c.status === 'active' ? 'bg-fbi-success' :
                          c.status === 'pending' ? 'bg-fbi-warning' :
                          c.status === 'cold' ? 'bg-fbi-muted' : 'bg-fbi-border'
                        }`} />
                        {c.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="text-xs text-fbi-muted">
                      {new Date(c.created_at).toLocaleDateString()}
                    </td>
                    <td>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate(`/cases/${c.id}`)
                        }}
                        className="p-1.5 rounded text-fbi-muted hover:text-fbi-accent hover:bg-fbi-accent/10 transition-all"
                      >
                        <Shield className="w-4 h-4" />
                      </button>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
