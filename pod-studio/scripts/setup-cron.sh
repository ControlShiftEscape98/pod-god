#!/bin/bash
# Sets up an hourly cron job for the POD pipeline.
# Run once: bash scripts/setup-cron.sh

CRON_SECRET="${CRON_SECRET:-pod-studio-auto}"
POD_URL="http://localhost:3001"
LOG_FILE="$HOME/Library/Logs/pod-studio-cron.log"

# Every hour on the hour — full pipeline (research + 5 images + copy)
CRON_HOURLY="0 * * * * curl -s -X POST ${POD_URL}/api/cron/weekly -H 'x-cron-secret: ${CRON_SECRET}' -H 'Content-Type: application/json' -d '{\"step\":\"full\"}' >> ${LOG_FILE} 2>&1"

# Remove old pod-studio entries, add new hourly one
(crontab -l 2>/dev/null | grep -v 'pod-studio'; echo "$CRON_HOURLY") | crontab -

echo "✓ Hourly cron installed:"
echo "  Schedule: every hour on the hour (0 * * * *)"
echo "  Endpoint: ${POD_URL}/api/cron/weekly"
echo "  Step    : full (research + 5 images + copy)"
echo "  Log file: ${LOG_FILE}"
echo ""
echo "  The server must be running at :3001 for this to work."
echo "  LaunchAgent keeps it alive — verify with: launchctl list | grep podstudio"
echo "  To remove: crontab -e and delete the pod-studio line."
