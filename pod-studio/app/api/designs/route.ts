import { NextRequest, NextResponse } from 'next/server'
import { getDesigns } from '@/lib/db'
import fs from 'fs'
import path from 'path'

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url)
    const filePath = url.searchParams.get('path')

    if (filePath) {
      if (!fs.existsSync(filePath)) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 })
      }
      const fileBuffer = fs.readFileSync(filePath)
      const ext = path.extname(filePath).toLowerCase()
      const contentType = ext === '.png' ? 'image/png' : 'image/jpeg'

      return new Response(fileBuffer, {
        headers: { 'Content-Type': contentType }
      })
    }

    const sessionId = req.nextUrl.searchParams.get('sessionId')
    const designs = getDesigns(sessionId ? Number(sessionId) : undefined)
    return NextResponse.json(designs)
  } catch (err) {
    console.error('GET /api/designs error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
