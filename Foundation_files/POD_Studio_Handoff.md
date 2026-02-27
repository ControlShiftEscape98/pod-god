# POD Studio — Business & Technical Handoff
**For: Anti-gravity team**
**Date: February 2026**
**Status: Phase 1 built, ready for integration**

---

## TL;DR

We're building a **fully automated print-on-demand business** where the owner acts as creative director only — approving or rejecting AI-generated designs at 3 checkpoints. Everything else (market research, image generation, SEO copywriting, order fulfillment, shipping) is automated. A companion **ROI tracking system** measures the cost of every AI generation and ties it to revenue, so the system gets smarter about budget allocation over time.

The Phase 1 app is built. It needs API keys and integration work to go live.

---

## Part 1 — The Business

### What It Is
A print-on-demand (POD) brand that sells custom-designed apparel, wall art, and home decor. No inventory. No warehouse. No shipping. A third-party supplier (Printify) prints and ships every order directly to the customer when a sale is made.

### Products
- T-shirts and hoodies (primary volume driver)
- All-over-print joggers/pants (higher price point, lower competition)
- Wall art, canvas prints, framed posters
- Metal/aluminum prints (premium, high margin, differentiator)

### Revenue Model
| Platform | Traffic Source | Fee | Phase |
|---|---|---|---|
| Etsy + Printify | Etsy organic search | 6.5% + $0.20/listing | Phase 1 |
| Redbubble / Teepublic | Google organic | ~20% royalty | Phase 1 |
| Shopify branded store | Paid + owned traffic | 2.9% + $0.30 CC | Phase 2 |
| Amazon Merch on Demand | Amazon search | 15% referral | Phase 2 |
| TikTok Shop | TikTok algorithm | 5-8% commission | Phase 2 |

### Target Niches (Tier 1)
1. **Profession-specific humor** — nurses, teachers, engineers, firefighters. Strong gift-giving occasion, highly specific, proven Etsy demand.
2. **Pet breed specific** — not "dog lover" but goldendoodle parent, frenchie obsessed. Each breed is its own niche.
3. **Astrology/zodiac** — massive Gen Z following, strong merch culture.
4. **Gaming culture** — specific games (Elden Ring, Stardew Valley), not generic. High disposable income.

### Pricing
- T-shirts: base ~€9–13, sell €24–34
- Hoodies: base ~€22–30, sell €49–65
- Posters: base ~€4–7, sell €14–35
- Metal prints: base ~€20–45, sell €65–180

### The Owner's Role
**Approve or reject at 3 checkpoints. Nothing else.**

1. Choose a niche from 5 AI-researched proposals
2. Approve/reject designs from a generated batch
3. Approve/edit listing copy before publishing

Everything else — research, generation, copywriting, publishing, fulfillment, shipping — is automated.

---

## Part 2 — The Tool (POD Studio)

### What It Is
A private web application (Next.js, runs locally or on Vercel) that manages the full pipeline. It is the owner's cockpit.

### Core Features Built (Phase 1)
- **Pipeline workflow** — 3-checkpoint approval flow (niche → design → listing copy)
- **Niche research** — Claude API researches and proposes 5 market opportunities per session
- **Design generation** — DALL-E 3 generates 6 design concepts per approved niche
- **SEO copywriting** — Claude writes optimized Etsy titles, descriptions, and tags for each approved design
- **Cost tracking** — Every API call logged in EUR with step, provider, model, tokens/images used
- **ROI analytics** — Dashboard showing cost per approved design, approval rate, spend by pipeline step, revenue per design (once sales are logged)

### The ROI Intelligence Layer
This is the differentiating feature. The system doesn't just generate — it **measures the efficiency of every creative decision** and surfaces recommendations over time:

- How many generations were needed before a design was approved?
- Do niches with more research cost actually outperform gut-instinct niches?
- Does HD image generation (2× cost) produce designs that sell better than standard?
- Which pipeline step has the best cost-to-revenue ratio?

The goal is a monthly recommendation engine: *"Based on last month's data, shift 40% of your generation budget from refinement to volume. Your 3-generation designs outperform 15-generation designs by 2.3× ROI."*

---

## Part 3 — Technical Architecture

### Current Stack
```
Frontend:     Next.js 14 (React + API routes)
Database:     SQLite (local) → Supabase (production)
Styling:      Tailwind CSS
Charts:       Recharts
Hosting:      localhost:3001 → Vercel (Phase 2)
Auth:         None (local) → NextAuth.js + Google OAuth (Phase 2)
```

### AI Services
```
Image generation:   OpenAI DALL-E 3 (~€0.036/image standard, €0.072 HD)
Research + copy:    Anthropic Claude API (claude-3-5-sonnet)
Future option:      Adobe Firefly API (owner has full Adobe Suite, commercially licensed output)
```

