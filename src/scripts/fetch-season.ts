/**
 * Fetch Season Data Script
 * 
 * Usage: npx ts-node src/scripts/fetch-season.ts [year]
 * Example: npx ts-node src/scripts/fetch-season.ts 2022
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

  console.log(`\n=== Fetching data for ${year} NBA Season ===\n`);

  try {
    // Step 1: Fetch schedule
    console.log('Step 1: Fetching season schedule...');
    const gameCount = await engine.fetchSeasonGames(year);
    console.log(`Found ${gameCount} games\n`);

    // Step 2: Fetch game data
    console.log('Step 2: Fetching game data...');
    console.log('This may take a while due to API rate limits...\n');
    await engine.fetchAllGameData(year);

    // Report status
    const status = engine.getSeasonStatus(year);
    console.log(`\n=== Data Fetch Complete ===`);
    console.log(`Total games: ${status.total}`);
    console.log(`Complete: ${status.complete}`);
    console.log(`Incomplete: ${status.incomplete.length}`);

    if (status.incomplete.length > 0) {
      console.log('\nIncomplete games (first 10):');
      status.incomplete.slice(0, 10).forEach(id => console.log(`  - ${id}`));
    }

  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();
