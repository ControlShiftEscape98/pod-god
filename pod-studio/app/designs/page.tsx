'use client'
import { useEffect, useState } from 'react'

interface Design {
  id: number
  niche_id: number
  session_id: number
  prompt: string
  image_url: string
  style_tag: string
  cost_eur: number
  status: string
  created_at: string
}

interface PublishedProduct {
  productId: string
  label: string
  url: string
}

interface ApproveResult {
  design: Design
  printify: {
    products: PublishedProduct[]
    errors: { label: string; error: string }[]
    product_id: string | null
    url: string | null
  } | null
  message?: string
  error?: string
}

type Filter = 'all' | 'pending' | 'approved' | 'rejected'

const STATUS_COLORS: Record<string, string> = {
  approved: 'bg-green-500/15 text-green-400 border-green-500/30',
  rejected: 'bg-red-500/15 text-red-400 border-red-500/20',
  pending: 'bg-gray-500/15 text-gray-400 border-[#374151]',
}

const PRODUCT_CATALOG = [
  { id: 'tshirt', label: 'T-Shirt', price: 12.50, defaultOn: true },
  { id: 'hoodie', label: 'Hoodie', price: 35, defaultOn: true },
  { id: 'tank', label: 'Tank Top', price: 17, defaultOn: false },
  { id: 'sweatshirt', label: 'Sweatshirt', price: 26, defaultOn: false },
  { id: 'mug', label: 'Mug', price: 8, defaultOn: true },
  { id: 'tote', label: 'Tote Bag', price: 17, defaultOn: false },
  { id: 'poster', label: 'Poster', price: 17, defaultOn: false },
]

