import { NextRequest, NextResponse } from 'next/server'
import { saveListing, getListings, approveListing, getNiche } from '@/lib/db'
import { generateListingCopy } from '@/lib/anthropic'
import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

function getDesignById(id: number) {
  const db = new Database(path.join(process.cwd(), 'data', 'pod-studio.db'))
  return db.prepare('SELECT * FROM designs WHERE id = ?').get(id) as {
    id: number; niche_id: number; session_id: number; prompt: string; cost_eur: number
  } | undefined
}

export async function GET(req: NextRequest) {
  try {
    const sessionId = req.nextUrl.searchParams.get('sessionId')
    const dbListings = getListings(sessionId ? Number(sessionId) : undefined)

    const db = new Database(path.join(process.cwd(), 'data', 'pod-studio.db'))
    const dbListingsWithImages = dbListings.map(l => {
      const design = db.prepare('SELECT image_url FROM designs WHERE id = ?').get(l.design_id) as any
      return { ...l, image_url: design?.image_url ?? null }
    })

    // Fallback/Merge with output/listings.json
    let merged = [...dbListingsWithImages]
    const listingsPath = path.join(process.cwd(), 'output', 'listings.json')

    if (fs.existsSync(listingsPath)) {
      const jsonStr = fs.readFileSync(listingsPath, 'utf8')
      const jsonListings = JSON.parse(jsonStr)

      for (const jl of jsonListings) {
        // Check if already in DB (by image_url)
        const exists = dbListingsWithImages.some(dbl => dbl.image_url === jl.image_url)
        if (!exists) {
          merged.push({
            ...jl,
            status: 'draft', // Mark as draft since not in DB yet
            source: 'json'   // Marker for frontend
          })
        }
      }
    }

    return NextResponse.json(merged)
  } catch (err) {
    console.error('GET /api/listing error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { designId } = body as { designId: number }

    if (!designId) {
      return NextResponse.json({ error: 'designId required' }, { status: 400 })
    }

    const design = getDesignById(designId)
    if (!design) {
      return NextResponse.json({ error: 'Design not found' }, { status: 404 })
    }

    const niche = getNiche(design.niche_id)
    if (!niche) {
      return NextResponse.json({ error: 'Niche not found' }, { status: 404 })
    }

    // Generate SEO-optimized Etsy copy with Claude
    const listing = await generateListingCopy(
      niche.title,
      design.prompt,
      design.cost_eur,
      design.session_id
    )

    const saved = saveListing(design.session_id, designId, listing)
    return NextResponse.json(saved, { status: 201 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json()
    const { listingId, listing: incomingListing } = body as { listingId?: number; listing?: any }

    if (listingId) {
      const listing = approveListing(listingId)
      return NextResponse.json(listing)
    }

    if (incomingListing) {
      // Sync JSON listing to DB
      const db = new Database(path.join(process.cwd(), 'data', 'pod-studio.db'))

      // 1. Find or create niche (approximate by title)
      let niche = db.prepare('SELECT * FROM niches WHERE title = ?').get(incomingListing.niche_id) as any
      if (!niche) {
        const result = db.prepare('INSERT INTO niches (title, session_id, status) VALUES (?, 1, "approved")')
          .run(incomingListing.niche_id)
        niche = { id: result.lastInsertRowid }
      }

      // 2. Find or create design
      let design = db.prepare('SELECT * FROM designs WHERE image_url = ?').get(incomingListing.image_url) as any
      if (!design) {
        const result = db.prepare('INSERT INTO designs (niche_id, session_id, prompt, image_url, status) VALUES (?, 1, ?, ?, "approved")')
          .run(niche.id, incomingListing.title, incomingListing.image_url)
        design = { id: result.lastInsertRowid }
      }

      // 3. Save listing
      const saved = saveListing(1, design.id, {
        title: incomingListing.title,
        description: incomingListing.description,
        tags: Array.isArray(incomingListing.tags) ? incomingListing.tags : JSON.parse(incomingListing.tags),
        price_eur: 12.50, // default t-shirt price (1+2+5+0=8 ✓)
        platform: 'etsy'
      })

      // 4. Mark approved
      const approved = approveListing(saved.id)
      return NextResponse.json({ ...approved, image_url: incomingListing.image_url })
    }

    return NextResponse.json({ error: 'listingId or listing object required' }, { status: 400 })
  } catch (err) {
    console.error('PATCH /api/listing error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
