# SOP: Design Generation (Architecture Layer)

## Goal
To generate 6 high-quality, shop-ready design concepts for an approved niche.

## Input
- Approved `NicheProposal`.
- Design constraints (e.g., "minimalist", "retro", "white background").

## Tool Logic (`tools/generate.py`)
1. **Prompt Engineering**: Use Claude 3.5 Sonnet to expand the niche title into 6 diverse DALL-E 3 prompts.
2. **Image Generation**: Call OpenAI API with DALL-E 3 (standard or HD).
3. **Payload Generation**: Produce a list of `DesignPayload` objects with temporary image URLs and cost data.

## Edge Cases
- **Safety Violation**: If DALL-E rejects a prompt, log the error and notify System Pilot.
- **Low Quality**: If the image is not 1024x1024, reject before owner checkpoint.

## Output
- `DesignPayload`: { niche_id: string, prompt: string, image_url: string, cost_eur: number }
