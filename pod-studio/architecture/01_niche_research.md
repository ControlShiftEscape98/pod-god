# SOP: Niche Research (Architecture Layer)

## Goal
To identify 5 high-potential, low-competition market niches for print-on-demand products.

## Input
- User-provided seed keywords (optional).
- Current market trends (via Claude 3.5 Sonnet analysis).

## Tool Logic (`tools/research.py`)
1. **Trend Scouring**: Call Anthropic API to analyze high-performing niches in 2026 (Nurses, Pets, Astrology, Gamers).
2. **Competition Cross-Check**: (Future) Verify against Etsy/Google Trends.
3. **Payload Generation**: Produce a JSON list of 5 `NicheProposal` objects.

## Edge Cases
- **No data returned**: Retry once, then alert System Pilot.
- **Off-brand niches**: Filter out niches that violate "Behavioral Rules".

## Output
- `NicheProposal`: { title: string, market_score: number, trends: string[] }
