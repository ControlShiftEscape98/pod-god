# SOP: Listing Copy (Architecture Layer)

## Goal
To generate SEO-optimized product titles, descriptions, and tags for approved designs.

## Input
- Approved `DesignPayload`.
- Target platform: Etsy or Shopify.

## Tool Logic (`tools/copywriter.py`)
1. **Context Synthesis**: Combine niche data and design visual concepts.
2. **SEO Optimization**: Call Claude 3.5 Sonnet to generate:
    - **Etsy**: Title (140 chars), 13 tags, detailed description.
    - **Shopify**: Product title, marketing-heavy description.
3. **Payload Generation**: Produce a `ListingPayload` object.

## Edge Cases
- **Character Limits**: Truncate/edit if over platform limits.
- **Missing Tags**: Default to niche-relevant keywords.

## Output
- `ListingPayload`: { design_id: string, title: string, text: string, tags: string[] }
