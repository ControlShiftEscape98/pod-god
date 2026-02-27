import { NextRequest, NextResponse } from 'next/server'
import { saveDesigns, getNiche } from '@/lib/db'
import { generateDesignPrompts } from '@/lib/anthropic'
import { generateImagesWithImagen } from '@/lib/imagen'
import { generateImages as generateWithDalle } from '@/lib/openai'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { nicheId, quality, provider = 'imagen' } = body as {
      nicheId: number
      quality?: 'standard' | 'hd'
      provider?: 'imagen' | 'dalle'
    }

    if (!nicheId) {
      return NextResponse.json({ error: 'nicheId required' }, { status: 400 })
    }

    const niche = getNiche(nicheId)
    if (!niche) {
      return NextResponse.json({ error: 'Niche not found' }, { status: 404 })
    }

    // Step 1: Claude generates 6 diverse image prompts
    const { prompts, style_tags } = await generateDesignPrompts(niche.title, niche.session_id)

    // Step 2: Generate images — Imagen 3 Fast (GCP credits) or DALL-E 3
    let designs
    if (provider === 'dalle') {
      designs = await generateWithDalle(prompts, style_tags, niche.session_id, quality ?? 'standard')
    } else {
      // Default: Imagen 3 Fast via Vertex AI — ~€0.018/image, uses GCP credits
      designs = await generateImagesWithImagen(prompts, style_tags, niche.session_id)
    }

    // Step 3: Save to DB
    const saved = saveDesigns(niche.session_id, nicheId, designs)

    return NextResponse.json(saved, { status: 201 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
