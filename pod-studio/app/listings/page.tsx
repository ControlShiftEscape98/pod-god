'use client'
import { useEffect, useState } from 'react'

interface Listing {
  id?: number
  design_id: string
  niche_id: string
  title: string
  description: string
  tags: string[] | string
  product_type: string
  image_url: string
  status?: string
}

export default function ListingsPage() {
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/listing')
      .then(r => r.json())
      .then(d => { setListings(Array.isArray(d) ? d : []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  const getTags = (l: Listing) => {
    if (Array.isArray(l.tags)) return l.tags
    try { return JSON.parse(l.tags) } catch { return [] }
  }

  const approve = async (listing: Listing) => {
    try {
      const res = await fetch('/api/listing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing.id,
          // If no id (from JSON source), send the full object to sync into DB
          listing: listing.id ? undefined : listing
        })
      })
      if (res.ok) {
        const updated = await res.json()
        setListings(prev => prev.map(l => {
          // Robust matching: by ID or by image_url
          const isMatch = (l.id && updated.id && l.id === updated.id) ||
            (l.image_url === updated.image_url) ||
            (l.design_id === String(updated.design_id))
          return isMatch ? { ...l, ...updated, source: 'db' } : l
        }))
      }
    } catch (err) {
      console.error('Approval failed:', err)
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex justify-between items-end mb-10">
        <div>
          <h1 className="text-4xl font-black text-white tracking-tight">Asset Review</h1>
          <p className="text-gray-500 text-sm mt-2">Fine-tune and approve AI-generated market listings.</p>
        </div>
        <div className="flex gap-4 items-center">
          <div className="px-4 py-2 bg-white/5 border border-white/5 rounded-full text-[10px] uppercase tracking-widest font-bold text-gray-500">
            {listings.length} Ready for Review
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      ) : listings.length === 0 ? (
        <div className="glass-card p-16 text-center border-dashed">
          <div className="text-5xl mb-6">📦</div>
          <h3 className="text-xl font-bold text-white mb-2">No Assets Detected</h3>
          <p className="text-gray-500 text-sm mb-8">Run the pipeline to generate niche designs and copywriting assets.</p>
          <a href="/" className="premium-btn">Launch Automation</a>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {listings.map((listing, idx) => {
            const tags = getTags(listing)
            const id = listing.id ? String(listing.id) : (listing.image_url || String(idx))
            const isExpanded = expanded === id
            const isSynced = (listing as any).source !== 'json'

            return (
              <div key={id} className="glass-card overflow-hidden flex flex-col group">
                <div className="aspect-square relative overflow-hidden bg-black/40">
                  <img
                    src={`/api/designs?path=${encodeURIComponent(listing.image_url)}`}
                    alt={listing.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute top-4 left-4 flex gap-2">
                    <span className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[10px] uppercase tracking-widest font-bold text-accent">
                      {listing.product_type}
                    </span>
                    {isSynced && (
                      <span className="px-3 py-1 rounded-full bg-green-500/20 backdrop-blur-md border border-green-500/20 text-[10px] uppercase tracking-widest font-bold text-green-400">
                        Synced
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <h3 className="text-lg font-bold text-white line-clamp-2 leading-tight">
                      {listing.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-6">
                    {tags.slice(0, 5).map((tag: string, i: number) => (
                      <span key={i} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/5 text-[10px] text-gray-400">
                        {tag}
                      </span>
                    ))}
                    {tags.length > 5 && (
                      <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/5 text-[10px] text-gray-500">
                        +{tags.length - 5} more
                      </span>
                    )}
                  </div>

                  <div className="mt-auto pt-6 border-t border-white/5 flex gap-3">
                    <button
                      onClick={() => setExpanded(isExpanded ? null : id)}
                      className="flex-1 px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white text-xs font-bold hover:bg-white/10 transition-colors"
                    >
                      {isExpanded ? 'Collapse' : 'Full Preview'}
                    </button>
                    <button
                      onClick={() => approve(listing)}
                      disabled={listing.status === 'approved'}
                      className={`flex-1 !py-2 !text-xs ${listing.status === 'approved' ? 'bg-green-500/20 text-green-400 border-green-500/20 cursor-default' : 'premium-btn'}`}
                    >
                      {listing.status === 'approved' ? 'Approved ✓' : 'Approve Asset'}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-6 pb-8 space-y-6 bg-white/[0.02]">
                    <div>
                      <h4 className="text-[10px] uppercase tracking-widest font-bold text-gray-500 mb-2">Description</h4>
                      <p className="text-sm text-gray-400 leading-relaxed font-medium">
                        {listing.description}
                      </p>
                    </div>
                    <div>
                      <h4 className="text-[10px] uppercase tracking-widest font-bold text-gray-500 mb-3">All Tags</h4>
                      <div className="flex flex-wrap gap-2">
                        {tags.map((tag: string, i: number) => (
                          <span key={i} className="px-3 py-1 rounded-full bg-accent/5 border border-accent/10 text-xs text-accent">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
