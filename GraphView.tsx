import { useState, useEffect, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Network, Filter, ZoomIn, ZoomOut, RotateCcw, Eye, Info } from 'lucide-react'
import { api } from '../lib/api'
import { GraphData, GraphNode } from '../types'

const ENTITY_COLORS: Record<string, string> = {
  person: '#58a6ff',
  phone: '#f4a261',
  address: '#2a9d8f',
  employer: '#e63946',
  email: '#9b5de5',
  vehicle: '#00b4d8',
  case: '#d4a373',
}

export default function GraphView() {
  const [graphData, setGraphData] = useState<GraphData | null>(null)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null)
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  const [scale, setScale] = useState(0.8)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const nodePositions = useRef<Map<string, { x: number; y: number }>>(new Map())
  const animationFrame = useRef<number>(0)

  const width = 900
  const height = 550

  useEffect(() => {
    loadGraph()
  }, [])

  const loadGraph = async () => {
    setLoading(true)
    try {
      const data = await api.getGlobalGraph()
      setGraphData(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Initialize positions
  useEffect(() => {
    if (!graphData) return
    const positions = new Map<string, { x: number; y: number }>()
    const centerX = width / 2
    const centerY = height / 2

    graphData.nodes.forEach((node, i) => {
      const angle = (i / graphData.nodes.length) * Math.PI * 2
      const radius = 180 + Math.random() * 80
      positions.set(node.id, {
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius,
      })
    })

    // Force-directed
    for (let iter = 0; iter < 60; iter++) {
      graphData.nodes.forEach(node => {
        const pos = positions.get(node.id)
        if (!pos) return
        let fx = 0, fy = 0

        graphData.nodes.forEach(other => {
          if (other.id === node.id) return
          const otherPos = positions.get(other.id)
          if (!otherPos) return
          const dx = pos.x - otherPos.x
          const dy = pos.y - otherPos.y
          const dist = Math.sqrt(dx * dx + dy * dy) || 1
          const force = 3000 / (dist * dist)
          fx += (dx / dist) * force
          fy += (dy / dist) * force
        })

        graphData.edges.forEach(edge => {
          if (edge.source === node.id || edge.target === node.id) {
            const otherId = edge.source === node.id ? edge.target : edge.source
            const otherPos = positions.get(otherId)
            if (!otherPos) return
            const dx = otherPos.x - pos.x
            const dy = otherPos.y - pos.y
            const dist = Math.sqrt(dx * dx + dy * dy) || 1
            const force = dist * 0.008
            fx += (dx / dist) * force
            fy += (dy / dist) * force
          }
        })

        fx += (centerX - pos.x) * 0.003
        fy += (centerY - pos.y) * 0.003

        pos.x = Math.max(30, Math.min(width - 30, pos.x + fx * 0.08))
        pos.y = Math.max(30, Math.min(height - 30, pos.y + fy * 0.08))
      })
    }

    nodePositions.current = positions
  }, [graphData])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !graphData) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    ctx.translate(offset.x, offset.y)
    ctx.scale(scale, scale)

    // Background grid
    ctx.strokeStyle = 'rgba(48, 54, 61, 0.3)'
    ctx.lineWidth = 0.5
    const gridSize = 50
    for (let x = 0; x < width; x += gridSize) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }
    for (let y = 0; y < height; y += gridSize) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }

    // Draw edges
    graphData.edges.forEach(edge => {
      const from = nodePositions.current.get(edge.source)
      const to = nodePositions.current.get(edge.target)
      if (!from || !to) return

      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      const alpha = Math.min(0.6, edge.confidence / 150 + 0.1)
      ctx.strokeStyle = `rgba(88, 166, 255, ${alpha})`
      ctx.lineWidth = Math.max(0.5, edge.confidence / 50)
      ctx.stroke()
    })

    // Draw nodes
    const filteredNodes = filter === 'all' ? graphData.nodes : graphData.nodes.filter(n => n.type === filter)

    filteredNodes.forEach(node => {
      const pos = nodePositions.current.get(node.id)
      if (!pos) return

      const isHovered = hoveredNode?.id === node.id
      const color = ENTITY_COLORS[node.type] || '#8b949e'
      const radius = node.type === 'case' ? 18 : Math.max(8, (node.data?.rel_count || 1) * 2)

      if (isHovered) {
        ctx.beginPath()
        ctx.arc(pos.x, pos.y, radius + 10, 0, Math.PI * 2)
        ctx.fillStyle = `${color}18`
        ctx.fill()
      }

      ctx.beginPath()
      ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2)
      ctx.fillStyle = `${color}20`
      ctx.fill()
      ctx.strokeStyle = color
      ctx.lineWidth = isHovered ? 2.5 : 1.2
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 3, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()

      if (isHovered || radius > 12) {
        ctx.fillStyle = '#c9d1d9'
        ctx.font = '9px Inter'
        ctx.textAlign = 'center'
        ctx.fillText(node.label.substring(0, 18), pos.x, pos.y + radius + 12)
      }
    })

    ctx.restore()
  }, [graphData, hoveredNode, scale, offset, filter])

  useEffect(() => {
    const animate = () => {
      draw()
      animationFrame.current = requestAnimationFrame(animate)
    }
    animate()
    return () => cancelAnimationFrame(animationFrame.current)
  }, [draw])

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect || !graphData) return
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

    let found: GraphNode | null = null
    const filtered = filter === 'all' ? graphData.nodes : graphData.nodes.filter(n => n.type === filter)
    filtered.forEach(node => {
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex items-center gap-3 text-fbi-muted">
          <Network className="w-5 h-5 animate-spin" />
          <span className="font-mono">BUILDING NETWORK GRAPH...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-fbi-text flex items-center gap-3">
            <Network className="w-7 h-7 text-fbi-accent" />
            Global Network Graph
          </h1>
          <p className="text-sm text-fbi-muted mt-1 font-mono">
            {graphData?.nodes.length || 0} nodes · {graphData?.edges.length || 0} relationships
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="intel-input text-sm"
          >
            <option value="all">All Types</option>
            <option value="person">Person</option>
            <option value="phone">Phone</option>
            <option value="address">Address</option>
            <option value="employer">Employer</option>
            <option value="email">Email</option>
          </select>
          <button onClick={() => setScale(s => Math.min(3, s + 0.2))} className="intel-btn-ghost p-2">
            <ZoomIn className="w-4 h-4" />
          </button>
          <button onClick={() => setScale(s => Math.max(0.3, s - 0.2))} className="intel-btn-ghost p-2">
            <ZoomOut className="w-4 h-4" />
          </button>
          <button onClick={() => { setScale(0.8); setOffset({ x: 0, y: 0 }) }} className="intel-btn-ghost p-2">
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="intel-card p-4 relative">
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
          onMouseUp={() => setIsDragging(false)}
          onMouseLeave={() => setIsDragging(false)}
          onWheel={handleWheel}
          className="rounded-lg cursor-move w-full"
          style={{ background: '#0d1117', maxHeight: '60vh' }}
        />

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
            {hoveredNode.data?.rel_count > 0 && (
              <p className="text-xs text-fbi-accent mt-1">{hoveredNode.data.rel_count} connections</p>
            )}
          </motion.div>
        )}

        <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
          {Object.entries(ENTITY_COLORS).map(([type, color]) => (
            <div key={type} className="flex items-center gap-1.5 px-2 py-1 rounded bg-fbi-panel border border-fbi-border">
              <span className="w-2 h-2 rounded-full" style={{ background: color }} />
              <span className="text-[10px] text-fbi-muted uppercase font-mono">{type}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
