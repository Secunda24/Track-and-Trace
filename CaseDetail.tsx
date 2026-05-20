import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertTriangle, ArrowLeft, Brain, Calendar, ChevronRight, Clock,
  Copy, Download, FileText, Link2, MapPin, Network, Phone,
  Printer, Share2, Shield, User, Building, Mail, Car,
  CheckCircle, AlertCircle, Info, X
} from 'lucide-react'
import { api } from '../lib/api'
import { CaseDetail, GraphData, GraphNode, GraphEdge } from '../types'

const ENTITY_ICONS: Record<string, any> = {
  person: User,
  phone: Phone,
  address: MapPin,
  employer: Building,
  email: Mail,
  vehicle: Car,
  case: Shield,
}

const ENTITY_COLORS: Record<string, string> = {
  person: '#58a6ff',
  phone: '#f4a261',
  address: '#2a9d8f',
  employer: '#e63946',
  email: '#9b5de5',
  vehicle: '#00b4d8',
  case: '#d4a373',
}

function GraphCanvas({ data, onNodeClick }: { data: GraphData; onNodeClick?: (node: GraphNode) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const nodePositions = useRef<Map<string, { x: number; y: number }>>(new Map())

  const width = 600
  const height = 400

  // Initialize positions with force-directed layout
  useEffect(() => {
    const positions = new Map<string, { x: number; y: number }>()
    const centerX = width / 2
    const centerY = height / 2

    // Place case node at center
    const caseNode = data.nodes.find(n => n.type === 'case')
    if (caseNode) {
      positions.set(caseNode.id, { x: centerX, y: centerY })
    }

    // Place other nodes in a circle around center
    const otherNodes = data.nodes.filter(n => n.type !== 'case')
    const angleStep = (2 * Math.PI) / (otherNodes.length || 1)
    const radius = 120

    otherNodes.forEach((node, i) => {
      const angle = i * angleStep
      positions.set(node.id, {
        x: centerX + Math.cos(angle) * radius + (Math.random() - 0.5) * 40,
        y: centerY + Math.sin(angle) * radius + (Math.random() - 0.5) * 40,
      })
    })

    // Simple force-directed refinement
    for (let iter = 0; iter < 50; iter++) {
      data.nodes.forEach(node => {
        const pos = positions.get(node.id)
        if (!pos) return

        let fx = 0, fy = 0

        // Repulsion from other nodes
        data.nodes.forEach(other => {
          if (other.id === node.id) return
          const otherPos = positions.get(other.id)
          if (!otherPos) return
          const dx = pos.x - otherPos.x
          const dy = pos.y - otherPos.y
          const dist = Math.sqrt(dx * dx + dy * dy) || 1
          const force = 2000 / (dist * dist)
          fx += (dx / dist) * force
          fy += (dy / dist) * force
        })

        // Attraction along edges
        data.edges.forEach(edge => {
          if (edge.source === node.id || edge.target === node.id) {
            const otherId = edge.source === node.id ? edge.target : edge.source
            const otherPos = positions.get(otherId)
            if (!otherPos) return
            const dx = otherPos.x - pos.x
            const dy = otherPos.y - pos.y
            const dist = Math.sqrt(dx * dx + dy * dy) || 1
            const force = dist * 0.01
            fx += (dx / dist) * force
            fy += (dy / dist) * force
          }
        })

        // Center gravity
        fx += (centerX - pos.x) * 0.005
        fy += (centerY - pos.y) * 0.005

        pos.x = Math.max(30, Math.min(width - 30, pos.x + fx * 0.1))
        pos.y = Math.max(30, Math.min(height - 30, pos.y + fy * 0.1))
      })
    }

    nodePositions.current = positions
  }, [data])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    ctx.translate(offset.x, offset.y)
    ctx.scale(scale, scale)

    // Draw edges
    data.edges.forEach(edge => {
      const from = nodePositions.current.get(edge.source)
      const to = nodePositions.current.get(edge.target)
      if (!from || !to) return

      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.strokeStyle = `rgba(88, 166, 255, ${edge.confidence / 200 + 0.1})`
      ctx.lineWidth = 1.5
      ctx.stroke()

      // Edge label
      const midX = (from.x + to.x) / 2
      const midY = (from.y + to.y) / 2
      ctx.fillStyle = 'rgba(139, 148, 158, 0.8)'
      ctx.font = '9px JetBrains Mono'
      ctx.textAlign = 'center'
      ctx.fillText(edge.label, midX, midY - 3)
    })

    // Draw nodes
    data.nodes.forEach(node => {
      const pos = nodePositions.current.get(node.id)
      if (!pos) return

      const isHovered = hoveredNode?.id === node.id
      const color = ENTITY_COLORS[node.type] || '#8b949e'
      const radius = node.type === 'case' ? 22 : 14

      // Glow
      if (isHovered) {
        ctx.beginPath()
        ctx.arc(pos.x, pos.y, radius + 8, 0, Math.PI * 2)
        ctx.fillStyle = `${color}20`
        ctx.fill()
      }

      // Node circle
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2)
      ctx.fillStyle = `${color}15`
      ctx.fill()
      ctx.strokeStyle = color
      ctx.lineWidth = isHovered ? 2.5 : 1.5
      ctx.stroke()

      // Inner dot
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()

      // Label
      ctx.fillStyle = '#c9d1d9'
      ctx.font = '10px Inter'
      ctx.textAlign = 'center'
      ctx.fillText(node.label.substring(0, 20), pos.x, pos.y + radius + 14)

      // Type badge
      ctx.fillStyle = color
      ctx.font = '8px JetBrains Mono'
      ctx.fillText(node.type.toUpperCase(), pos.x, pos.y + radius + 24)
    })

    ctx.restore()
  }, [data, hoveredNode, scale, offset])

  useEffect(() => {
    draw()
  }, [draw])

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = (e.clientX - rect.left - offset.x) / scale
    const y = (e.clientY - rect.top - offset.y) / scale
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top })

    if (isDragging) {
      setOffset({
        x: offset.x + (e.clientX - rect.left - dragStart.x),
        y: offset.y + (e.clientY - rect.top - dragStart.y),
      })
      setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top })
      return
    }

    // Find hovered node
    let found: GraphNode | null = null
    data.nodes.forEach(node => {
      const pos = nodePositions.current.get(node.id)
      if (!pos) return
      const dist = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2)
      if (dist < 20) found = node
    })
    setHoveredNode(found)
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const newScale = Math.max(0.3, Math.min(3, scale - e.deltaY * 0.001))
    setScale(newScale)
  }

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onMouseMove={handleMouseMove}
        onMouseDown={(e) => {
          setIsDragging(true)
          const rect = canvasRef.current?.getBoundingClientRect()
          if (rect) setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top })
        }}
        onMouseUp={() => {
          setIsDragging(false)
          if (hoveredNode && onNodeClick) onNodeClick(hoveredNode)
        }}
        onMouseLeave={() => setIsDragging(false)}
        onWheel={handleWheel}
        className="rounded-lg cursor-move"
        style={{ width: '100%', height: 'auto', background: '#0d1117' }}
      />

      {/* Hover card */}
      {hoveredNode && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute pointer-events-none z-10 bg-fbi-panel border border-fbi-border rounded-lg p-3 shadow-xl"
          style={{ left: mousePos.x + 15, top: mousePos.y + 15 }}
        >
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full" style={{ background: ENTITY_COLORS[hoveredNode.type] }} />
            <span className="text-xs font-mono text-fbi-muted uppercase">{hoveredNode.type}</span>
          </div>
          <p className="text-sm font-medium text-fbi-text">{hoveredNode.label}</p>
          {hoveredNode.data.score && (
            <p className="text-xs text-fbi-accent mt-1">Score: {hoveredNode.data.score}%</p>
          )}
        </motion.div>
      )}

      {/* Controls */}
      <div className="absolute bottom-3 right-3 flex gap-1">
        <button onClick={() => setScale(s => Math.min(3, s + 0.2))} className="p-1.5 bg-fbi-panel border border-fbi-border rounded text-fbi-muted hover:text-fbi-text">
          +
        </button>
        <button onClick={() => setScale(s => Math.max(0.3, s - 0.2))} className="p-1.5 bg-fbi-panel border border-fbi-border rounded text-fbi-muted hover:text-fbi-text">
          -
        </button>
        <button onClick={() => { setScale(1); setOffset({ x: 0, y: 0 }) }} className="p-1.5 bg-fbi-panel border border-fbi-border rounded text-fbi-muted hover:text-fbi-text text-xs font-mono">
          RST
        </button>
      </div>
    </div>
  )
}

