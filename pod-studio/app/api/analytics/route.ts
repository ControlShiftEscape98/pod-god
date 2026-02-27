import { NextResponse } from 'next/server'
import { getAnalytics } from '@/lib/db'

export async function GET() {
  try {
    const data = getAnalytics()
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
