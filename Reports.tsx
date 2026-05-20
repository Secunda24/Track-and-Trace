import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  FileText, Download, Printer, ChevronRight, Calendar,
  Shield, AlertTriangle, CheckCircle, Clock, User
} from 'lucide-react'
import { api } from '../lib/api'
import { Case, ReportData } from '../types'

export default function Reports() {
  const [cases, setCases] = useState<Case[]>([])
  const [selectedCase, setSelectedCase] = useState<Case | null>(null)
  const [report, setReport] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    loadCases()
  }, [])

  const loadCases = async () => {
    try {
      const data = await api.getCases({ limit: 100 })
      setCases(data)
    } catch (err) {
      console.error(err)
    }
  }

  const generateReport = async (caseId: number) => {
    setLoading(true)
    try {
      const data = await api.getReport(caseId)
      setReport(data)
      setSelectedCase(cases.find(c => c.id === caseId) || null)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const printReport = () => {
    window.print()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-fbi-text flex items-center gap-3">
            <FileText className="w-7 h-7 text-fbi-accent" />
            Investigation Reports
          </h1>
          <p className="text-sm text-fbi-muted mt-1 font-mono">
            Generate and export case documentation
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Case Selector */}
        <div className="lg:col-span-1">
          <div className="intel-card">
            <div className="intel-card-header">
              <h3 className="text-sm font-semibold text-fbi-text">Select Case</h3>
            </div>
            <div className="max-h-[500px] overflow-y-auto">
              {cases.map((c, i) => (
                <motion.button
                  key={c.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.01 }}
                  onClick={() => generateReport(c.id)}
                  className={`w-full text-left px-4 py-3 border-b border-fbi-border/50 flex items-center justify-between transition-all ${
                    selectedCase?.id === c.id ? 'bg-fbi-accent/10 border-l-2 border-l-fbi-accent' : 'hover:bg-fbi-panel/80'
                  }`}
                >
                  <div>
                    <p className="text-sm text-fbi-text">{c.debtor_name}</p>
                    <p className="text-xs font-mono text-fbi-muted">{c.case_number}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded priority-${c.priority}`}>
                      {c.priority}
                    </span>
                    <ChevronRight className="w-4 h-4 text-fbi-muted" />
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        </div>

        {/* Report Preview */}
        <div className="lg:col-span-2">
          {loading ? (
            <div className="intel-card p-12 flex items-center justify-center">
              <div className="flex items-center gap-3 text-fbi-muted">
                <div className="w-5 h-5 border-2 border-fbi-accent border-t-transparent rounded-full animate-spin" />
                <span className="font-mono">GENERATING REPORT...</span>
              </div>
            </div>
          ) : report ? (
            <div className="intel-card print:shadow-none">
              <div className="intel-card-header flex items-center justify-between">
                <h3 className="text-sm font-semibold text-fbi-text">Report Preview</h3>
                <div className="flex items-center gap-2">
                  <button onClick={printReport} className="intel-btn-ghost p-2">
                    <Printer className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
                      const url = URL.createObjectURL(blob)
                      const a = document.createElement('a')
                      a.href = url
                      a.download = `${report.case_details.case_number}_report.json`
                      a.click()
                    }}
                    className="intel-btn-primary"
                  >
                    <Download className="w-4 h-4" />
                    Export JSON
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-6 print:text-black">
                {/* Header */}
                <div className="border-b border-fbi-border pb-4">
                  <div className="flex items-center gap-3 mb-2">
                    <Shield className="w-8 h-8 text-fbi-accent" />
                    <div>
                      <h2 className="text-xl font-bold text-fbi-text">{report.title}</h2>
                      <p className="text-xs text-fbi-muted font-mono">
                        Generated: {new Date(report.generated_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 mt-3">
                    <span className={`inline-flex px-2 py-1 rounded text-xs font-medium priority-${report.case_details.priority}`}>
                      {report.case_details.priority.toUpperCase()}
                    </span>
                    <span className="text-xs text-fbi-muted font-mono">
                      Score: {report.case_details.priority_score}%
                    </span>
                    <span className="text-xs text-fbi-muted font-mono">
                      Status: {report.case_details.status.toUpperCase()}
                    </span>
                  </div>
                </div>

                {/* Case Details */}
                <div>
                  <h4 className="text-sm font-semibold text-fbi-text mb-3 flex items-center gap-2">
                    <User className="w-4 h-4 text-fbi-accent" />
                    Case Details
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: 'Case Number', value: report.case_details.case_number },
                      { label: 'Subject', value: report.case_details.debtor_name },
                      { label: 'Status', value: report.case_details.status },
                      { label: 'Priority', value: report.case_details.priority },
                      { label: 'Opened', value: new Date(report.case_details.created_at).toLocaleDateString() },
                      { label: 'Last Updated', value: new Date(report.case_details.updated_at).toLocaleDateString() },
                    ].map((item) => (
                      <div key={item.label} className="p-3 bg-fbi-panel rounded border border-fbi-border/50">
                        <p className="text-[10px] text-fbi-muted uppercase">{item.label}</p>
                        <p className="text-sm text-fbi-text mt-0.5">{item.value}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Entities */}
                <div>
                  <h4 className="text-sm font-semibold text-fbi-text mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-fbi-accent" />
                    Identified Entities ({report.entities.length})
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="intel-table">
                      <thead>
                        <tr>
                          <th>Type</th>
                          <th>Value</th>
                          <th>Role</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.entities.map((e: any, i: number) => (
                          <tr key={i}>
                            <td className="font-mono text-xs uppercase">{e.type}</td>
                            <td>{e.value}</td>
                            <td className="capitalize">{e.role}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Relationships */}
                {report.relationships.length > 0 && (
                  <div>
                    <h4 className="text-sm font-semibold text-fbi-text mb-3 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-fbi-accent" />
                      Detected Relationships ({report.relationships.length})
                    </h4>
                    <div className="space-y-2">
                      {report.relationships.map((r: any, i: number) => (
                        <div key={i} className="p-3 bg-fbi-panel rounded border border-fbi-border/50">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-fbi-accent">{r.from}</span>
                            <span className="text-fbi-muted">→</span>
                            <span className="text-fbi-warning">{r.type}</span>
                            <span className="text-fbi-muted">→</span>
                            <span className="text-fbi-accent">{r.to}</span>
                          </div>
                          <p className="text-xs text-fbi-muted mt-1">
                            Confidence: {r.confidence}% · {r.evidence}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* AI Insights */}
                <div>
                  <h4 className="text-sm font-semibold text-fbi-text mb-3 flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-fbi-accent" />
                    AI Intelligence Summary
                  </h4>
                  <div className="space-y-3">
                    {report.insights.map((insight: any, i: number) => (
                      <div key={i} className="p-4 rounded-lg border border-fbi-border/50 bg-fbi-panel/50">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs font-mono text-fbi-accent uppercase">{insight.type}</span>
                          <span className="text-xs font-mono text-fbi-muted">
                            {Math.round(insight.confidence * 100)}% confidence
                          </span>
                        </div>
                        <p className="text-sm text-fbi-text">{insight.content}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Timeline */}
                <div>
                  <h4 className="text-sm font-semibold text-fbi-text mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-fbi-accent" />
                    Investigation Timeline
                  </h4>
                  <div className="pl-2">
                    {report.timeline.map((event: any, i: number) => (
                      <div key={i} className="flex gap-4 relative">
                        <div className="flex flex-col items-center">
                          <div className="w-2 h-2 rounded-full bg-fbi-accent border-2 border-fbi-dark" />
                          {i < report.timeline.length - 1 && <div className="w-px flex-1 bg-fbi-border" />}
                        </div>
                        <div className="pb-4">
                          <p className="text-xs font-mono text-fbi-muted">
                            {new Date(event.date).toLocaleString()}
                          </p>
                          <p className="text-sm text-fbi-text mt-0.5">{event.event}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer */}
                <div className="border-t border-fbi-border pt-4 text-center">
                  <p className="text-xs text-fbi-muted font-mono">
                    END OF REPORT · CLASSIFIED · TRACK & TRACE INTELLIGENCE PLATFORM
                  </p>
                  <p className="text-xs text-fbi-muted mt-1">
                    Generated by: {report.investigator} · Case ID: {report.case_id}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="intel-card p-12 flex items-center justify-center">
              <div className="text-center">
                <FileText className="w-12 h-12 text-fbi-border mx-auto mb-3" />
                <p className="text-fbi-muted">Select a case to generate report</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
