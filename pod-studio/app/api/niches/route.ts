import { NextRequest, NextResponse } from 'next/server'
import { getNiches, saveNiches } from '@/lib/db'
import { researchNiches } from '@/lib/anthropic'

export async function GET(req: NextRequest) {
  try {
    const sessionId = req.nextUrl.searchParams.get('sessionId')
    const niches = getNiches(sessionId ? Number(sessionId) : undefined)
    return NextResponse.json(niches)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { sessionId, seed } = body as { sessionId: number; seed?: string }

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId required' }, { status: 400 })
    }

    const proposals = await researchNiches(seed, sessionId)
    const niches = saveNiches(sessionId, proposals)

    return NextResponse.json(niches, { status: 201 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
