# scraper

Web scraper for multi-agent AI systems. Outputs JSON and TOON format.

## Install

```sh
npm install
npx playwright install chromium
```

## Usage

```sh
node src/index.js <url> [limit]
```

Examples:

```sh
node src/index.js https://news.ycombinator.com 10
node src/index.js https://dir.indiamart.com/impcat/brick-making-machines.html 20
```

Output files:

- `output.json` - Standard JSON
- `output.toon` - TOON format for LLM consumption

## Programmatic Usage

```javascript
import { SmartScraper } from "./src/smart-scraper.js";

const scraper = new SmartScraper({ outputFormat: "toon" });

const { json, toon } = await scraper.scrape("https://example.com", {
  limit: 10,
});

console.log(json.items);
await scraper.close();
```

## Supported Platforms

Auto-detected by URL pattern:

- IndiaMART
- Shopify stores
- Amazon
- Hacker News
- Generic (fallback)

## Custom Extraction

```javascript
const { json } = await scraper.scrapeCustom(url, () => {
  // Runs in browser context
  return Array.from(document.querySelectorAll(".item")).map((el) => ({
    title: el.querySelector("h2")?.textContent,
    link: el.querySelector("a")?.href,
  }));
});
```

## Ingestion Layer

```javascript
import { IngestionLayer } from "./src/ingestion.js";

const ingestion = new IngestionLayer({ batchSize: 5 });

ingestion.register("myAgent", async (items) => {
  // Process batch
});

for (const item of data) {
  await ingestion.process(item);
}
await ingestion.flush();
```

## Output Formats

### JSON

```json
{
  "source": "https://example.com",
  "platform": "generic",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "count": 10,
  "items": [...]
}
```

### TOON

Compact token-optimized format for LLM input. ~40% fewer tokens than JSON.

## License

MIT
