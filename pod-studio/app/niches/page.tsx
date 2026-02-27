'use client'
import { useEffect, useState } from 'react'

interface Niche {
  id: number
  session_id: number
  title: string
  market_score: number
  trends: string
  keyword_gap: string
  product_fit: string
  monthly_est_sales: string
  status: string
  created_at: string
}

function parseJSON(raw: string, fallback: string[] = []): string[] {
  try { return JSON.parse(raw) } catch { return fallback }
}

const STATUS_STYLES: Record<string, string> = {
  approved: 'bg-green-500/15 text-green-400 border-green-500/20',
  rejected: 'bg-red-500/15 text-red-400 border-red-500/20',
  proposed: 'bg-accent/15 text-accent border-accent/20',
}

export default function NichesPage() {
  const [niches, setNiches] = useState<Niche[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/niches')
      .then(r => r.json())
      .then(d => { setNiches(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Niches</h1>
        <p className="text-gray-400 text-sm mt-1">All researched niches across sessions</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      ) : niches.length === 0 ? (
        <div className="bg-charcoal rounded-xl border border-dashed border-white/10 p-12 text-center">
          <div className="text-3xl mb-3">🎯</div>
          <p className="text-gray-400 text-sm">No niches yet. Start a pipeline to research niches.</p>
          <a href="/pipeline" className="inline-block mt-4 px-4 py-2 rounded-lg bg-accent/10 text-accent text-sm border border-accent/20 hover:bg-accent/20 transition-all">
            Go to Pipeline →
          </a>
        </div>
      ) : (
        <div className="space-y-4">
          {niches.map((niche) => {
            const trends = parseJSON(niche.trends)
            const keywords = parseJSON(niche.keyword_gap)
            const products = parseJSON(niche.product_fit)
            return (
              <div key={niche.id} className="bg-charcoal rounded-xl border border-white/5 p-5 shadow-lg shadow-black/20">
                <div className="flex items-center gap-3 mb-3">
                  <h3 className="font-semibold text-white">{niche.title}</h3>
                  <div className={`px-2 py-0.5 rounded-full text-xs font-bold border ${niche.market_score >= 80 ? 'bg-green-500/15 text-green-400 border-green-500/20' :
                    niche.market_score >= 60 ? 'bg-amber-500/15 text-amber-400 border-amber-500/20' :
                      'bg-red-500/15 text-red-400 border-red-500/20'
                    }`}>
                    ▲ {niche.market_score}
                  </div>
                  <div className={`ml-auto px-2 py-0.5 rounded-full text-xs border capitalize ${STATUS_STYLES[niche.status] ?? STATUS_STYLES.proposed}`}>
                    {niche.status}
                  </div>
                  <span className="text-xs text-gray-600">Session #{niche.session_id}</span>
                </div>
                <div className="grid grid-cols-4 gap-4 text-xs">
                  <div>
                    <div className="text-gray-600 uppercase tracking-widest text-[10px] mb-1.5">Trend Signals</div>
                    {trends.map((t, i) => <div key={i} className="text-gray-400 mb-0.5">· {t}</div>)}
                  </div>
                  <div>
                    <div className="text-gray-600 uppercase tracking-widest text-[10px] mb-1.5">Keyword Gap</div>
                    {keywords.map((k, i) => <div key={i} className="text-accent mb-0.5">"{k}"</div>)}
                  </div>
                  <div>
                    <div className="text-gray-600 uppercase tracking-widest text-[10px] mb-1.5">Best Products</div>
                    {products.map((p, i) => <div key={i} className="text-gray-400 mb-0.5 capitalize">· {p}</div>)}
                  </div>
                  <div>
                    <div className="text-gray-600 uppercase tracking-widest text-[10px] mb-1.5">Est. Monthly Sales</div>
                    <div className="text-green-400 font-medium">{niche.monthly_est_sales || 'N/A'}</div>
                    <div className="text-gray-600 text-[10px] mt-2">{niche.created_at.slice(0, 10)}</div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
