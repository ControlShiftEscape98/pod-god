import { NextRequest, NextResponse } from 'next/server'
import {
  createSession, saveNiches, approveNiche, saveDesigns, saveListing,
  getNiche, getNiches, getDesigns, getListingByDesignId, getSessions,
} from '@/lib/db'
import { researchNiches, generateDesignPrompts, generateListingCopy } from '@/lib/anthropic'
import { generateImagesWithImagen } from '@/lib/imagen'

const CRON_SECRET = process.env.CRON_SECRET ?? ''

// ── Auth guard ────────────────────────────────────────────────────────────────
function checkAuth(req: NextRequest): boolean {
  const header = req.headers.get('x-cron-secret')
  return !CRON_SECRET || header === CRON_SECRET
}

// ── Step: Research only ───────────────────────────────────────────────────────
// Creates a new session, researches 5 niches, auto-approves the top one.
async function stepResearch(log: string[]) {
  const slot = new Date().getHours() < 12 ? 'Morning' : 'Evening'
  const session = createSession(`Auto-pipeline — ${slot} run`)
  log.push(`✓ Session #${session.id} created`)

  const proposals = await researchNiches(undefined, session.id)
  if (!proposals.length) throw new Error('Niche research returned no results')

  const niches = saveNiches(session.id, proposals)
  log.push(`✓ ${niches.length} niches researched`)

  const top = [...niches].sort((a, b) => b.market_score - a.market_score)[0]
  const approved = approveNiche(top.id)
  log.push(`✓ Auto-approved: "${approved.title}" (score ${approved.market_score})`)

  return { session_id: session.id, niche: approved.title, niche_id: approved.id }
}

// ── Step: Generate designs ────────────────────────────────────────────────────
// Finds the most recent session with an approved niche that has no designs yet.
// Generates 3 images (keeps hourly cost low).
async function stepGenerate(log: string[]) {
  const sessions = getSessions()
  let targetNiche: ReturnType<typeof getNiche> = undefined

  for (const session of sessions) {
    const niches = getNiches(session.id)
    const approved = niches.find(n => n.status === 'approved')
    if (!approved) continue
    const designs = getDesigns(session.id)
    if (designs.length === 0) { targetNiche = approved; break }
  }

  if (!targetNiche) {
    log.push('ℹ No approved niche without designs found — run Research first')
    return { designs: 0 }
  }

  log.push(`✓ Generating for: "${targetNiche.title}"`)
  const { prompts, style_tags } = await generateDesignPrompts(targetNiche.title, targetNiche.session_id)
  log.push(`✓ ${prompts.length} design prompts ready`)

  // 3 images per run keeps cost low for hourly schedule (~€0.054/run)
  const subset = prompts.slice(0, 3)
  const designs = await generateImagesWithImagen(subset, style_tags.slice(0, 3), targetNiche.session_id)
  const saved = saveDesigns(targetNiche.session_id, targetNiche.id, designs)
  const ok = saved.filter(d => d.image_url)
  log.push(`✓ ${ok.length}/${saved.length} images generated`)

  return { session_id: targetNiche.session_id, niche: targetNiche.title, designs: ok.length }
}

// ── Step: Write copy ──────────────────────────────────────────────────────────
// Finds all designs (across any session) that don't have a listing yet, writes copy.
async function stepCopy(log: string[]) {
  const sessions = getSessions()
  let count = 0

  for (const session of sessions) {
    const niches = getNiches(session.id)
    const approvedNiche = niches.find(n => n.status === 'approved')
    if (!approvedNiche) continue

    const designs = getDesigns(session.id).filter(d => d.image_url)
    for (const design of designs) {
      const existing = getListingByDesignId(design.id)
      if (existing) continue

      const niche = getNiche(approvedNiche.id)!
      const listing = await generateListingCopy(niche.title, design.prompt, design.cost_eur, session.id)
      saveListing(session.id, design.id, listing)
      count++
      log.push(`✓ Listing written: "${listing.title.slice(0, 60)}..."`)
    }
  }

  if (count === 0) log.push('ℹ No unlisted designs found — run Generate first')
  return { listings: count }
}

// ── Full pipeline ─────────────────────────────────────────────────────────────
// Research → 5 images → copy. Used by scheduled hourly cron.
async function stepFull(log: string[]) {
  const slot = new Date().getHours() < 12 ? 'Morning' : 'Evening'
  const session = createSession(`Auto-pipeline — ${slot} run`)
  log.push(`✓ Session #${session.id} created`)

  const proposals = await researchNiches(undefined, session.id)
  if (!proposals.length) throw new Error('Niche research returned no results')

  const niches = saveNiches(session.id, proposals)
  const top = [...niches].sort((a, b) => b.market_score - a.market_score)[0]
  const approved = approveNiche(top.id)
  log.push(`✓ Niche: "${approved.title}" (score ${approved.market_score})`)

  const niche = getNiche(approved.id)!
  const { prompts, style_tags } = await generateDesignPrompts(niche.title, session.id)
  log.push(`✓ ${prompts.length} design prompts`)

  // 5 images for full scheduled runs
  const designs = await generateImagesWithImagen(prompts.slice(0, 5), style_tags.slice(0, 5), session.id)
  const savedDesigns = saveDesigns(session.id, niche.id, designs)
  const good = savedDesigns.filter(d => d.image_url)
  log.push(`✓ ${good.length}/${savedDesigns.length} images generated`)

  const listings = []
  for (const design of good) {
    const listing = await generateListingCopy(niche.title, design.prompt, design.cost_eur, session.id)
    const saved = saveListing(session.id, design.id, listing)
    listings.push(saved)
  }
  log.push(`✓ ${listings.length} listings written`)

  return { session_id: session.id, niche: approved.title, designs: good.length, listings: listings.length }
}

// ── Handler ───────────────────────────────────────────────────────────────────

async function handle(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json().catch(() => ({}))
  const step: string = body.step ?? req.nextUrl.searchParams.get('step') ?? 'full'
  const started = Date.now()
  const log: string[] = []

  try {
    let result: Record<string, unknown> = {}

    if (step === 'research')  result = await stepResearch(log)
    else if (step === 'generate') result = await stepGenerate(log)
    else if (step === 'copy') result = await stepCopy(log)
    else result = await stepFull(log)

    const elapsed = ((Date.now() - started) / 1000).toFixed(1)
    log.push(`✓ Done in ${elapsed}s`)

    return NextResponse.json({ ok: true, step, ...result, log })
  } catch (err) {
    log.push(`✗ Error: ${String(err)}`)
    return NextResponse.json({ ok: false, step, log, error: String(err) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) { return handle(req) }
export async function GET(req: NextRequest) { return handle(req) }