const InsightCard = ({ insight }: { insight: any }) => {
  const icons: Record<string, any> = {
    'link': Link2,
    'phone': Phone,
    'map-pin': MapPin,
    'building': Building,
    'alert-triangle': AlertTriangle,
    'alert-circle': AlertCircle,
    'database': Info,
    'brain': Brain,
  }
  const Icon = icons[insight.icon] || Info

  const colors: Record<string, string> = {
    'CROSS_CASE_LINK': 'border-fbi-accent/30 bg-fbi-accent/5',
    'PHONE_REUSE': 'border-fbi-warning/30 bg-fbi-warning/5',
    'ADDRESS_CLUSTER': 'border-fbi-success/30 bg-fbi-success/5',
    'EMPLOYER_OVERLAP': 'border-fbi-danger/30 bg-fbi-danger/5',
    'PRIORITY_ALERT': 'border-fbi-danger/30 bg-fbi-danger/10',
    'DATA_GAP': 'border-fbi-muted/30 bg-fbi-muted/5',
    'NARRATIVE_SUMMARY': 'border-fbi-accent/30 bg-fbi-accent/10',
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className={`p-4 rounded-lg border ${colors[insight.type] || 'border-fbi-border bg-fbi-panel'}`}
    >
      <div className="flex items-start gap-3">
        <div className="p-1.5 rounded bg-fbi-dark border border-fbi-border">
          <Icon className="w-4 h-4 text-fbi-accent" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono text-fbi-muted uppercase">{insight.type}</span>
            <span className="text-xs font-mono text-fbi-accent">{Math.round(insight.confidence * 100)}% conf</span>
          </div>
          <p className="text-sm text-fbi-text leading-relaxed">{insight.content}</p>
        </div>
      </div>
    </motion.div>
  )
}

