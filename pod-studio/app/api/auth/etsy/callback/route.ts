import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const VERIFIER_FILE = path.join(process.cwd(), '.tmp', 'etsy_verifier.txt')

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code')
  const error = req.nextUrl.searchParams.get('error')

  if (error) {
    return new NextResponse(`<html><body style="font-family:monospace;padding:2rem;background:#0a0f1e;color:#ef4444">
      <h2>Etsy auth error</h2><p>${error}</p>
      <p>${req.nextUrl.searchParams.get('error_description') ?? ''}</p>
    </body></html>`, { headers: { 'Content-Type': 'text/html' } })
  }

  if (!code) {
    return new NextResponse('No code received from Etsy', { status: 400 })
  }

  const apiKey = process.env.ETSY_API_KEY!
  const apiSecret = process.env.ETSY_API_SECRET!

  let verifier: string
  try {
    verifier = fs.readFileSync(VERIFIER_FILE, 'utf8').trim()
    fs.unlinkSync(VERIFIER_FILE) // one-time use
  } catch {
    return new NextResponse('Verifier not found — restart the auth flow', { status: 400 })
  }

  // Exchange code for tokens
  const tokenRes = await fetch('https://api.etsy.com/v3/public/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: apiKey,
      redirect_uri: 'http://localhost:3001/api/auth/etsy/callback',
      code,
      code_verifier: verifier,
    }),
  })

  const tokenData = await tokenRes.json() as {
    access_token?: string
    refresh_token?: string
    token_type?: string
    expires_in?: number
    error?: string
  }

  if (!tokenRes.ok || !tokenData.access_token) {
    return new NextResponse(`<html><body style="font-family:monospace;padding:2rem;background:#0a0f1e;color:#ef4444">
      <h2>Token exchange failed</h2>
      <pre>${JSON.stringify(tokenData, null, 2)}</pre>
    </body></html>`, { headers: { 'Content-Type': 'text/html' } })
  }

  // Fetch shop info to get Shop ID
  const shopRes = await fetch('https://openapi.etsy.com/v3/application/users/me/shops', {
    headers: {
      'x-api-key': apiKey,
      Authorization: `Bearer ${tokenData.access_token}`,
    },
  })
  const shopData = await shopRes.json() as { shop_id?: number; shop_name?: string }

  // Fetch shipping profiles
  let shippingProfiles: { shipping_profile_id: number; title: string }[] = []
  if (shopData.shop_id) {
    const spRes = await fetch(
      `https://openapi.etsy.com/v3/application/shops/${shopData.shop_id}/shipping-profiles`,
      { headers: { 'x-api-key': apiKey, Authorization: `Bearer ${tokenData.access_token}` } }
    )
    const spData = await spRes.json() as { results?: typeof shippingProfiles }
    shippingProfiles = spData.results ?? []
  }

  const envLines = [
    `ETSY_API_KEY=${apiKey}`,
    `ETSY_API_SECRET=${apiSecret}`,
    `ETSY_ACCESS_TOKEN=${tokenData.access_token}`,
    `ETSY_REFRESH_TOKEN=${tokenData.refresh_token ?? ''}`,
    `ETSY_SHOP_ID=${shopData.shop_id ?? 'FILL_IN'}`,
    shippingProfiles[0]
      ? `ETSY_SHIPPING_PROFILE_ID=${shippingProfiles[0].shipping_profile_id}`
      : `ETSY_SHIPPING_PROFILE_ID=FILL_IN`,
  ].join('\n')

  return new NextResponse(`<!DOCTYPE html>
<html>
<head><title>Etsy Connected</title>
<style>
  body { font-family: -apple-system, monospace; padding: 2rem; background: #0a0f1e; color: #f9fafb; }
  h1 { color: #10b981; }
  .box { background: #111827; border: 1px solid #1f2937; border-radius: 12px; padding: 1.5rem; margin: 1rem 0; }
  pre { background: #0a0f1e; padding: 1rem; border-radius: 8px; overflow-x: auto; font-size: 13px; color: #06b6d4; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 99px; font-size: 11px; }
  .green { background: #10b98120; color: #10b981; border: 1px solid #10b98140; }
  .copy-btn { cursor: pointer; background: #06b6d4; color: #0a0f1e; border: none; padding: 8px 16px; border-radius: 8px; font-weight: 600; font-size: 13px; margin-top: 8px; }
</style>
</head>
<body>
  <h1>✓ Etsy Connected!</h1>

  <div class="box">
    <b>Shop:</b> ${shopData.shop_name ?? 'unknown'} &nbsp;
    <span class="badge green">ID: ${shopData.shop_id ?? 'not found'}</span>
  </div>

  ${shippingProfiles.length > 0 ? `
  <div class="box">
    <b>Shipping profiles found:</b>
    <ul>${shippingProfiles.map(p => `<li>${p.title} — ID: <b>${p.shipping_profile_id}</b></li>`).join('')}</ul>
  </div>` : '<div class="box" style="color:#f59e0b">No shipping profiles found. Create one in Etsy → Shop Manager → Shipping settings first.</div>'}

  <div class="box">
    <b>Add these to your <code>.env</code> file:</b>
    <pre id="env">${envLines}</pre>
    <button class="copy-btn" onclick="navigator.clipboard.writeText(document.getElementById('env').innerText).then(()=>this.innerText='Copied!')">
      Copy to clipboard
    </button>
  </div>

  <p style="color:#6b7280;font-size:13px">Token expires in ${Math.round((tokenData.expires_in ?? 3600) / 3600)}h. Save the refresh token to renew it.</p>
</body>
</html>`, { headers: { 'Content-Type': 'text/html' } })
}
