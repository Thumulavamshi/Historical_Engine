/**
 * Evaluate Triggers Script
 * 
 * Usage: npx ts-node src/scripts/evaluate-triggers.ts [year]
 * Example: npx ts-node src/scripts/evaluate-triggers.ts 2022
 */

import * as path from 'path';
import * as dotenv from 'dotenv';
import { TriggerEngine } from '../engine/trigger-engine';

// Load environment variables
dotenv.config();

async function main() {
  const args = process.argv.slice(2);
  const year = args[0] ? parseInt(args[0]) : parseInt(process.env.DEFAULT_SEASON || '2022');

  if (isNaN(year) || year < 2015 || year > 2030) {
    console.error('Invalid year. Please provide a year between 2015 and 2030.');
    process.exit(1);
  }

  const apiKey = process.env.SPORTRADAR_API_KEY || 'dummy-key-for-evaluation';

  const engine = new TriggerEngine({
    apiKey,
    apiBaseUrl: process.env.API_BASE_URL,
    rateLimitMs: parseInt(process.env.API_RATE_LIMIT_MS || '1000'),
    dataDir: path.join(process.cwd(), 'data'),
    resultsDir: path.join(process.cwd(), 'results'),
  });

  console.log(`\n=== Evaluating Triggers for ${year} NBA Season ===\n`);

  try {
    // Check data status first
    const status = engine.getSeasonStatus(year);
    
    if (status.total === 0) {
      console.error(`No game data found for ${year}. Run fetch-season.ts first.`);
      process.exit(1);
    }

    console.log(`Found ${status.complete}/${status.total} games with complete data`);
    
    if (status.incomplete.length > 0) {
      console.log(`Warning: ${status.incomplete.length} games have incomplete data and will be skipped.\n`);
    }

    // Evaluate triggers
    const summary = await engine.evaluateSeason(year);

    console.log(`\nResults saved to: results/${year}/trigger_summary.json`);

  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();