const TimelineItem = ({ event }: { event: any }) => (
  <div className="flex gap-4 relative">
    <div className="flex flex-col items-center">
      <div className="w-2.5 h-2.5 rounded-full bg-fbi-accent border-2 border-fbi-dark" />
      <div className="w-px flex-1 bg-fbi-border" />
    </div>
    <div className="pb-6">
      <p className="text-xs font-mono text-fbi-muted">{new Date(event.date).toLocaleString()}</p>
      <p className="text-sm text-fbi-text mt-0.5">{event.event}</p>
    </div>
  </div>
)

export default function CaseDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [caseData, setCaseData] = useState<CaseDetail | null>(null)
  const [graphData, setGraphData] = useState<GraphData | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'graph' | 'timeline' | 'report'>('overview')

  useEffect(() => {
    if (!id) return
    loadCase()
  }, [id])

  const loadCase = async () => {
    setLoading(true)
    try {
      const [detail, graph] = await Promise.all([
        api.getCase(Number(id)),
        api.getCaseGraph(Number(id))
      ])
      setCaseData(detail)
      setGraphData(graph)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateReport = async () => {
    if (!id) return
    try {
      const report = await api.getReport(Number(id))
      const reportWindow = window.open('', '_blank')
      if (reportWindow) {
        reportWindow.document.write(`
          <html>
            <head><title>${report.title}</title>
            <style>
              body { font-family: 'Inter', sans-serif; background: #0d1117; color: #c9d1d9; padding: 40px; }
              h1 { color: #58a6ff; border-bottom: 2px solid #30363d; padding-bottom: 10px; }
              .section { margin: 20px 0; padding: 20px; background: #161b22; border: 1px solid #30363d; border-radius: 8px; }
              .label { color: #8b949e; font-size: 12px; text-transform: uppercase; }
              .value { color: #c9d1d9; font-size: 14px; margin-top: 4px; }
              table { width: 100%; border-collapse: collapse; margin-top: 10px; }
              th, td { text-align: left; padding: 8px; border-bottom: 1px solid #30363d; }
              th { color: #8b949e; font-size: 11px; text-transform: uppercase; }
            </style>
            </head>
            <body>
              <h1>${report.title}</h1>
              <div class="section">
                <div class="label">Generated</div>
                <div class="value">${new Date(report.generated_at).toLocaleString()}</div>
              </div>
              <div class="section">
                <div class="label">Case Details</div>
                <div class="value">Number: ${report.case_details.case_number}</div>
                <div class="value">Subject: ${report.case_details.debtor_name}</div>
                <div class="value">Priority: ${report.case_details.priority.toUpperCase()}</div>
                <div class="value">Score: ${report.case_details.priority_score}%</div>
              </div>
              <div class="section">
                <div class="label">Entities (${report.entities.length})</div>
                <table>
                  <tr><th>Type</th><th>Value</th><th>Role</th></tr>
                  ${report.entities.map((e: any) => `<tr><td>${e.type}</td><td>${e.value}</td><td>${e.role}</td></tr>`).join('')}
                </table>
              </div>
              <div class="section">
                <div class="label">AI Insights</div>
                ${report.insights.map((i: any) => `<div class="value" style="margin: 8px 0; padding: 8px; background: #0d1117; border-radius: 4px;"><strong>${i.type}</strong><br/>${i.content}</div>`).join('')}
              </div>
            </body>
          </html>
        `)
      }
    } catch (err) {
      console.error(err)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex items-center gap-3 text-fbi-muted">
          <div className="w-4 h-4 border-2 border-fbi-accent border-t-transparent rounded-full animate-spin" />
          <span className="font-mono">LOADING CASE FILE...</span>
        </div>
      </div>
    )
  }

  if (!caseData) {
    return (
      <div className="text-center py-20">
        <p className="text-fbi-muted">Case not found</p>
        <button onClick={() => navigate('/cases')} className="intel-btn-primary mt-4">
          <ArrowLeft className="w-4 h-4" />
          Back to Cases
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/cases')}
            className="p-2 rounded-md text-fbi-muted hover:text-fbi-text hover:bg-fbi-panel transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-fbi-text">{caseData.debtor_name}</h1>
              <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium priority-${caseData.priority}`}>
                {caseData.priority.toUpperCase()}
              </span>
              <span className={`inline-flex items-center gap-1.5 text-xs ${caseData.status === 'active' ? 'status-active' : 'status-cold'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${caseData.status === 'active' ? 'bg-fbi-success' : 'bg-fbi-muted'}`} />
                {caseData.status.toUpperCase()}
              </span>
            </div>
            <p className="text-sm text-fbi-muted font-mono mt-1">{caseData.case_number}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleGenerateReport} className="intel-btn-primary">
            <FileText className="w-4 h-4" />
            Generate Report
          </button>
          <button className="intel-btn-ghost">
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Priority Score Banner */}
      <div className="intel-card p-4">
        <div className="flex items-center gap-6">
          <div className="text-center">
            <div className="relative w-20 h-20">
              <svg className="w-20 h-20 transform -rotate-90">
                <circle cx="40" cy="40" r="36" stroke="#30363d" strokeWidth="4" fill="none" />
                <circle
                  cx="40" cy="40" r="36"
                  stroke={caseData.priority_score >= 75 ? '#f85149' : caseData.priority_score >= 55 ? '#d29922' : '#58a6ff'}
                  strokeWidth="4"
                  fill="none"
                  strokeDasharray={`${caseData.priority_score * 2.26} 226`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-lg font-bold text-fbi-text">{caseData.priority_score}%</span>
              </div>
            </div>
            <p className="text-xs text-fbi-muted mt-1 font-mono">PRIORITY SCORE</p>
          </div>

          <div className="flex-1 grid grid-cols-4 gap-4">
            {[
              { label: 'Data Completeness', value: caseData.data_completeness, color: 'bg-fbi-accent' },
              { label: 'Match Confidence', value: caseData.match_confidence, color: 'bg-fbi-warning' },
              { label: 'Relationship Density', value: caseData.relationship_density, color: 'bg-fbi-success' },
              { label: 'Recency Factor', value: caseData.recency_factor, color: 'bg-fbi-danger' },
            ].map((metric) => (
              <div key={metric.label}>
                <p className="text-xs text-fbi-muted mb-1">{metric.label}</p>
                <div className="h-2 bg-fbi-dark rounded-full overflow-hidden">
                  <div className={`h-full ${metric.color} rounded-full`} style={{ width: `${metric.value}%` }} />
                </div>
                <p className="text-xs font-mono text-fbi-text mt-1">{metric.value}%</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-fbi-border">
        {[
          { id: 'overview', label: 'Intelligence Overview', icon: Brain },
          { id: 'graph', label: 'Network Graph', icon: Network },
          { id: 'timeline', label: 'Timeline', icon: Calendar },
        ].map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${
                activeTab === tab.id
                  ? 'text-fbi-accent border-fbi-accent bg-fbi-accent/5'
                  : 'text-fbi-muted border-transparent hover:text-fbi-text hover:bg-fbi-panel/50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Profile & Entities */}
          <div className="space-y-6">
            <div className="intel-card p-5">
              <h3 className="text-sm font-semibold text-fbi-text mb-4 flex items-center gap-2">
                <User className="w-4 h-4 text-fbi-accent" />
                Subject Profile
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b border-fbi-border/30">
                  <span className="text-xs text-fbi-muted uppercase">Full Name</span>
                  <span className="text-sm text-fbi-text">{caseData.debtor_name}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-fbi-border/30">
                  <span className="text-xs text-fbi-muted uppercase">Case Number</span>
                  <span className="text-sm font-mono text-fbi-accent">{caseData.case_number}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-fbi-border/30">
                  <span className="text-xs text-fbi-muted uppercase">Status</span>
                  <span className="text-sm text-fbi-text capitalize">{caseData.status}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-fbi-border/30">
                  <span className="text-xs text-fbi-muted uppercase">Opened</span>
                  <span className="text-sm text-fbi-text">{new Date(caseData.created_at).toLocaleDateString()}</span>
                </div>
                {caseData.notes && (
                  <div className="pt-2">
                    <span className="text-xs text-fbi-muted uppercase">Notes</span>
                    <p className="text-sm text-fbi-text mt-1 leading-relaxed">{caseData.notes}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="intel-card p-5">
              <h3 className="text-sm font-semibold text-fbi-text mb-4 flex items-center gap-2">
                <Database className="w-4 h-4 text-fbi-accent" />
                Known Identifiers
              </h3>
              <div className="space-y-2">
                {caseData.entities?.map((ce) => {
                  if (!ce.entity) return null
                  const Icon = ENTITY_ICONS[ce.entity.type] || Info
                  return (
                    <div
                      key={ce.id}
                      className="flex items-center gap-3 p-3 rounded-lg bg-fbi-panel border border-fbi-border/50 hover:border-fbi-accent/30 transition-all"
                    >
                      <div className="p-1.5 rounded" style={{ background: `${ENTITY_COLORS[ce.entity.type]}15` }}>
                        <Icon className="w-4 h-4" style={{ color: ENTITY_COLORS[ce.entity.type] }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-fbi-text truncate">{ce.entity.value}</p>
                        <p className="text-xs text-fbi-muted font-mono uppercase">{ce.entity.type}</p>
                      </div>
                      <button
                        onClick={() => navigator.clipboard.writeText(ce.entity!.value)}
                        className="p-1.5 rounded text-fbi-muted hover:text-fbi-accent transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>

            {caseData.related_cases.length > 0 && (
              <div className="intel-card p-5">
                <h3 className="text-sm font-semibold text-fbi-text mb-4 flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-fbi-accent" />
                  Linked Cases
                </h3>
                <div className="space-y-2">
                  {caseData.related_cases.map((rc) => (
                    <div
                      key={rc.id}
                      onClick={() => navigate(`/cases/${rc.id}`)}
                      className="flex items-center justify-between p-3 rounded-lg bg-fbi-panel border border-fbi-border/50 hover:border-fbi-accent/30 cursor-pointer transition-all"
                    >
                      <div>
                        <p className="text-sm text-fbi-text">{rc.debtor_name}</p>
                        <p className="text-xs font-mono text-fbi-accent">{rc.case_number}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-fbi-muted">{rc.shared_entities} shared</span>
                        <ChevronRight className="w-4 h-4 text-fbi-muted" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: AI Insights */}
          <div className="space-y-6">
            <div className="intel-card p-5">
              <h3 className="text-sm font-semibold text-fbi-text mb-4 flex items-center gap-2">
                <Brain className="w-4 h-4 text-fbi-accent" />
                AI-Generated Intelligence
              </h3>
              <div className="space-y-3">
                {caseData.insights.map((insight, i) => (
                  <InsightCard key={i} insight={insight} />
                ))}
                {caseData.insights.length === 0 && (
                  <p className="text-sm text-fbi-muted text-center py-8">No insights generated yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'graph' && graphData && (
        <div className="intel-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-fbi-text flex items-center gap-2">
              <Network className="w-4 h-4 text-fbi-accent" />
              Relationship Network
            </h3>
            <div className="flex items-center gap-3 text-xs">
              {Object.entries(ENTITY_COLORS).map(([type, color]) => (
                <div key={type} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
                  <span className="text-fbi-muted uppercase">{type}</span>
                </div>
              ))}
            </div>
          </div>
          <GraphCanvas data={graphData} onNodeClick={(node) => console.log(node)} />
        </div>
      )}

      {activeTab === 'timeline' && (
        <div className="intel-card p-5">
          <h3 className="text-sm font-semibold text-fbi-text mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-fbi-accent" />
            Investigation Timeline
          </h3>
          <div className="pl-2">
            {caseData.timeline.map((event, i) => (
              <TimelineItem key={i} event={event} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
