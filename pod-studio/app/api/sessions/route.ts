import { NextRequest, NextResponse } from 'next/server'
import { createSession, getSessions } from '@/lib/db'

export async function GET() {
  try {
    const sessions = getSessions()
    return NextResponse.json(sessions)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const session = createSession(body.notes)
    return NextResponse.json(session, { status: 201 })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
