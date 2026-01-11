/**
 * Full Pipeline Script
 * 
 * Runs the complete pipeline: fetch data + evaluate triggers
 * 
 * Usage: npx ts-node src/scripts/run-pipeline.ts [year]
 * Example: npx ts-node src/scripts/run-pipeline.ts 2022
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

  const apiKey = process.env.SPORTRADAR_API_KEY;
  if (!apiKey) {
    console.error('SPORTRADAR_API_KEY not found in environment variables.');
    console.error('Please create a .env file with your API key.');
    process.exit(1);
  }

  const engine = new TriggerEngine({
    apiKey,
    apiBaseUrl: process.env.API_BASE_URL,
    rateLimitMs: parseInt(process.env.API_RATE_LIMIT_MS || '1000'),
    dataDir: path.join(process.cwd(), 'data'),
    resultsDir: path.join(process.cwd(), 'results'),
  });

  console.log(`\n╔════════════════════════════════════════╗`);
  console.log(`║  NBA TRIGGER EVALUATION ENGINE         ║`);
  console.log(`║  Season: ${year}-${(year + 1).toString().slice(-2)}                         ║`);
  console.log(`╚════════════════════════════════════════╝\n`);

  const startTime = Date.now();

  try {
    await engine.runFullPipeline(year);

    const elapsed = Math.round((Date.now() - startTime) / 1000);
    console.log(`\nTotal execution time: ${Math.floor(elapsed / 60)}m ${elapsed % 60}s`);

  } catch (error) {
    console.error('\nPipeline failed:', error);
    process.exit(1);
  }
}

main();
