'use client'
import { useState } from 'react'

type Step = 'session' | 'niches' | 'designs' | 'listings' | 'done'

interface Niche {
  id: number
  title: string
  market_score: number
  trends: string
  keyword_gap: string
  product_fit: string
  monthly_est_sales: string
  status: string
}

interface Design {
  id: number
  prompt: string
  image_url: string
  style_tag: string
  cost_eur: number
  status: string
}

interface Listing {
  id: number
  title: string
  description: string
  tags: string
  price_eur: number
  status: string
}

function StepIndicator({ current, steps }: { current: Step; steps: { id: Step; label: string }[] }) {
  const idx = steps.findIndex(s => s.id === current)
  return (
    <div className="flex items-center gap-0 mb-10">
      {steps.map((step, i) => (
        <div key={step.id} className="flex items-center">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${i < idx ? 'bg-green-500/15 text-green-400' :
            i === idx ? 'bg-accent/15 text-accent border border-accent/30' :
              'bg-white/5 text-gray-500'
            }`}>
            <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${i < idx ? 'bg-green-500 text-white' :
              i === idx ? 'bg-accent text-[#0a0f1e]' :
                'bg-white/10 text-gray-400'
              }`}>
              {i < idx ? '✓' : i + 1}
            </span>
            {step.label}
          </div>
          {i < steps.length - 1 && (
            <div className={`w-8 h-px mx-1 ${i < idx ? 'bg-green-500/30' : 'bg-white/10'}`} />
          )}
        </div>
      ))}
    </div>
  )
}
// ... [lines 64-181 skipped for brevity in Instruction but will be preserved in actual tool call if using replace_file_content properly]
// I will use multi_replace for safety or just a very careful replace_file_content.
// Actually multi_replace is better for non-contiguous edits.

const STEPS = [
  { id: 'session' as Step, label: 'Start Session' },
  { id: 'niches' as Step, label: 'Research Niches' },
  { id: 'designs' as Step, label: 'Generate Designs' },
  { id: 'listings' as Step, label: 'Create Listings' },
  { id: 'done' as Step, label: 'Done' },
]