export default function DesignsPage() {
  const [designs, setDesigns] = useState<Design[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<Filter>('all')
  const [publishing, setPublishing] = useState<Record<number, boolean>>({})
  const [results, setResults] = useState<Record<number, ApproveResult>>({})

  // Modal state
  const [pendingDesign, setPendingDesign] = useState<Design | null>(null)
  const [selected, setSelected] = useState<Record<string, boolean>>({})

  useEffect(() => {
    fetch('/api/designs')
      .then(r => r.json())
      .then(d => { setDesigns(Array.isArray(d) ? d : []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  function openModal(design: Design) {
    const defaults: Record<string, boolean> = {}
    PRODUCT_CATALOG.forEach(p => { defaults[p.id] = p.defaultOn })
    setSelected(defaults)
    setPendingDesign(design)
  }

  function toggleProduct(id: string) {
    setSelected(s => ({ ...s, [id]: !s[id] }))
  }

  const selectedIds = Object.entries(selected).filter(([, v]) => v).map(([k]) => k)
  const totalPrice = PRODUCT_CATALOG
    .filter(p => selected[p.id])
    .reduce((sum, p) => sum + p.price, 0)
    .toFixed(2)

  async function confirmApprove() {
    if (!pendingDesign || selectedIds.length === 0) return
    const design = pendingDesign
    setPendingDesign(null)
    await handleApprove(design, selectedIds)
  }

  async function handleApprove(design: Design, selectedProducts: string[]) {
    setPublishing(p => ({ ...p, [design.id]: true }))
    try {
      const res = await fetch(`/api/designs/${design.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve', selectedProducts }),
      })
      const data: ApproveResult = await res.json()
      setResults(r => ({ ...r, [design.id]: data }))
      setDesigns(prev =>
        prev.map(d => d.id === design.id ? { ...d, status: 'approved' } : d)
      )
    } catch (err) {
      setResults(r => ({ ...r, [design.id]: { design, printify: null, error: String(err) } }))
    } finally {
      setPublishing(p => ({ ...p, [design.id]: false }))
    }
  }

  async function handleReject(design: Design) {
    setPublishing(p => ({ ...p, [design.id]: true }))
    try {
      await fetch(`/api/designs/${design.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject' }),
      })
      setDesigns(prev =>
        prev.map(d => d.id === design.id ? { ...d, status: 'rejected' } : d)
      )
    } finally {
      setPublishing(p => ({ ...p, [design.id]: false }))
    }
  }

  const filtered = filter === 'all' ? designs : designs.filter(d => d.status === filter)
  const counts = { pending: 0, approved: 0, rejected: 0 }
  designs.forEach(d => { if (d.status in counts) counts[d.status as keyof typeof counts]++ })

  return (
    <div>
      {/* ── Product Selection Modal ──────────────────────────────────── */}
      {pendingDesign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-charcoal border border-white/5 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h2 className="text-white font-semibold text-base mb-1">Choose products to publish</h2>
            <p className="text-gray-500 text-xs mb-5">
              One design → multiple products. All publish to Shopify in one click.
            </p>

            <div className="space-y-2 mb-5">
              {PRODUCT_CATALOG.map(p => (
                <button
                  key={p.id}
                  onClick={() => toggleProduct(p.id)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all text-sm ${selected[p.id]
                      ? 'bg-accent/15 border-accent/40 text-white shadow-lg shadow-accent/5'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/20'
                    }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${selected[p.id]
                        ? 'bg-accent border-accent'
                        : 'bg-transparent border-white/20'
                      }`}>
                      {selected[p.id] && (
                        <svg className="w-2.5 h-2.5 text-black" fill="none" viewBox="0 0 10 10">
                          <path d="M1.5 5l2.5 2.5 4.5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                    <span className="font-medium">{p.label}</span>
                  </div>
                  <span className={`text-xs font-mono ${selected[p.id] ? 'text-accent' : 'text-gray-600'}`}>
                    €{p.price}
                  </span>
                </button>
              ))}
            </div>

            {selectedIds.length > 0 && (
              <div className="mb-4 px-4 py-2.5 bg-black/20 rounded-xl border border-white/5 flex items-center justify-between text-xs text-gray-400">
                <span>{selectedIds.length} product{selectedIds.length !== 1 ? 's' : ''} selected</span>
                <span className="text-white font-medium">
                  {selectedIds.map(id => `€${PRODUCT_CATALOG.find(p => p.id === id)?.price}`).join(' + ')} = €{totalPrice} total
                </span>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => setPendingDesign(null)}
                className="flex-1 py-2.5 rounded-xl text-sm text-gray-400 border border-white/10 hover:bg-white/5 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={confirmApprove}
                disabled={selectedIds.length === 0}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-accent/20 text-accent border border-accent/30 hover:bg-accent/30 disabled:opacity-40 transition-all"
              >
                Publish {selectedIds.length > 0 ? `${selectedIds.length} product${selectedIds.length !== 1 ? 's' : ''}` : ''}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Designs</h1>
          <p className="text-gray-400 text-sm mt-1">
            Approve → pick products → all publish to Shopify in one click
          </p>
        </div>
        <div className="flex gap-2">
          {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs capitalize transition-all ${filter === f
                  ? 'bg-accent/15 text-accent border border-accent/20'
                  : 'bg-white/5 text-gray-500 border border-white/10 hover:text-white hover:bg-white/10'
                }`}
            >
              {f}{f !== 'all' && counts[f as keyof typeof counts] > 0 ? ` (${counts[f as keyof typeof counts]})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* ── Grid ────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-charcoal rounded-xl border border-dashed border-white/10 p-12 text-center">
          <div className="text-3xl mb-3">🎨</div>
          <p className="text-gray-400 text-sm">
            {designs.length === 0 ? 'No designs yet. Run the pipeline to generate designs.' : `No ${filter} designs.`}
          </p>
          {designs.length === 0 && (
            <a href="/pipeline" className="inline-block mt-4 px-4 py-2 rounded-lg bg-accent/10 text-accent text-sm border border-accent/20 hover:bg-accent/20 transition-all">
              Go to Pipeline →
            </a>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((design) => {
            const result = results[design.id]
            const isPublishing = publishing[design.id]
            const isPending = design.status === 'pending'

            return (
              <div key={design.id} className={`bg-charcoal rounded-xl border overflow-hidden flex flex-col shadow-lg shadow-black/20 ${STATUS_COLORS[design.status]?.split(' ').find(c => c.startsWith('border')) ?? 'border-white/5'}`}>
                {design.image_url ? (
                  <img src={design.image_url} alt={design.style_tag} className="w-full aspect-square object-cover" />
                ) : (
                  <div className="w-full aspect-square bg-black/20 flex items-center justify-center text-gray-600 text-xs text-center p-3">
                    No image
                  </div>
                )}

                <div className="p-3 flex flex-col gap-2 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500 capitalize">{design.style_tag}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full border capitalize ${STATUS_COLORS[design.status] ?? ''}`}>
                      {design.status}
                    </span>
                  </div>

                  <p className="text-xs text-gray-600 line-clamp-2">{design.prompt}</p>
                  <div className="text-[10px] text-gray-600 font-mono">€{design.cost_eur.toFixed(3)}</div>

                  {isPending && (
                    <div className="flex gap-1.5 mt-auto">
                      <button
                        onClick={() => openModal(design)}
                        disabled={isPublishing}
                        className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-green-500/15 text-green-400 border border-green-500/30 hover:bg-green-500/25 disabled:opacity-50 transition-all"
                      >
                        {isPublishing ? (
                          <span className="flex items-center justify-center gap-1">
                            <span className="w-3 h-3 border border-green-400 border-t-transparent rounded-full animate-spin inline-block" />
                            Publishing…
                          </span>
                        ) : '✓ Approve'}
                      </button>
                      <button
                        onClick={() => handleReject(design)}
                        disabled={isPublishing}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 disabled:opacity-50 transition-all"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {/* Results */}
                  {result && (
                    <div className="mt-1 space-y-1">
                      {result.error && (
                        <div className="p-2 rounded-lg text-[10px] bg-red-500/10 text-red-400">
                          Error: {result.error}
                        </div>
                      )}
                      {result.printify?.products?.map(p => (
                        <a
                          key={p.productId}
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-2 rounded-lg text-[10px] bg-green-500/10 text-green-400 hover:bg-green-500/15"
                        >
                          <span>{p.label}</span>
                          <span className="underline">Live ↗</span>
                        </a>
                      ))}
                      {result.printify?.errors?.map((e, i) => (
                        <div key={i} className="p-2 rounded-lg text-[10px] bg-red-500/10 text-red-400">
                          {e.label}: {e.error}
                        </div>
                      ))}
                      {result.message && (
                        <div className="p-2 rounded-lg text-[10px] bg-yellow-500/10 text-yellow-400">
                          {result.message}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
