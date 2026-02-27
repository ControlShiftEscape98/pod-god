import { NextRequest, NextResponse } from 'next/server'
import { approveDesign, rejectDesign, getListingByDesignId, saveListing, markListingPublished, getNiche } from '@/lib/db'
import { generateListingCopy } from '@/lib/anthropic'
import { uploadDesignImage, createAndPublish } from '@/lib/printify'
import { getProduct, PRODUCT_CATALOG } from '@/lib/products'
import Database from 'better-sqlite3'
import path from 'path'

function getDesignById(id: number) {
  const db = new Database(path.join(process.cwd(), 'data', 'pod-studio.db'))
  return db.prepare('SELECT * FROM designs WHERE id = ?').get(id) as {
    id: number; niche_id: number; session_id: number; prompt: string; image_url: string; cost_eur: number
  } | undefined
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json().catch(() => ({}))
    const action = (body as { action?: string }).action ?? 'approve'
    const designId = Number(params.id)

    // selectedProducts: array of product IDs from PRODUCT_CATALOG (e.g. ['tshirt','mug','hoodie'])
    // Falls back to just the default t-shirt if not provided
    const selectedProducts: string[] = (body as { selectedProducts?: string[] }).selectedProducts
      ?? ['tshirt']

    if (action === 'reject') {
      rejectDesign(designId)
      return NextResponse.json({ status: 'rejected' })
    }

    // Approve design
    const design = approveDesign(designId)

    // If Printify is configured, auto-publish
    if (!process.env.PRINTIFY_API_TOKEN || !process.env.PRINTIFY_SHOP_ID) {
      return NextResponse.json({ design, printify: null, message: 'Approved. Add PRINTIFY_API_TOKEN + PRINTIFY_SHOP_ID to enable auto-publish.' })
    }

    const rawDesign = getDesignById(designId)
    if (!rawDesign) return NextResponse.json({ design, printify: null })

    // Get or create listing copy (shared across all product types)
    let listing = getListingByDesignId(designId)
    if (!listing) {
      const niche = getNiche(rawDesign.niche_id)
      if (niche) {
        const copy = await generateListingCopy(niche.title, rawDesign.prompt, rawDesign.cost_eur, rawDesign.session_id)
        listing = saveListing(rawDesign.session_id, designId, copy)
      }
    }

    if (!listing) {
      return NextResponse.json({ design, printify: null, message: 'Approved but could not generate listing copy for Printify.' })
    }

    const tags: string[] = JSON.parse(listing.tags || '[]')

    // Upload image once — reuse the same Printify image ID for all products
    const imageId = await uploadDesignImage(rawDesign.image_url)

    // Create one Printify product per selected product type
    const publishedProducts: { productId: string; label: string; url: string }[] = []
    const errors: { label: string; error: string }[] = []

    for (const productId of selectedProducts) {
      const productCfg = getProduct(productId)
      if (!productCfg) continue

      try {
        const { product_id } = await createAndPublish({
          title: `${listing.title} — ${productCfg.label}`,
          description: listing.description,
          tags,
          price_eur: productCfg.priceEur,
          imageId,
          blueprintId: productCfg.blueprintId,
          printProviderId: productCfg.printProviderId,
        })

        // Mark the first product as the "primary" listing reference
        if (publishedProducts.length === 0) {
          markListingPublished(listing.id, product_id)
        }

        publishedProducts.push({
          productId: product_id,
          label: productCfg.label,
          url: `https://printify.com/app/editor/${product_id}`,
        })
      } catch (err) {
        errors.push({ label: productCfg.label, error: String(err) })
      }
    }

    return NextResponse.json({
      design,
      listing,
      printify: {
        products: publishedProducts,
        errors,
        // convenience: first product URL for backwards compat
        product_id: publishedProducts[0]?.productId ?? null,
        url: publishedProducts[0]?.url ?? null,
      },
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
