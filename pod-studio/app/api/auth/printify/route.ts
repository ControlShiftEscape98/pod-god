import { NextResponse } from 'next/server'
import { getShops, getPrintProviders } from '@/lib/printify'

/**
 * GET /api/auth/printify
 * Returns your Printify shops + print providers for a blueprint.
 * Use this to find your PRINTIFY_SHOP_ID and PRINTIFY_PRINT_PROVIDER_ID.
 *
 * Query params:
 *   blueprintId (optional, default 6 = Bella+Canvas 3001)
 */
export async function GET(req: Request) {
  if (!process.env.PRINTIFY_API_TOKEN) {
    return new Response(`<!DOCTYPE html>
<html>
<head><title>Printify Setup</title>
<style>
  body { font-family: monospace; padding: 2rem; background: #0a0f1e; color: #f9fafb; }
  h1 { color: #f59e0b; } code { background: #111827; padding: 2px 6px; border-radius: 4px; color: #06b6d4; }
  .box { background: #111827; border: 1px solid #1f2937; border-radius: 12px; padding: 1.5rem; margin: 1rem 0; }
</style>
</head>
<body>
  <h1>⚠ PRINTIFY_API_TOKEN not set</h1>
  <div class="box">
    <ol>
      <li>Go to <a href="https://printify.com/app/account/connections" style="color:#06b6d4" target="_blank">printify.com/app/account → Connections</a></li>
      <li>Generate an API token</li>
      <li>Add to <code>.env</code>: <code>PRINTIFY_API_TOKEN=your_token_here</code></li>
      <li>Restart the dev server, then reload this page</li>
    </ol>
  </div>
</body>
</html>`, { headers: { 'Content-Type': 'text/html' } })
  }

  try {
    const url = new URL(req.url)
    const blueprintId = Number(url.searchParams.get('blueprintId') ?? '6')

    const [shops, providers] = await Promise.all([
      getShops(),
      getPrintProviders(blueprintId).catch(() => []),
    ])

    const envBlock = shops.length > 0
      ? [
          `PRINTIFY_API_TOKEN=${process.env.PRINTIFY_API_TOKEN}`,
          `PRINTIFY_SHOP_ID=${shops[0].id}`,
          `PRINTIFY_BLUEPRINT_ID=${blueprintId}`,
          `PRINTIFY_PRINT_PROVIDER_ID=${providers[0]?.id ?? 'FILL_IN'}`,
        ].join('\n')
      : '# No shops found — connect a Shopify store in Printify first'

    return new Response(`<!DOCTYPE html>
<html>
<head><title>Printify Connected</title>
<style>
  body { font-family: -apple-system, monospace; padding: 2rem; background: #0a0f1e; color: #f9fafb; }
  h1 { color: #10b981; }
  .box { background: #111827; border: 1px solid #1f2937; border-radius: 12px; padding: 1.5rem; margin: 1rem 0; }
  pre { background: #0a0f1e; padding: 1rem; border-radius: 8px; overflow-x: auto; font-size: 13px; color: #06b6d4; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 99px; font-size: 11px; background: #10b98120; color: #10b981; border: 1px solid #10b98140; }
  .copy-btn { cursor: pointer; background: #06b6d4; color: #0a0f1e; border: none; padding: 8px 16px; border-radius: 8px; font-weight: 600; font-size: 13px; margin-top: 8px; }
  a { color: #06b6d4; }
  table { border-collapse: collapse; width: 100%; font-size: 13px; }
  th, td { text-align: left; padding: 6px 12px; border-bottom: 1px solid #1f2937; }
  th { color: #6b7280; }
</style>
</head>
<body>
  <h1>✓ Printify Connected</h1>

  <div class="box">
    <b>Your Shops:</b>
    <table>
      <tr><th>ID</th><th>Name</th><th>Channel</th></tr>
      ${shops.map(s => `<tr><td><b>${s.id}</b></td><td>${s.title}</td><td>${s.sales_channel}</td></tr>`).join('')}
    </table>
    ${shops.length === 0 ? '<p style="color:#f59e0b">No shops found. <a href="https://printify.com/app/stores" target="_blank">Connect your Shopify store in Printify first.</a></p>' : ''}
  </div>

  <div class="box">
    <b>Print Providers for Blueprint ${blueprintId}:</b>
    <table>
      <tr><th>ID</th><th>Name</th><th>Country</th></tr>
      ${providers.map(p => `<tr><td><b>${p.id}</b></td><td>${p.title}</td><td>${p.location?.country ?? '?'}</td></tr>`).join('')}
    </table>
    <p style="font-size:12px;color:#6b7280">Change blueprint: <a href="?blueprintId=12">12 (Youth Tee)</a> · <a href="?blueprintId=384">384 (Gildan Tee)</a> · <a href="?blueprintId=145">145 (Poster)</a></p>
  </div>

  <div class="box">
    <b>Add these to your <code>.env</code>:</b>
    <pre id="env">${envBlock}</pre>
    <button class="copy-btn" onclick="navigator.clipboard.writeText(document.getElementById('env').innerText).then(()=>this.innerText='Copied!')">Copy to clipboard</button>
  </div>
</body>
</html>`, { headers: { 'Content-Type': 'text/html' } })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
