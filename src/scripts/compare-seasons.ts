/**
 * Compare Seasons Script
 * 
 * Usage: npx ts-node src/scripts/compare-seasons.ts [year1] [year2] ...
 * Example: npx ts-node src/scripts/compare-seasons.ts 2021 2022 2023
 */

import * as path from 'path';
import * as dotenv from 'dotenv';
import { TriggerEngine } from '../engine/trigger-engine';

// Load environment variables
dotenv.config();

async function main() {
  const args = process.argv.slice(2);
  
  let years: number[];
  if (args.length >= 2) {
    years = args.map(arg => parseInt(arg)).filter(y => !isNaN(y));
  } else {
    // Default: compare last 3 seasons
    const currentYear = new Date().getFullYear();
    years = [currentYear - 3, currentYear - 2, currentYear - 1];
  }

  if (years.length < 2) {
    console.error('Please provide at least 2 years to compare.');
    console.error('Usage: npx ts-node src/scripts/compare-seasons.ts 2021 2022 2023');
    process.exit(1);
  }

  const apiKey = process.env.SPORTRADAR_API_KEY || 'dummy-key-for-comparison';

  const engine = new TriggerEngine({
    apiKey,
    apiBaseUrl: process.env.API_BASE_URL,
    rateLimitMs: parseInt(process.env.API_RATE_LIMIT_MS || '1000'),
    dataDir: path.join(process.cwd(), 'data'),
    resultsDir: path.join(process.cwd(), 'results'),
  });

  console.log(`\n=== Comparing Triggers Across Seasons: ${years.join(', ')} ===\n`);

  try {
    const comparisons = engine.compareSeasons(years);

    // Print comparison table
    console.log('\n========================================');
    console.log('CROSS-SEASON TRIGGER COMPARISON');
    console.log('========================================');

    // Build header
    const seasonHeaders = years.map(y => `${y}-${(y + 1).toString().slice(-2)}`);
    console.log(`Trigger      | ${seasonHeaders.map(s => s.padStart(8)).join(' | ')} | Delta`);
    console.log(`-------------|${seasonHeaders.map(() => '----------').join('|')}|-------`);

    for (const comp of comparisons) {
      const trigger = comp.trigger.padEnd(12);
      const rates = seasonHeaders.map(s => {
        const rate = comp[s];
        return typeof rate === 'number' ? (rate * 100).toFixed(1).padStart(7) + '%' : '     N/A';
      });
      const delta = typeof comp.delta === 'number' 
        ? (comp.delta >= 0 ? '+' : '') + (comp.delta * 100).toFixed(1) + '%'
        : 'N/A';
      
      console.log(`${trigger} | ${rates.join(' | ')} | ${delta.padStart(6)}`);
    }

    console.log('========================================\n');
    console.log('Results saved to: results/cross_season_comparison.json');

  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();
