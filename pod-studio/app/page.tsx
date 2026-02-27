'use client'
import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'

interface Analytics {
  totalCost: number
  totalDesigns: number
  approvedDesigns: number
  approvalRate: number
  totalListings: number
  totalRevenue: number
  roi: number
  costPerDesign: number
  costByOp: { operation: string; total: number }[]
  recentCosts: { day: string; total: number }[]
}

function StatCard({ label, value, sub, accent = 'orange' }: {
  label: string; value: string; sub?: string; accent?: 'orange' | 'green' | 'amber' | 'red'
}) {
  const accentBorder = {
    orange: 'hover:border-accent/40',
    green: 'hover:border-emerald-500/40',
    amber: 'hover:border-amber-500/40',
    red: 'hover:border-red-500/40',
  }[accent]

  const valueColor = {
    orange: 'text-orange-glow',
    green: 'text-emerald-400',
    amber: 'text-amber-400',
    red: 'text-red-400',
  }[accent]

  return (
    <div className={`glass-card p-6 ${accentBorder}`}>
      <div className="text-[10px] text-gray-500 uppercase tracking-[0.2em] font-bold mb-3">{label}</div>
      <div className={`text-3xl font-bold tracking-tight mb-2 ${valueColor}`}>{value}</div>
      {sub && <div className="text-xs text-gray-400 font-medium">{sub}</div>}
    </div>
  )
}

