/**
 * Ingestion Layer - Pipeline between scraper and agents
 */

class IngestionLayer {
  constructor(config = {}) {
    this.batchSize = config.batchSize || 10;
    this.agents = new Map();
    this.buffer = [];
  }
  
  register(name, handler) {
    this.agents.set(name, handler);
  }
  
  async process(item) {
    const enriched = {
      ...item,
      _meta: {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        ingestedAt: new Date().toISOString(),
      }
    };
    
    this.buffer.push(enriched);
    
    if (this.buffer.length >= this.batchSize) {
      await this.flush();
    }
    
    return enriched;
  }
  
  async flush() {
    if (this.buffer.length === 0) return [];
    
    const batch = [...this.buffer];
    this.buffer = [];
    
    for (const [name, handler] of this.agents) {
      try {
        await handler(batch);
      } catch (err) {
        console.error(`agent ${name}: ${err.message}`);
      }
    }
    
    return batch;
  }
}

function createIngestion(config = {}) {
  return new IngestionLayer(config);
}

export { IngestionLayer, createIngestion };
export default IngestionLayer;
