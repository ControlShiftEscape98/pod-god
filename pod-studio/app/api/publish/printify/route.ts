import { NextRequest, NextResponse } from 'next/server'
import { uploadDesignImage, createAndPublish } from '@/lib/printify'
import { getListingByDesignId, markListingPublished, saveListing, getNiche } from '@/lib/db'
import { generateListingCopy } from '@/lib/anthropic'
import Database from 'better-sqlite3'
import path from 'path'

function getDesignById(id: number) {
  const db = new Database(path.join(process.cwd(), 'data', 'pod-studio.db'))
  return db.prepare('SELECT * FROM designs WHERE id = ?').get(id) as {
    id: number; niche_id: number; session_id: number; prompt: string; image_url: string; cost_eur: number
  } | undefined
}

export async function POST(req: NextRequest) {
  if (!process.env.PRINTIFY_API_TOKEN || !process.env.PRINTIFY_SHOP_ID) {
    return NextResponse.json({
      error: 'Printify not configured',
      setup: 'Visit /api/auth/printify to discover your shop ID, then add PRINTIFY_API_TOKEN and PRINTIFY_SHOP_ID to .env',
    }, { status: 503 })
  }

  try {
    const { designId } = await req.json() as { designId: number }

    const design = getDesignById(designId)
    if (!design) return NextResponse.json({ error: 'Design not found' }, { status: 404 })

    // Get or generate listing copy
    let listing = getListingByDesignId(designId)
    if (!listing) {
      const niche = getNiche(design.niche_id)
      if (!niche) return NextResponse.json({ error: 'Niche not found' }, { status: 404 })
      const copy = await generateListingCopy(niche.title, design.prompt, design.cost_eur, design.session_id)
      listing = saveListing(design.session_id, designId, copy)
    }

    const tags: string[] = JSON.parse(listing.tags || '[]')

    // Upload image to Printify
    const imageId = await uploadDesignImage(design.image_url)

    // Create product + publish to Shopify via Printify
    const { product_id } = await createAndPublish({
      title: listing.title,
      description: listing.description,
      tags,
      price_eur: listing.price_eur,
      imageId,
    })

    markListingPublished(listing.id, product_id)

    return NextResponse.json({
      ok: true,
      product_id,
      printify_url: `https://printify.com/app/editor/${product_id}`,
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