export default function Pipeline() {
  const [step, setStep] = useState<Step>('session')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sessionId, setSessionId] = useState<number | null>(null)
  const [niches, setNiches] = useState<Niche[]>([])
  const [selectedNiche, setSelectedNiche] = useState<Niche | null>(null)
  const [designs, setDesigns] = useState<Design[]>([])
  const [approvedDesigns, setApprovedDesigns] = useState<number[]>([])
  const [listings, setListings] = useState<Listing[]>([])
  const [seed, setSeed] = useState('')
  const [imageProvider, setImageProvider] = useState<'imagen' | 'dalle'>('imagen')

  async function startSession() {
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notes: 'Pipeline session' }) })
      const data = await res.json()
      setSessionId(data.id)
      setStep('niches')
    } catch (e) { setError(String(e)) } finally { setLoading(false) }
  }

  async function runNicheResearch() {
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/niches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, seed: seed || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setNiches(data)
      setStep('niches')
    } catch (e) { setError(String(e)) } finally { setLoading(false) }
  }

  async function approveNiche(niche: Niche) {
    setLoading(true); setError('')
    try {
      await fetch(`/api/niches/${niche.id}/approve`, { method: 'POST' })
      setSelectedNiche(niche)
      setStep('designs')
    } catch (e) { setError(String(e)) } finally { setLoading(false) }
  }

  async function generateDesigns() {
    if (!selectedNiche) return
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nicheId: selectedNiche.id, provider: imageProvider }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setDesigns(data)
      setStep('designs')
    } catch (e) { setError(String(e)) } finally { setLoading(false) }
  }

  async function toggleDesign(id: number, approve: boolean) {
    await fetch(`/api/designs/${id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: approve ? 'approve' : 'reject' }),
    })
    setApprovedDesigns(prev => approve ? [...prev, id] : prev.filter(x => x !== id))
  }

  async function generateListings() {
    setLoading(true); setError('')
    try {
      const toProcess = designs.filter(d => approvedDesigns.includes(d.id))
      const results: Listing[] = []
      for (const design of toProcess) {
        const res = await fetch('/api/listing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ designId: design.id }),
        })
        const data = await res.json()
        if (res.ok) results.push(data)
      }
      setListings(results)
      setStep('listings')
    } catch (e) { setError(String(e)) } finally { setLoading(false) }
  }

  function parseTags(raw: string): string[] {
    try { return JSON.parse(raw) } catch { return [] }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Pipeline</h1>
        <p className="text-gray-400 text-sm mt-1">3-checkpoint workflow: Niche → Designs → Listings</p>
      </div>

      <StepIndicator current={step} steps={STEPS} />

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* ── Step: Start Session ── */}
      {step === 'session' && (
        <div className="bg-charcoal rounded-xl border border-white/5 p-8 max-w-lg shadow-2xl">
          <h2 className="text-lg font-semibold text-white mb-2">Start New Session</h2>
          <p className="text-gray-400 text-sm mb-6">Each session tracks costs, niches, designs, and listings.</p>
          <div className="mb-4">
            <label className="block text-xs text-gray-500 mb-1.5 uppercase tracking-widest">Seed Keywords (optional)</label>
            <input
              type="text"
              value={seed}
              onChange={e => setSeed(e.target.value)}
              placeholder="e.g. nurse humor gifts 2026"
              className="w-full bg-black/20 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-accent"
            />
          </div>
          <button
            onClick={startSession}
            disabled={loading}
            className="w-full py-3 rounded-lg bg-accent text-[#0a0f1e] font-semibold text-sm hover:bg-accent/90 transition-colors disabled:opacity-50"
          >
            {loading ? 'Starting...' : 'Create Session →'}
          </button>
        </div>
      )}

      {/* ── Step: Niche Research ── */}
      {step === 'niches' && (
        <div>
          {niches.length === 0 ? (
            <div className="bg-charcoal rounded-xl border border-white/5 p-8 max-w-lg shadow-2xl">
              <h2 className="text-lg font-semibold text-white mb-2">Research Niches</h2>
              <p className="text-gray-400 text-sm mb-6">
                Claude Sonnet 4.6 will analyze 2026 market trends and propose 5 high-potential, low-competition niches.
              </p>
              <div className="text-xs text-gray-500 mb-6 p-3 bg-black/20 rounded-lg border border-white/10">
                <span className="text-accent">Session #{sessionId}</span> · ~€0.002 · ~15 seconds
              </div>
              <button
                onClick={runNicheResearch}
                disabled={loading}
                className="w-full py-3 rounded-lg bg-accent text-[#0a0f1e] font-semibold text-sm hover:bg-accent/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><div className="w-4 h-4 border-2 border-[#0a0f1e] border-t-transparent rounded-full animate-spin" /> Analyzing market...</>
                ) : '🔍 Research Niches'}
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white">
                  Checkpoint 1 — Pick Your Niche
                </h2>
                <span className="text-xs text-gray-500 bg-charcoal px-3 py-1 rounded-full border border-white/10">
                  {niches.length} proposals
                </span>
              </div>
              <div className="grid gap-4">
                {niches.map((niche) => {
                  const trends: string[] = (() => { try { return JSON.parse(niche.trends) } catch { return [] } })()
                  const keywords: string[] = (() => { try { return JSON.parse(niche.keyword_gap) } catch { return [] } })()
                  const products: string[] = (() => { try { return JSON.parse(niche.product_fit) } catch { return [] } })()
                  return (
                    <div
                      key={niche.id}
                      className="bg-charcoal rounded-xl border border-white/5 p-5 hover:border-accent/30 transition-all shadow-lg shadow-black/20"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-3">
                            <h3 className="font-semibold text-white">{niche.title}</h3>
                            <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${niche.market_score >= 80 ? 'bg-green-500/15 text-green-400' :
                              niche.market_score >= 60 ? 'bg-amber-500/15 text-amber-400' :
                                'bg-red-500/15 text-red-400'
                              }`}>
                              ▲ {niche.market_score}
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-3 text-xs">
                            {trends.length > 0 && (
                              <div>
                                <div className="text-gray-500 mb-1.5 uppercase tracking-widest text-[10px]">Trends</div>
                                {trends.slice(0, 3).map((t, i) => (
                                  <div key={i} className="text-gray-400 mb-0.5">· {t}</div>
                                ))}
                              </div>
                            )}
                            {keywords.length > 0 && (
                              <div>
                                <div className="text-gray-500 mb-1.5 uppercase tracking-widest text-[10px]">Keywords</div>
                                {keywords.slice(0, 3).map((k, i) => (
                                  <div key={i} className="text-accent mb-0.5">"{k}"</div>
                                ))}
                              </div>
                            )}
                            {products.length > 0 && (
                              <div>
                                <div className="text-gray-500 mb-1.5 uppercase tracking-widest text-[10px]">Best Products</div>
                                {products.slice(0, 3).map((p, i) => (
                                  <div key={i} className="text-gray-400 mb-0.5 capitalize">· {p}</div>
                                ))}
                              </div>
                            )}
                          </div>
                          {niche.monthly_est_sales && (
                            <div className="mt-2 text-xs text-green-400">
                              Est. {niche.monthly_est_sales}/month
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => approveNiche(niche)}
                          disabled={loading}
                          className="shrink-0 px-4 py-2 rounded-lg bg-accent/10 border border-accent/20 text-accent hover:bg-accent hover:text-[#0a0f1e] transition-all text-sm font-medium disabled:opacity-50"
                        >
                          Select →
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Step: Generate Designs ── */}
      {step === 'designs' && (
        <div>
          {designs.length === 0 ? (
            <div className="bg-charcoal rounded-xl border border-white/5 p-8 max-w-lg shadow-2xl">
              <h2 className="text-lg font-semibold text-white mb-2">Generate Designs</h2>
              <div className="text-sm text-gray-400 mb-4">
                Selected niche: <span className="text-accent font-medium">{selectedNiche?.title}</span>
              </div>

              {/* Provider toggle */}
              <div className="mb-5">
                <label className="block text-xs text-gray-500 mb-2 uppercase tracking-widest">Image Provider</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setImageProvider('imagen')}
                    className={`flex-1 py-2.5 px-3 rounded-lg border text-xs font-medium transition-all ${imageProvider === 'imagen'
                      ? 'bg-green-500/15 border-green-500/30 text-green-400'
                      : 'bg-white/5 border-white/10 text-gray-500 hover:text-white'
                      }`}
                  >
                    <div className="font-semibold mb-0.5">Imagen 3 Fast ✓</div>
                    <div className="text-[10px] opacity-70">€0.018/img · uses GCP credits</div>
                  </button>
                  <button
                    onClick={() => setImageProvider('dalle')}
                    className={`flex-1 py-2.5 px-3 rounded-lg border text-xs font-medium transition-all ${imageProvider === 'dalle'
                      ? 'bg-accent/15 border-accent/30 text-accent'
                      : 'bg-white/5 border-white/10 text-gray-500 hover:text-white'
                      }`}
                  >
                    <div className="font-semibold mb-0.5">DALL-E 3</div>
                    <div className="text-[10px] opacity-70">€0.037/img · uses OpenAI credits</div>
                  </button>
                </div>
              </div>

              <div className="text-xs text-gray-500 mb-5 p-3 bg-black/20 rounded-lg border border-white/10">
                {imageProvider === 'imagen' ? (
                  <span><span className="text-green-400">Imagen 3 Fast</span> · ~€0.11 for 6 images · uses your GCP credits · ~90 seconds</span>
                ) : (
                  <span><span className="text-accent">DALL-E 3</span> · ~€0.22 for 6 images · uses OpenAI API key · ~2 minutes</span>
                )}
              </div>
              <button
                onClick={generateDesigns}
                disabled={loading}
                className="w-full py-3 rounded-lg bg-accent text-[#0a0f1e] font-semibold text-sm hover:bg-accent/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <><div className="w-4 h-4 border-2 border-[#0a0f1e] border-t-transparent rounded-full animate-spin" /> Generating designs...</>
                ) : '🎨 Generate 6 Designs'}
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white">
                  Checkpoint 2 — Approve Designs
                </h2>
                <span className="text-xs text-gray-500 bg-charcoal px-3 py-1 rounded-full border border-white/10">
                  {approvedDesigns.length}/{designs.length} approved
                </span>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                {designs.map((design) => {
                  const approved = approvedDesigns.includes(design.id)
                  return (
                    <div
                      key={design.id}
                      className={`bg-charcoal rounded-xl border overflow-hidden transition-all shadow-lg shadow-black/20 ${approved ? 'border-green-500/40' : 'border-white/5 hover:border-white/10'
                        }`}
                    >
                      {design.image_url ? (
                        <img
                          src={design.image_url}
                          alt={design.style_tag}
                          className="w-full aspect-square object-cover"
                        />
                      ) : (
                        <div className="w-full aspect-square bg-black/20 flex items-center justify-center text-gray-600 text-sm">
                          Generation failed
                        </div>
                      )}
                      <div className="p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-gray-500 capitalize">{design.style_tag}</span>
                          <span className="text-xs text-accent font-mono">€{design.cost_eur.toFixed(3)}</span>
                        </div>
                        <p className="text-xs text-gray-500 mb-3 line-clamp-2">{design.prompt}</p>
                        <div className="flex gap-2">
                          <button
                            onClick={() => toggleDesign(design.id, !approved)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${approved
                                ? 'bg-green-500/15 text-green-400 border border-green-500/20 hover:bg-red-500/15 hover:text-red-400 hover:border-red-500/20'
                                : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-green-500/15 hover:text-green-400 hover:border-green-500/20'
                              }`}
                          >
                            {approved ? '✓ Approved' : 'Approve'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
              {approvedDesigns.length > 0 && (
                <button
                  onClick={generateListings}
                  disabled={loading}
                  className="px-6 py-3 rounded-lg bg-accent text-[#0a0f1e] font-semibold text-sm hover:bg-accent/90 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {loading ? (
                    <><div className="w-4 h-4 border-2 border-[#0a0f1e] border-t-transparent rounded-full animate-spin" /> Generating listings...</>
                  ) : `📝 Generate Listings for ${approvedDesigns.length} design${approvedDesigns.length > 1 ? 's' : ''} →`}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Step: Listings ── */}
      {step === 'listings' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">
              Checkpoint 3 — Review Listings
            </h2>
            <span className="text-xs text-gray-500 bg-charcoal px-3 py-1 rounded-full border border-white/10">
              {listings.length} listing{listings.length !== 1 ? 's' : ''}
            </span>
          </div>
          <div className="space-y-4 mb-6">
            {listings.map((listing) => {
              const tags = parseTags(listing.tags)
              return (
                <div key={listing.id} className="bg-charcoal rounded-xl border border-white/5 p-6 shadow-lg shadow-black/20">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-medium text-white text-sm leading-snug flex-1 pr-4">{listing.title}</h3>
                    <div className="shrink-0 text-accent font-bold text-xl">€{listing.price_eur}</div>
                  </div>
                  <p className="text-gray-400 text-xs mb-4 leading-relaxed line-clamp-4">{listing.description}</p>
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {tags.map((tag, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-full bg-accent/10 text-accent text-[10px] border border-accent/20">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <span className="px-2 py-0.5 rounded bg-black/20 border border-white/10">Etsy</span>
                    <span>{tags.length}/20 tags</span>
                    <span>{listing.title.length}/140 chars</span>
                    <span className={listing.title.length <= 140 && tags.length === 20 ? 'text-green-400' : 'text-accent'}>
                      {listing.title.length <= 140 && tags.length === 20 ? '✓ SEO OK' : '⚠ Check limits'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
          <button
            onClick={() => setStep('done')}
            className="px-6 py-3 rounded-lg bg-green-500 text-white font-semibold text-sm hover:bg-green-400 transition-colors"
          >
            ✓ Complete Pipeline
          </button>
        </div>
      )}

      {/* ── Done ── */}
      {step === 'done' && (
        <div className="bg-charcoal rounded-xl border border-green-500/20 p-12 text-center max-w-lg shadow-2xl">
          <div className="text-5xl mb-4">🎉</div>
          <h2 className="text-xl font-bold text-white mb-2">Pipeline Complete!</h2>
          <p className="text-gray-400 text-sm mb-6">
            Session #{sessionId} · {listings.length} listings ready · {approvedDesigns.length} designs approved
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => {
                setStep('session'); setSessionId(null); setNiches([]); setSelectedNiche(null)
                setDesigns([]); setApprovedDesigns([]); setListings([]); setSeed('')
              }}
              className="px-5 py-2.5 rounded-lg bg-accent text-[#0a0f1e] font-semibold text-sm hover:bg-accent/90 transition-colors"
            >
              Start New Pipeline
            </button>
            <a href="/listings" className="px-5 py-2.5 rounded-lg bg-white/5 border border-white/10 text-gray-300 text-sm hover:bg-white/10 transition-colors">
              View Listings →
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
