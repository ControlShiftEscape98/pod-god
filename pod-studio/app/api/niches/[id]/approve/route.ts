import { NextRequest, NextResponse } from 'next/server'
import { approveNiche } from '@/lib/db'

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const niche = approveNiche(Number(params.id))
    return NextResponse.json(niche)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
