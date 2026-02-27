import { NextResponse } from 'next/server'
import { createHash, randomBytes } from 'crypto'
import fs from 'fs'
import path from 'path'

// Store verifier temporarily in a local file (dev only)
const VERIFIER_FILE = path.join(process.cwd(), '.tmp', 'etsy_verifier.txt')

function base64url(buffer: Buffer) {
  return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

export async function GET() {
  const apiKey = process.env.ETSY_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'Add ETSY_API_KEY to .env first' }, { status: 400 })
  }

  // PKCE: generate verifier + challenge
  const verifier = base64url(randomBytes(32))
  const challenge = base64url(createHash('sha256').update(verifier).digest())

  // Save verifier for the callback
  fs.mkdirSync(path.dirname(VERIFIER_FILE), { recursive: true })
  fs.writeFileSync(VERIFIER_FILE, verifier)

  const state = base64url(randomBytes(8))
  const scopes = 'listings_r listings_w listings_d shops_r transactions_r'
  const redirectUri = 'http://localhost:3001/api/auth/etsy/callback'

  const url = new URL('https://www.etsy.com/oauth/connect')
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('scope', scopes)
  url.searchParams.set('client_id', apiKey)
  url.searchParams.set('state', state)
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('code_challenge_method', 'S256')

  // Redirect straight to Etsy auth
  return NextResponse.redirect(url.toString())
}
