'use client'
import { useEffect, useState } from 'react'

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

function Bar({ value, max, color = '#ff6b00' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0
  return (
    <div className="h-2 bg-black/20 rounded-full overflow-hidden border border-white/5">
      <div className="h-full rounded-full transition-all shadow-[0_0_10px_rgba(255,107,0,0.2)]" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  )
}

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/analytics')
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  const fmt = (n: number) => `€${n.toFixed(3)}`
  const fmt2 = (n: number) => `€${n.toFixed(2)}`

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const maxCost = data ? Math.max(...data.recentCosts.map(c => c.total), 0.001) : 1

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <p className="text-gray-400 text-sm mt-1">Cost tracking and ROI analysis</p>
      </div>

      {!data || data.totalDesigns === 0 ? (
        <div className="bg-charcoal rounded-xl border border-dashed border-white/10 p-12 text-center shadow-xl">
          <div className="text-3xl mb-3">📊</div>
          <p className="text-gray-400 text-sm">No data yet. Run a pipeline to start tracking costs.</p>
        </div>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-charcoal rounded-xl border border-accent/20 p-5 shadow-lg shadow-black/20">
              <div className="text-xs text-gray-500 uppercase tracking-widest mb-2">Total AI Cost</div>
              <div className="text-2xl font-bold text-accent">{fmt2(data.totalCost)}</div>
              <div className="text-xs text-gray-500 mt-1">{fmt(data.costPerDesign)} per approved design</div>
            </div>
            <div className="bg-charcoal rounded-xl border border-white/5 p-5 shadow-lg shadow-black/20">
              <div className="text-xs text-gray-500 uppercase tracking-widest mb-2">Designs</div>
              <div className="text-2xl font-bold text-white">{data.totalDesigns}</div>
              <div className="text-xs text-gray-500 mt-1">{data.approvedDesigns} approved · {data.approvalRate}% rate</div>
            </div>
            <div className="bg-charcoal rounded-xl border border-white/5 p-5 shadow-lg shadow-black/20">
              <div className="text-xs text-gray-500 uppercase tracking-widest mb-2">Listings</div>
              <div className="text-2xl font-bold text-white">{data.totalListings}</div>
              <div className="text-xs text-gray-500 mt-1">Ready to publish</div>
            </div>
            <div className={`bg-charcoal rounded-xl border p-5 shadow-lg shadow-black/20 ${data.totalRevenue > 0 ? 'border-green-500/20' : 'border-white/5'
              }`}>
              <div className="text-xs text-gray-500 uppercase tracking-widest mb-2">Revenue</div>
              <div className={`text-2xl font-bold ${data.totalRevenue > 0 ? 'text-green-400' : 'text-gray-600'}`}>
                {fmt2(data.totalRevenue)}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {data.roi !== 0 ? `${data.roi.toFixed(0)}% ROI` : 'Awaiting first sale'}
              </div>
            </div>
          </div>

          {/* Cost Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-charcoal rounded-xl border border-white/5 p-6 shadow-lg shadow-black/20">
              <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Cost by Operation</h2>
              <div className="space-y-4">
                {data.costByOp.map((item) => {
                  const pct = data.totalCost > 0 ? (item.total / data.totalCost) * 100 : 0
                  const colors: Record<string, string> = {
                    image_generation: '#ff6b00',
                    niche_research: '#10b981',
                    design_prompts: '#f59e0b',
                    listing_copy: '#ff6b00',
                  }
                  const color = colors[item.operation] ?? '#6b7280'
                  return (
                    <div key={item.operation}>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-gray-400 capitalize">{item.operation.replace(/_/g, ' ')}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-gray-500">{pct.toFixed(0)}%</span>
                          <span className="text-white font-mono">{fmt2(item.total)}</span>
                        </div>
                      </div>
                      <Bar value={item.total} max={data.totalCost} color={color} />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-charcoal rounded-xl border border-white/5 p-6 shadow-lg shadow-black/20">
              <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Daily Cost (Last 14 Days)</h2>
              {data.recentCosts.length === 0 ? (
                <div className="text-gray-600 text-sm text-center py-8">No cost data yet</div>
              ) : (
                <div className="space-y-2">
                  {data.recentCosts.slice(-14).map((item) => (
                    <div key={item.day} className="flex items-center gap-3">
                      <span className="text-xs text-gray-600 w-20 font-mono">{item.day.slice(5)}</span>
                      <div className="flex-1">
                        <Bar value={item.total} max={maxCost} color="#f97316" />
                      </div>
                      <span className="text-xs text-gray-400 font-mono w-16 text-right">{fmt(item.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Unit Economics */}
          <div className="bg-charcoal rounded-xl border border-white/5 p-6 shadow-lg shadow-black/20">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Unit Economics</h2>
            <div className="grid grid-cols-3 gap-6 text-sm">
              <div>
                <div className="text-gray-500 text-xs mb-1">AI Cost per Design</div>
                <div className="text-white font-mono text-lg">{fmt(data.costPerDesign)}</div>
                <div className="text-xs text-gray-600 mt-0.5">niche + prompts + image + listing</div>
              </div>
              <div>
                <div className="text-gray-500 text-xs mb-1">Approval Rate</div>
                <div className={`font-mono text-lg ${data.approvalRate >= 50 ? 'text-green-400' : 'text-amber-400'}`}>
                  {data.approvalRate}%
                </div>
                <div className="text-xs text-gray-600 mt-0.5">{data.approvedDesigns} of {data.totalDesigns} kept</div>
              </div>
              <div>
                <div className="text-gray-500 text-xs mb-1">Break-even Sales</div>
                <div className="text-white font-mono text-lg">
                  {data.totalCost > 0 ? Math.ceil(data.totalCost / 5) : 0}
                </div>
                <div className="text-xs text-gray-600 mt-0.5">at €5 profit per sale</div>
              </div>
            </div>
          </div>
        </>
      )
      }
    </div>
  )
}
