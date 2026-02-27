import { NextRequest, NextResponse } from 'next/server'
import { createDraftProduct } from '@/lib/shopify'
import Database from 'better-sqlite3'
import path from 'path'

function getListingAndDesign(listingId: number) {
  const db = new Database(path.join(process.cwd(), 'data', 'pod-studio.db'))
  const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId) as {
    id: number; title: string; description: string; tags: string; price_eur: number; design_id: number
  } | undefined
  if (!listing) return null
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(listing.design_id) as {
    image_url: string
  } | undefined
  return { listing, design }
}

export async function POST(req: NextRequest) {
  if (!process.env.SHOPIFY_STORE_URL || !process.env.SHOPIFY_ACCESS_TOKEN) {
    return NextResponse.json({
      error: 'Shopify credentials not configured',
      setup: 'Add SHOPIFY_STORE_URL and SHOPIFY_ACCESS_TOKEN to .env',
    }, { status: 503 })
  }

  try {
    const body = await req.json()
    const { listingId } = body as { listingId: number }

    const row = getListingAndDesign(listingId)
    if (!row) return NextResponse.json({ error: 'Listing not found' }, { status: 404 })

    const { listing, design } = row
    const tags: string[] = JSON.parse(listing.tags || '[]')

    const { product_id, admin_url } = await createDraftProduct({
      title: listing.title,
      description: listing.description,
      tags,
      price_eur: listing.price_eur,
      imageUrl: design?.image_url,
    })

    // Mark published in DB
    const db = new Database(path.join(process.cwd(), 'data', 'pod-studio.db'))
    db.prepare("UPDATE listings SET status = 'published' WHERE id = ?").run(listing.id)

    return NextResponse.json({ ok: true, product_id, admin_url })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
