import { NextRequest, NextResponse } from 'next/server'
import { createDraftListing, uploadListingImage, activateListing } from '@/lib/etsy'
import Database from 'better-sqlite3'
import path from 'path'

function getListingAndDesign(listingId: number) {
  const db = new Database(path.join(process.cwd(), 'data', 'pod-studio.db'))
  const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId) as {
    id: number; title: string; description: string; tags: string; price_eur: number; design_id: number; status: string
  } | undefined
  if (!listing) return null
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(listing.design_id) as {
    image_url: string
  } | undefined
  return { listing, design }
}

function markPublished(listingId: number, externalId: number, platform: string) {
  const db = new Database(path.join(process.cwd(), 'data', 'pod-studio.db'))
  db.prepare("UPDATE listings SET status = 'published' WHERE id = ?").run(listingId)
  db.prepare(
    "INSERT INTO cost_log (provider, operation, cost_eur, session_id) VALUES (?, ?, 0, (SELECT session_id FROM listings WHERE id = ?))"
  ).run(platform, `published_listing_${externalId}`, listingId)
}

export async function POST(req: NextRequest) {
  if (!process.env.ETSY_API_KEY || !process.env.ETSY_ACCESS_TOKEN || !process.env.ETSY_SHOP_ID) {
    return NextResponse.json({
      error: 'Etsy credentials not configured',
      setup: 'Add ETSY_API_KEY, ETSY_ACCESS_TOKEN, ETSY_SHOP_ID to .env',
    }, { status: 503 })
  }

  try {
    const body = await req.json()
    const { listingId, publishNow = false } = body as { listingId: number; publishNow?: boolean }

    const row = getListingAndDesign(listingId)
    if (!row) return NextResponse.json({ error: 'Listing not found' }, { status: 404 })

    const { listing, design } = row
    const tags: string[] = JSON.parse(listing.tags || '[]')

    // Step 1: Create draft on Etsy
    const { listing_id } = await createDraftListing({
      title: listing.title,
      description: listing.description,
      tags,
      price_eur: listing.price_eur,
    })

    // Step 2: Upload image if we have one locally
    if (design?.image_url?.startsWith('/generated/')) {
      await uploadListingImage(listing_id, design.image_url)
    }

    // Step 3: Optionally activate (publish) immediately
    if (publishNow) {
      await activateListing(listing_id)
    }

    markPublished(listing.id, listing_id, 'etsy')

    return NextResponse.json({
      ok: true,
      listing_id,
      status: publishNow ? 'active' : 'draft',
      etsy_url: publishNow
        ? `https://www.etsy.com/listing/${listing_id}`
        : `https://www.etsy.com/your/shops/listings/${listing_id}/edit`,
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
