/**
 * Smart Scraper - Universal Web Scraper
 * 
 * Platform auto-detection with pre-built extractors.
 * Outputs JSON and TOON format for LLM consumption.
 */

import { chromium } from 'playwright';
import { encode as jsonToToon } from '@toon-format/toon';

const PlatformSchemas = {
  indiamart: {
    name: 'indiamart',
    pattern: /indiamart\.com/i,
    priority: 10,
    extract: () => {
      const results = [];
      const links = document.querySelectorAll('a.prdtitle, a[href*="proddetail"]');
      
      links.forEach((link, i) => {
        if (i >= 50) return;
        
        let parent = link.parentElement;
        for (let j = 0; j < 5; j++) {
          if (parent && parent.textContent.length > 200) break;
          parent = parent?.parentElement;
        }
        
        const text = parent?.innerText || '';
        const price = text.match(/₹\s*[\d,]+/)?.[0] || null;
        const city = text.match(/(?:Ahmedabad|Mumbai|Delhi|Chennai|Kolkata|Hyderabad|Bangalore|Bengaluru|Pune|Morbi|Rajkot|Jaipur|Coimbatore|Indore|Nagpur|Surat|Vadodara|Ludhiana|Faridabad)/i)?.[0] || null;
        const company = parent?.querySelector('a.cncf1, a[href*="/company/"]');
        const img = parent?.querySelector('img');
        
        results.push({
          name: link.textContent.trim(),
          url: link.href,
          price,
          company: company?.textContent.trim() || null,
          location: city,
          image: img?.src || img?.getAttribute('data-src') || null,
        });
      });
      
      return results.filter((p, i, arr) => arr.findIndex(x => x.url === p.url) === i);
    }
  },
  
  shopify: {
    name: 'shopify',
    pattern: /\.myshopify\.com|shopify/i,
    priority: 10,
    extract: () => {
      const results = [];
      const products = document.querySelectorAll('.product-card, .product-item, .grid__item, [class*="product"]');
      
      products.forEach((el, i) => {
        if (i >= 50) return;
        const title = el.querySelector('.product-card__title, .product-title, h2, h3, a[href*="/products/"]');
        const price = el.querySelector('.price, .money, [class*="price"]');
        const img = el.querySelector('img');
        const link = el.querySelector('a[href*="/products/"]');
        
        if (title) {
          results.push({
            name: title.textContent.trim(),
            url: link?.href || null,
            price: price?.textContent.trim() || null,
            image: img?.src || img?.getAttribute('data-src') || null,
          });
        }
      });
      return results;
    }
  },
  
  amazon: {
    name: 'amazon',
    pattern: /amazon\.(com|in|co\.uk)/i,
    priority: 10,
    extract: () => {
      const results = [];
      const products = document.querySelectorAll('[data-component-type="s-search-result"]');
      
      products.forEach((el, i) => {
        if (i >= 50) return;
        const title = el.querySelector('h2 a span, .a-text-normal');
        const price = el.querySelector('.a-price .a-offscreen');
        const rating = el.querySelector('.a-icon-alt');
        const img = el.querySelector('.s-image');
        const link = el.querySelector('h2 a');
        
        if (title) {
          results.push({
            name: title.textContent.trim(),
            url: link ? 'https://amazon.com' + link.getAttribute('href') : null,
            price: price?.textContent.trim() || null,
            rating: rating?.textContent.trim() || null,
            image: img?.src || null,
          });
        }
      });
      return results;
    }
  },
  
  hackernews: {
    name: 'hackernews',
    pattern: /news\.ycombinator\.com/i,
    priority: 10,
    extract: () => {
      const results = [];
      const items = document.querySelectorAll('.athing');
      
      items.forEach((el, i) => {
        if (i >= 50) return;
        const link = el.querySelector('.titleline > a');
        const rank = el.querySelector('.rank');
        const subtext = el.nextElementSibling;
        const score = subtext?.querySelector('.score');
        const comments = subtext?.querySelectorAll('a');
        const commentLink = comments?.[comments.length - 1];
        
        if (link) {
          results.push({
            title: link.textContent.trim(),
            url: link.href,
            rank: rank?.textContent.trim() || null,
            points: score?.textContent.trim() || '0 points',
            comments: commentLink?.textContent.includes('comment') ? commentLink.textContent.trim() : '0 comments',
          });
        }
      });
      return results;
    }
  },
  
  generic: {
    name: 'generic',
    pattern: /.*/,
    priority: -10,
    extract: () => {
      const results = [];
      const selectors = ['.product', '.product-item', '.product-card', '[class*="product"]', '.item', '.listing', 'article', '.card'];
      
      let elements = [];
      for (const sel of selectors) {
        elements = document.querySelectorAll(sel);
        if (elements.length > 1) break;
      }
      
      elements.forEach((el, i) => {
        if (i >= 50) return;
        const title = el.querySelector('h1, h2, h3, h4, .title, .name, a');
        const price = el.querySelector('[class*="price"], .price, .cost, .amount');
        const img = el.querySelector('img');
        const link = el.querySelector('a');
        
        const text = title?.textContent.trim();
        if (text && text.length > 3 && text.length < 500) {
          results.push({
            name: text,
            url: link?.href || null,
            price: price?.textContent.trim().replace(/\s+/g, ' ') || null,
            image: img?.src || img?.getAttribute('data-src') || null,
          });
        }
      });
      
      return results.filter((p, i, arr) => arr.findIndex(x => x.name === p.name && x.url === p.url) === i);
    }
  },
};

