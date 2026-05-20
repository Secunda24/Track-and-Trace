import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Activity, AlertTriangle, Brain, ChevronRight, Clock,
  Database, FileSearch, FolderOpen, Layers, Link2, Network,
  Radio, Shield, Target, TrendingUp, Users, Zap
} from 'lucide-react'
import { api } from '../lib/api'
import { DashboardStats, FeedItem, Case } from '../types'
import { useNavigate } from 'react-router-dom'

const StatCard = ({ title, value, icon: Icon, trend, color, delay }: any) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.4 }}
    className="intel-card p-5"
  >
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs font-mono text-fbi-muted uppercase tracking-wider">{title}</p>
        <h3 className="text-2xl font-bold text-fbi-text mt-1">{value}</h3>
        {trend && (
          <div className="flex items-center gap-1 mt-1">
            <TrendingUp className="w-3 h-3 text-fbi-success" />
            <span className="text-xs text-fbi-success">{trend}</span>
          </div>
        )}
      </div>
      <div className={`p-2.5 rounded-lg bg-${color}/10 border border-${color}/30`}>
        <Icon className={`w-5 h-5 text-${color}`} />
      </div>
    </div>
  </motion.div>
)

const PriorityHeatMap = ({ cases }: { cases: Case[] }) => {
  const critical = cases.filter(c => c.priority === 'critical').length
  const high = cases.filter(c => c.priority === 'high').length
  const medium = cases.filter(c => c.priority === 'medium').length
  const low = cases.filter(c => c.priority === 'low').length
  const total = cases.length || 1

  return (
    <div className="intel-card p-5">
      <h3 className="text-sm font-semibold text-fbi-text mb-4 flex items-center gap-2">
        <Target className="w-4 h-4 text-fbi-accent" />
        Priority Heat Distribution
      </h3>
      <div className="space-y-3">
        {[
          { label: 'CRITICAL', count: critical, color: 'bg-fbi-danger', text: 'text-fbi-danger', pct: (critical/total)*100 },
          { label: 'HIGH', count: high, color: 'bg-fbi-warning', text: 'text-fbi-warning', pct: (high/total)*100 },
          { label: 'MEDIUM', count: medium, color: 'bg-fbi-accent', text: 'text-fbi-accent', pct: (medium/total)*100 },
          { label: 'LOW', count: low, color: 'bg-fbi-success', text: 'text-fbi-success', pct: (low/total)*100 },
        ].map((item) => (
          <div key={item.label}>
            <div className="flex justify-between text-xs mb-1">
              <span className={`font-mono ${item.text}`}>{item.label}</span>
              <span className="text-fbi-muted">{item.count} cases</span>
            </div>
            <div className="h-2 bg-fbi-dark rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${item.pct}%` }}
                transition={{ duration: 1, delay: 0.5 }}
                className={`h-full ${item.color} rounded-full`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const IntelligenceFeed = ({ items }: { items: FeedItem[] }) => {
  const navigate = useNavigate()

  const getIcon = (type: string) => {
    switch (type) {
      case 'CASE_CREATED': return <FolderOpen className="w-4 h-4" />
      case 'PRIORITY_ALERT': return <AlertTriangle className="w-4 h-4" />
      case 'LINKAGE_DETECTED': return <Link2 className="w-4 h-4" />
      default: return <Activity className="w-4 h-4" />
    }
  }

  const getColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'text-fbi-danger border-fbi-danger/30 bg-fbi-danger/10'
      case 'high': return 'text-fbi-warning border-fbi-warning/30 bg-fbi-warning/10'
      case 'medium': return 'text-fbi-accent border-fbi-accent/30 bg-fbi-accent/10'
      default: return 'text-fbi-muted border-fbi-border/30 bg-fbi-panel'
    }
  }

  return (
    <div className="intel-card">
      <div className="intel-card-header">
        <h3 className="text-sm font-semibold text-fbi-text flex items-center gap-2">
          <Radio className="w-4 h-4 text-fbi-accent animate-pulse" />
          Live Intelligence Feed
        </h3>
        <span className="text-xs font-mono text-fbi-muted">REAL-TIME</span>
      </div>
      <div className="max-h-[400px] overflow-y-auto">
        {items.map((item, i) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
            onClick={() => item.case_id && navigate(`/cases/${item.case_id}`)}
            className={`px-4 py-3 border-b border-fbi-border/50 flex items-start gap-3 cursor-pointer hover:bg-fbi-panel/80 transition-colors ${
              item.case_id ? 'cursor-pointer' : ''
            }`}
          >
            <div className={`p-1.5 rounded border ${getColor(item.priority)}`}>
              {getIcon(item.type)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-fbi-text truncate">{item.message}</p>
              <p className="text-xs text-fbi-muted font-mono mt-0.5">
                {new Date(item.timestamp).toLocaleTimeString()} · {item.type}
              </p>
            </div>
            {item.case_id && <ChevronRight className="w-4 h-4 text-fbi-muted flex-shrink-0" />}
          </motion.div>
        ))}
      </div>
    </div>
  )
}

const RecentCases = ({ cases }: { cases: Case[] }) => {
  const navigate = useNavigate()

  return (
    <div className="intel-card">
      <div className="intel-card-header">
        <h3 className="text-sm font-semibold text-fbi-text flex items-center gap-2">
          <FileSearch className="w-4 h-4 text-fbi-accent" />
          High Priority Cases
        </h3>
        <button
          onClick={() => navigate('/cases')}
          className="text-xs text-fbi-accent hover:text-fbi-text transition-colors"
        >
          View All
        </button>
      </div>
      <table className="intel-table">
        <thead>
          <tr>
            <th>Case #</th>
            <th>Subject</th>
            <th>Priority</th>
            <th>Score</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {cases.slice(0, 8).map((c) => (
            <tr
              key={c.id}
              onClick={() => navigate(`/cases/${c.id}`)}
              className="cursor-pointer"
            >
              <td className="font-mono text-fbi-accent">{c.case_number}</td>
              <td>{c.debtor_name}</td>
              <td>
                <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium priority-${c.priority}`}>
                  {c.priority.toUpperCase()}
                </span>
              </td>
              <td className="font-mono">{c.priority_score}%</td>
              <td>
                <span className={`inline-flex items-center gap-1.5 text-xs status-${c.status}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    c.status === 'active' ? 'bg-fbi-success' :
                    c.status === 'pending' ? 'bg-fbi-warning' :
                    c.status === 'cold' ? 'bg-fbi-muted' : 'bg-fbi-border'
                  }`} />
                  {c.status.toUpperCase()}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [cases, setCases] = useState<Case[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [s, f, c] = await Promise.all([
          api.getDashboardStats(),
          api.getIntelligenceFeed(15),
          api.getCases({ limit: 50 })
        ])
        setStats(s)
        setFeed(f)
        setCases(c)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex items-center gap-3 text-fbi-muted">
          <Activity className="w-5 h-5 animate-spin" />
          <span className="font-mono">INITIALIZING INTELLIGENCE SYSTEM...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-fbi-text flex items-center gap-3">
            <Shield className="w-7 h-7 text-fbi-accent" />
            Intelligence Dashboard
          </h1>
          <p className="text-sm text-fbi-muted mt-1 font-mono">
            Real-time situational awareness · {stats?.total_cases || 0} active records
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-fbi-success/10 border border-fbi-success/30">
          <Zap className="w-3 h-3 text-fbi-success" />
          <span className="text-xs text-fbi-success font-mono">SYSTEM ONLINE</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Cases" value={stats?.total_cases || 0} icon={Database} color="fbi-accent" delay={0} />
        <StatCard title="Active Investigations" value={stats?.active_cases || 0} icon={Activity} trend="+12% this week" color="fbi-success" delay={0.1} />
        <StatCard title="Critical Alerts" value={stats?.critical_cases || 0} icon={AlertTriangle} color="fbi-danger" delay={0.2} />
        <StatCard title="Entity Links" value={stats?.total_relationships || 0} icon={Network} trend="+8 new today" color="fbi-warning" delay={0.3} />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Cases & Heat Map */}
        <div className="lg:col-span-2 space-y-6">
          <RecentCases cases={cases.filter(c => ['critical', 'high'].includes(c.priority))} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <PriorityHeatMap cases={cases} />

            <div className="intel-card p-5">
              <h3 className="text-sm font-semibold text-fbi-text mb-4 flex items-center gap-2">
                <Brain className="w-4 h-4 text-fbi-accent" />
                System Metrics
              </h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-fbi-muted">Resolution Rate</span>
                    <span className="text-fbi-success font-mono">{stats?.avg_resolution_rate || 0}%</span>
                  </div>
                  <div className="h-1.5 bg-fbi-dark rounded-full overflow-hidden">
                    <div className="h-full bg-fbi-success rounded-full" style={{ width: `${stats?.avg_resolution_rate || 0}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-fbi-muted">Data Completeness</span>
                    <span className="text-fbi-accent font-mono">{Math.round(cases.reduce((a, c) => a + c.data_completeness, 0) / (cases.length || 1))}%</span>
                  </div>
                  <div className="h-1.5 bg-fbi-dark rounded-full overflow-hidden">
                    <div className="h-full bg-fbi-accent rounded-full" style={{ width: `${Math.round(cases.reduce((a, c) => a + c.data_completeness, 0) / (cases.length || 1))}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-fbi-muted">Match Confidence</span>
                    <span className="text-fbi-warning font-mono">{Math.round(cases.reduce((a, c) => a + c.match_confidence, 0) / (cases.length || 1))}%</span>
                  </div>
                  <div className="h-1.5 bg-fbi-dark rounded-full overflow-hidden">
                    <div className="h-full bg-fbi-warning rounded-full" style={{ width: `${Math.round(cases.reduce((a, c) => a + c.match_confidence, 0) / (cases.length || 1))}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-fbi-muted">Cases This Month</span>
                    <span className="text-fbi-accent font-mono">{stats?.cases_this_month || 0}</span>
                  </div>
                  <div className="h-1.5 bg-fbi-dark rounded-full overflow-hidden">
                    <div className="h-full bg-fbi-accent rounded-full" style={{ width: `${Math.min((stats?.cases_this_month || 0) / 50 * 100, 100)}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Feed */}
        <div className="space-y-6">
          <IntelligenceFeed items={feed} />

          <div className="intel-card p-5">
            <h3 className="text-sm font-semibold text-fbi-text mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-fbi-accent" />
              System Status
            </h3>
            <div className="space-y-2">
              {[
                { label: 'Database', status: 'ONLINE', color: 'text-fbi-success' },
                { label: 'Graph Engine', status: 'ONLINE', color: 'text-fbi-success' },
                { label: 'AI Module', status: 'ACTIVE', color: 'text-fbi-accent' },
                { label: 'OSINT Feed', status: 'STANDBY', color: 'text-fbi-warning' },
              ].map((sys) => (
                <div key={sys.label} className="flex items-center justify-between py-1.5 border-b border-fbi-border/30 last:border-0">
                  <span className="text-xs text-fbi-muted">{sys.label}</span>
                  <span className={`text-xs font-mono ${sys.color}`}>{sys.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
