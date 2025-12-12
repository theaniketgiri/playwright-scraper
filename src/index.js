/**
 * AI Agent Scraper - Main Entry
 * 
 * Usage: node src/index.js <url> [limit]
 */

import { SmartScraper } from './smart-scraper.js';
import { IngestionLayer } from './ingestion.js';
import { writeFileSync } from 'fs';

async function main() {
  const url = process.argv[2];
  const limit = parseInt(process.argv[3]) || 20;
  
  if (!url) {
    console.log('usage: node src/index.js <url> [limit]');
    console.log('example: node src/index.js https://news.ycombinator.com 10');
    process.exit(1);
  }
  
  const scraper = new SmartScraper({ outputFormat: 'toon' });
  const ingestion = new IngestionLayer({ batchSize: 10 });
  
  // Register agents
  ingestion.register('log', (items) => {
    console.log(`[agent:log] received ${items.length} items`);
  });
  
  try {
    console.log(`scraping: ${url}`);
    
    const { json, toon, platform } = await scraper.scrape(url, { limit });
    
    // Process through ingestion
    for (const item of json.items) {
      await ingestion.process(item);
    }
    await ingestion.flush();
    
    // Save outputs
    writeFileSync('output.json', JSON.stringify(json, null, 2));
    if (toon) writeFileSync('output.toon', toon);
    
    // Summary
    console.log(`platform: ${json.platform}`);
    console.log(`items: ${json.count}`);
    console.log(`output: output.json, output.toon`);
    
  } finally {
    await scraper.close();
  }
}

main().catch(err => {
  console.error(`error: ${err.message}`);
  process.exit(1);
});