class SmartScraper {
  constructor(config = {}) {
    this.headless = config.headless !== false;
    this.timeout = config.timeout || 30000;
    this.outputFormat = config.outputFormat || 'json';
    this.browser = null;
  }
  
  async init() {
    if (!this.browser) {
      this.browser = await chromium.launch({ headless: this.headless });
    }
    return this.browser;
  }
  
  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
  
  detectPlatform(url) {
    const matches = [];
    for (const [key, schema] of Object.entries(PlatformSchemas)) {
      if (schema.pattern.test(url)) {
        matches.push({ key, schema, priority: schema.priority || 0 });
      }
    }
    matches.sort((a, b) => b.priority - a.priority);
    return matches[0] || { key: 'generic', schema: PlatformSchemas.generic };
  }
  
  async scrape(url, options = {}) {
    await this.init();
    
    const context = await this.browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(this.timeout);
    
    try {
      const { key, schema } = this.detectPlatform(url);
      
      await page.goto(url, { waitUntil: 'networkidle' });
      
      if (options.waitFor) {
        await page.waitForSelector(options.waitFor, { timeout: 10000 }).catch(() => {});
      }
      
      let data = await page.evaluate(schema.extract);
      
      if (options.limit && data.length > options.limit) {
        data = data.slice(0, options.limit);
      }
      
      const result = {
        source: url,
        platform: schema.name,
        timestamp: new Date().toISOString(),
        count: data.length,
        items: data,
      };
      
      let toon = null;
      if (this.outputFormat === 'toon' || options.toon) {
        toon = jsonToToon(result);
      }
      
      return { json: result, toon, platform: key };
      
    } finally {
      await context.close();
    }
  }
  
  async scrapeCustom(url, extractFn, options = {}) {
    await this.init();
    const context = await this.browser.newContext();
    const page = await context.newPage();
    
    try {
      await page.goto(url, { waitUntil: 'networkidle' });
      let data = await page.evaluate(extractFn);
      
      if (options.limit) {
        data = data.slice(0, options.limit);
      }
      
      const result = {
        source: url,
        platform: 'custom',
        timestamp: new Date().toISOString(),
        count: data.length,
        items: data,
      };
      
      let toon = null;
      if (this.outputFormat === 'toon' || options.toon) {
        toon = jsonToToon(result);
      }
      
      return { json: result, toon };
    } finally {
      await context.close();
    }
  }
  
  toToon(data) {
    return jsonToToon(data);
  }
}

function createScraper(config = {}) {
  return new SmartScraper(config);
}

async function scrape(url, options = {}) {
  const scraper = new SmartScraper(options);
  try {
    return await scraper.scrape(url, options);
  } finally {
    await scraper.close();
  }
}

export { SmartScraper, PlatformSchemas, createScraper, scrape, jsonToToon };
export default SmartScraper;