### Project Structure
```
pod-studio/
├── app/
│   ├── page.tsx                  ← Dashboard
│   ├── pipeline/page.tsx         ← 3-checkpoint workflow (MAIN FEATURE)
│   ├── niches/page.tsx           ← Niche history browser
│   ├── designs/page.tsx          ← Design gallery with approval status
│   ├── listings/page.tsx         ← Listing copy browser + copy-to-clipboard
│   ├── analytics/page.tsx        ← ROI dashboard
│   └── api/
│       ├── sessions/route.ts     ← Create/list pipeline sessions
│       ├── niches/route.ts       ← Research + approve niches
│       ├── generate/route.ts     ← Generate + approve designs
│       ├── listing/route.ts      ← Generate + approve listing copy
│       └── analytics/route.ts   ← ROI stats queries
├── lib/
│   ├── db.ts                     ← SQLite schema + connection
│   ├── costs.ts                  ← Cost logging + ROI calculations
│   ├── anthropic.ts              ← Niche research + prompt gen + copy
│   └── openai.ts                 ← DALL-E 3 image generation
└── components/
    └── Sidebar.tsx               ← Navigation
```

### Database Schema
```sql
sessions    — one per pipeline run (tracks total cost)
niches      — proposed + approved niches with market data
designs     — every image generated (cost, status, approval)
listings    — Etsy listing copy for approved designs
cost_log    — every API call with EUR cost, tokens, provider
sales       — revenue data (manual now, webhook Phase 2)
```

---

## Part 4 — What Needs To Be Built (Phase 2)

### Priority 1 — Auto-Publishing
Connect the approval flow to actual publication:
- **Printify API** — on listing approval, auto-create product in Printify with the design image
- **Etsy API** — auto-publish listing with Claude-generated copy and Printify mockup images
- **Etsy sales webhook** — when a sale occurs, auto-log to `sales` table for ROI tracking

### Priority 2 — Deployment & Privacy
- Migrate SQLite → Supabase (schema is identical, just change connection in `lib/db.ts`)
- Deploy to Vercel (owner already has account)
- Add NextAuth.js with Google OAuth — owner's Gmail is the only login key

### Priority 3 — Intelligence Enhancements
- Seasonal calendar: auto-suggest niches based on upcoming holidays (Valentine's, Mother's Day, etc.)
- Recommendation engine: reads `cost_log` + `sales` and surfaces budget reallocation advice
- Multi-platform auto-post: Redbubble and Teepublic APIs for passive channel publishing
- TikTok Shop integration

### Priority 4 — Design Quality
- Adobe Firefly API integration as alternative/primary image generator (commercially licensed)
- Artlist/Nanobe API evaluation for product mockup video generation (TikTok content)

---

## Part 5 — Setup Instructions

### To run locally
```bash
# 1. Unzip pod-studio.zip
cd pod-studio

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env.local
# Edit .env.local and add:
# OPENAI_API_KEY=sk-...
# ANTHROPIC_API_KEY=sk-ant-...

# 4. Run
npm run dev
# Opens at http://localhost:3001
# (Port 3001 — port 3000 is occupied by another project)
```

### APIs needed
| Service | Key Name | Where |
|---|---|---|
| OpenAI | `OPENAI_API_KEY` | platform.openai.com |
| Anthropic | `ANTHROPIC_API_KEY` | console.anthropic.com |
| Printify (Phase 2) | `PRINTIFY_API_KEY` | printify.com/app/settings/connections |
| Etsy (Phase 2) | `ETSY_API_KEY` + `ETSY_API_SECRET` | etsy.com/developers |

### Owner's existing infrastructure
- Vercel account ✓
- Supabase account ✓
- GitHub account ✓
- Google Cloud account ✓ (can use for Google Trends API in niche research)
- Full Adobe Suite ✓ (Firefly API available)

---

## Part 6 — Cost Estimates

### Monthly AI running costs (at scale)
| Line item | Est. monthly |
|---|---|
| DALL-E 3 image generation (500 images) | ~€18 |
| Claude API (research + copy) | ~€5 |
| Printify (free / Premium at volume) | €0–€25 |
| Etsy listing fees | €0.20/listing |
| Shopify (Phase 2) | €39 |
| **Total at launch** | **~€85–130** |

First two sales cover monthly overhead.

### Revenue potential
- Month 1–2: €500–€2,000 (Etsy organic)
- Month 3–6: €2,000–€8,000 (multi-platform + light paid ads)
- Month 6+: €5,000–€20,000+ (Shopify + Amazon Merch + TikTok Shop)

---

## Questions / Contact
All architectural decisions, business rationale, and conversation context are documented in `PROJECT_NOTES.md` inside the zip.
