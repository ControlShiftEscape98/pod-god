# SOP: Deployment & Fulfillment (Architecture Layer)

## Goal
To publish the approved product to external platforms (Etsy/Shopify) and ensure Printify connectivity.

## Input
- Approved `ListingPayload`.
- User API keys (stored in `.env`).

## Tool Logic (`tools/publisher.py`)
1. **Printify Handshake**: Upload design image and create product draft.
2. **Platform Sync**:
    - **Etsy**: Push mockup images and SEO copy to Etsy draft.
    - **Shopify**: Create product via Shopify Admin API.
3. **Log Success**: Update database Listing record to `status: published`.

## Edge Cases
- **Image Upload Failure**: Retry once; if persistent, log error to `findings.md`.
- **Platform Down**: Pause and alert System Pilot.

## Output
- Status confirmation URL or ID.