function LogViewer({ logs }: { logs: string[] }) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs])

  return (
    <div className="glass-card overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5 bg-white/5 flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-widest font-bold text-gray-400">Real-Time Process Engine</span>
        <div className="flex gap-1">
          <div className="w-2 h-2 rounded-full bg-red-500/20" />
          <div className="w-2 h-2 rounded-full bg-amber-500/20" />
          <div className="w-2 h-2 rounded-full bg-emerald-500/20" />
        </div>
      </div>
      <div ref={scrollRef} className="log-container h-[400px]">
        {logs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-gray-600 italic text-sm">
            Waiting for activity...
          </div>
        ) : (
          logs.map((log, i) => {
            const isError = log.includes('Error') || log.includes('Failed')
            const isSuccess = log.includes('Complete') || log.includes('Success')
            const isWorking = log.includes('Starting') || log.includes('Generating')

            return (
              <div key={i} className="mb-1">
                <span className="text-gray-600 mr-2">[{new Date().toLocaleTimeString()}]</span>
                <span className={isError ? 'log-entry-error' : isSuccess ? 'log-entry-success' : isWorking ? 'log-entry-working' : 'text-gray-300'}>
                  {log}
                </span>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [logs, setLogs] = useState<string[]>([])
  const [isAutomationRunning, setIsAutomationRunning] = useState(false)

  useEffect(() => {
    fetch('/api/analytics')
      .then(r => {
        if (!r.ok) throw new Error('API error')
        return r.json()
      })
      .then(data => { setAnalytics(data); setLoading(false) })
      .catch(() => { setError(true); setLoading(false) })
  }, [])

  const runTask = async (step: 'research' | 'generate' | 'copy' | 'full') => {
    if (isAutomationRunning) return

    const labels: Record<string, string> = {
      research: 'Market Research',
      generate: 'Design Generation',
      copy: 'Listing Copywriter',
      full: 'Full Pipeline',
    }

    setIsAutomationRunning(true)
    setLogs(prev => [...prev, `▶ Starting ${labels[step]}...`])

    try {
      const res = await fetch('/api/cron/weekly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cron-secret': 'pod-studio-auto' },
        body: JSON.stringify({ step }),
      })
      const data = await res.json()
      if (data.ok) {
        data.log?.forEach((line: string) => setLogs(prev => [...prev, line]))
        // Refresh analytics
        fetch('/api/analytics').then(r => r.json()).then(setAnalytics)
      } else {
        setLogs(prev => [...prev, `✗ Failed: ${data.error ?? 'unknown error'}`])
        data.log?.forEach((line: string) => setLogs(prev => [...prev, line]))
      }
    } catch (e) {
      setLogs(prev => [...prev, `✗ Unexpected error in ${labels[step]}`])
    } finally {
      setIsAutomationRunning(false)
    }
  }

  const fmt = (n: number | undefined | null) => {
    if (n == null || isNaN(n)) return '€0.00'
    return `€${n.toFixed(2)}`
  }

  return (
    <div className="max-w-6xl mx-auto">
      {/* Header with Connectivity Status */}
      <div className="flex justify-between items-end mb-10">
        <div>
          <h1 className="text-4xl font-black text-white tracking-tight">Studio Overview</h1>
          <p className="text-gray-500 text-sm mt-2 max-w-md">Command center for your AI-driven Print-on-Demand ecosystem.</p>
        </div>
        <div className="flex gap-6 pb-2">
          <div className="flex items-center text-[10px] uppercase tracking-widest font-bold text-gray-500">
            <span className="status-dot status-online" /> Printify
          </div>
          <div className="flex items-center text-[10px] uppercase tracking-widest font-bold text-gray-500">
            <span className="status-dot status-online" /> Etsy
          </div>
          <div className="flex items-center text-[10px] uppercase tracking-widest font-bold text-gray-500">
            <span className={isAutomationRunning ? 'status-dot status-working animate-pulse' : 'status-dot status-online'} /> AI Engine
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="glass-card p-12 text-center border-red-500/20">
          <div className="text-5xl mb-6">⚠️</div>
          <h3 className="text-2xl font-bold text-white mb-2">Systems Degraded</h3>
          <p className="text-gray-400 text-sm mb-6">Database or primary API connection failed. Analytics unavailable.</p>
          <button onClick={() => window.location.reload()} className="premium-btn">Re-initialize Studio</button>
        </div>
      ) : (
        <>
          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
            <StatCard label="Burn Rate" value={fmt(analytics?.totalCost)} sub="Vertex & Anthropic" accent="orange" />
            <StatCard label="Design Assets" value={String(analytics?.totalDesigns ?? 0)} sub={`${analytics?.approvedDesigns ?? 0} Master Assets`} accent="green" />
            <StatCard label="Market Supply" value={String(analytics?.totalListings ?? 0)} sub="Pending Publication" accent="amber" />
            <StatCard label="Gross Volume" value={fmt(analytics?.totalRevenue)} sub={analytics?.roi ? `${analytics.roi}% Margin` : 'Awaiting First Wave'} accent={analytics && analytics.totalRevenue > 0 ? 'green' : 'red'} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
            {/* Automation Area */}
            <div className="lg:col-span-2 space-y-8">
              <div className="glass-card p-8 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                  <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>
                </div>

                <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" />
                  Automation Control
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <button
                    disabled={isAutomationRunning}
                    onClick={() => runTask('research')}
                    className="flex flex-col items-center gap-4 p-6 rounded-2xl bg-white/5 border border-white/5 hover:border-accent/30 hover:bg-white/10 transition-all disabled:opacity-50 group"
                  >
                    <div className="p-3 rounded-xl bg-accent/10 text-accent group-hover:scale-110 transition-transform">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                    </div>
                    <span className="text-sm font-bold tracking-tight">Run Research</span>
                  </button>

                  <button
                    disabled={isAutomationRunning}
                    onClick={() => runTask('generate')}
                    className="flex flex-col items-center gap-4 p-6 rounded-2xl bg-white/5 border border-white/5 hover:border-accent/30 hover:bg-white/10 transition-all disabled:opacity-50 group"
                  >
                    <div className="p-3 rounded-xl bg-accent/10 text-accent group-hover:scale-110 transition-transform">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 19l7-7 3 3-7 7-3-3z" /><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /></svg>
                    </div>
                    <span className="text-sm font-bold tracking-tight">Generate Arts</span>
                  </button>

                  <button
                    disabled={isAutomationRunning}
                    onClick={() => runTask('copy')}
                    className="flex flex-col items-center gap-4 p-6 rounded-2xl bg-white/5 border border-white/5 hover:border-accent/30 hover:bg-white/10 transition-all disabled:opacity-50 group"
                  >
                    <div className="p-3 rounded-xl bg-accent/10 text-accent group-hover:scale-110 transition-transform">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                    </div>
                    <span className="text-sm font-bold tracking-tight">Write Copy</span>
                  </button>
                </div>
              </div>

              <LogViewer logs={logs} />
            </div>

            {/* Sidebar Dash */}
            <div className="space-y-8">
              <div className="glass-card p-6">
                <h2 className="text-xs uppercase tracking-widest font-bold text-gray-500 mb-6">Pipeline Health</h2>
                <div className="space-y-6">
                  {analytics?.costByOp.map(op => (
                    <div key={op.operation}>
                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-gray-400 capitalize">{op.operation.replace(/_/g, ' ')}</span>
                        <span className="text-white font-mono">{fmt(op.total)}</span>
                      </div>
                      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-accent shadow-[0_0_8px_var(--accent-glow)] transition-all duration-1000"
                          style={{ width: `${(op.total / (analytics.totalCost || 1)) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-card p-6 relative overflow-hidden">
                <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-accent/5 rounded-full blur-2xl" />
                <h2 className="text-xs uppercase tracking-widest font-bold text-gray-500 mb-4">Quick Navigation</h2>
                <div className="grid grid-cols-1 gap-2">
                  <Link href="/pipeline" className="p-3 rounded-lg hover:bg-white/5 text-sm text-gray-400 hover:text-white transition-colors flex items-center justify-between group">
                    Pipeline Engine <span className="text-gray-700 group-hover:text-accent">→</span>
                  </Link>
                  <Link href="/listings" className="p-3 rounded-lg hover:bg-white/5 text-sm text-gray-400 hover:text-white transition-colors flex items-center justify-between group">
                    Asset Review <span className="text-gray-700 group-hover:text-accent">→</span>
                  </Link>
                  <Link href="/analytics" className="p-3 rounded-lg hover:bg-white/5 text-sm text-gray-400 hover:text-white transition-colors flex items-center justify-between group">
                    Market Intelligence <span className="text-gray-700 group-hover:text-accent">→</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
