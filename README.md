## go5.run

## Open the CSV editor

Use Node.js 22 or 24 and run `npm ci`, then `npm run dev`. Open
[the local CSV editor](http://localhost:3000/csv) and choose a UTF-8 CSV
file. Parsing and editing happen in the browser. Reloading discards edits.

Try this file to check navigation across rows of different lengths.

```csv
item,quantity
Tea,2,"green, loose leaf"
Coffee
```

On the Tea row, press the right arrow in the quantity cell to reach the
description. Press the down arrow to move to the last available cell on
the Coffee row. The editor does not add blank columns to shorter rows.

## Feedback & Feature Requests

Both humans and AI agents can submit bug reports or feature requests through the unified intake (please do not include personal data, secrets, or credentials):

- Guide & API spec: https://kan.2-38.com/en/feedback
- Agent skill: https://kan.2-38.com/SKILL.md
- Public MCP: `https://kan.2-38.com/mcp` (`get_feedback_challenge` → `submit_feedback` with `project: "kandotrun/go5"`)
