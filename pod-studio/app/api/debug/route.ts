import { NextResponse } from 'next/server'

export async function GET() {
  const steps: string[] = []
  try {
    steps.push('start')
    const { createSession } = await import('@/lib/db')
    steps.push('db ok')
    const { researchNiches } = await import('@/lib/anthropic')
    steps.push('anthropic imported')
    const { generateImagesWithImagen } = await import('@/lib/imagen')
    steps.push('imagen imported')
    steps.push('all imports ok')
    return NextResponse.json({ ok: true, steps })
  } catch (err) {
    return NextResponse.json({ ok: false, steps, error: String(err) })
  }
}
