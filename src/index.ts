/**
 * NBA Trigger Evaluation Engine
 * 
 * Main entry point for the engine.
 */

import * as path from 'path';
import * as dotenv from 'dotenv';
import { TriggerEngine } from './engine/trigger-engine';

// Load environment variables
dotenv.config();

// Export main classes for programmatic use
export { TriggerEngine } from './engine/trigger-engine';
export { SportradarApiClient } from './api/client';
export { DataFetcher } from './services/data-fetcher';
export { GameStateReconstructor } from './services/game-state-reconstructor';
export { MetricsCalculator } from './services/metrics-calculator';
export { TRIGGERS, getTriggerByCode } from './services/trigger-evaluators';
export { FileStorage } from './utils/storage';
export { Logger, createLogger } from './utils/logger';

// Export types
export {
  TeamStats,
  QuarterStats,
  HalftimeState,
  EndOfQ3State,
  MidQ3State,
  GameState,
  BaseMetrics,
  TeamMetrics,
  GameMetrics,
  TriggerCode,
  TriggerCondition,
  TriggerDefinition,
  TriggerResult,
  TriggerEvaluationResult,
  TriggerSeasonSummary,
  TriggerCrossSeasonComparison,
  SeasonSummary,
  StoredGameData,
  SeasonGames,
  EngineConfig,
  SeasonConfig,
} from './types/engine.types';

export {
  Team,
  Player,
  Venue,
  ScheduleGame,
  ScheduleResponse,
  PlayerStatistics,
  TeamStatistics,
  BoxscorePlayer,
  BoxscoreTeam,
  QuarterScore,
  BoxscoreResponse,
  SummaryResponse,
  PbpEvent,
  PbpQuarter,
  PbpResponse,
  TeamProfileResponse,
  StandingsTeam,
  StandingsDivision,
  StandingsConference,
  StandingsResponse,
  InjuredPlayer,
  InjuredTeam,
  InjuriesResponse,
  HierarchyResponse,
  SeasonsResponse,
  TeamSeasonStatistics,
  TeamStatisticsResponse,
  Transfer,
  TransfersResponse,
} from './types/api.types';

/**
 * Create a configured TriggerEngine instance
 */
export function createEngine(options?: {
  apiKey?: string;
  dataDir?: string;
  resultsDir?: string;
}): TriggerEngine {
  const apiKey = options?.apiKey ?? process.env.SPORTRADAR_API_KEY;
  
  if (!apiKey) {
    throw new Error('SPORTRADAR_API_KEY not provided and not found in environment');
  }

  return new TriggerEngine({
    apiKey,
    apiBaseUrl: process.env.API_BASE_URL,
    rateLimitMs: parseInt(process.env.API_RATE_LIMIT_MS || '1000'),
    dataDir: options?.dataDir ?? path.join(process.cwd(), 'data'),
    resultsDir: options?.resultsDir ?? path.join(process.cwd(), 'results'),
  });
}

// CLI mode
if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0];
  const year = args[1] ? parseInt(args[1]) : parseInt(process.env.DEFAULT_SEASON || '2022');
  
  // Parse --limit option
  const limitIdx = args.findIndex(a => a === '--limit' || a.startsWith('--limit='));
  let gameLimit: number | undefined;
  if (limitIdx !== -1) {
    const arg = args[limitIdx];
    if (arg.startsWith('--limit=')) {
      gameLimit = parseInt(arg.split('=')[1]);
    } else if (args[limitIdx + 1]) {
      gameLimit = parseInt(args[limitIdx + 1]);
    }
  }

  const printUsage = () => {
    console.log(`
NBA Trigger Evaluation Engine

Usage:
  npx ts-node src/index.ts <command> [year] [--limit N]

Commands:
  fetch <year>      Fetch game data for a season
  evaluate <year>   Evaluate triggers on fetched data
  run <year>        Run full pipeline (fetch + evaluate)
  compare <years>   Compare results across seasons

Options:
  --limit N         Limit to first N games (useful for testing/rate limits)

Examples:
  npx ts-node src/index.ts fetch 2024 --limit 200
  npx ts-node src/index.ts evaluate 2024 --limit 200
  npx ts-node src/index.ts run 2024 --limit 200
  npx ts-node src/index.ts compare 2021 2022 2023

Environment:
  SPORTRADAR_API_KEY   Your Sportradar API key (required)
  API_BASE_URL         Override API base URL (optional)
  API_RATE_LIMIT_MS    API rate limit in ms (default: 1000)
    `);
  };

  const main = async () => {
    if (!command) {
      printUsage();
      process.exit(0);
    }

    const apiKey = process.env.SPORTRADAR_API_KEY;
    
    if (!apiKey && (command === 'fetch' || command === 'run')) {
      console.error('Error: SPORTRADAR_API_KEY environment variable required');
      process.exit(1);
    }

    const engine = new TriggerEngine({
      apiKey: apiKey || 'dummy-key',
      apiBaseUrl: process.env.API_BASE_URL,
      rateLimitMs: parseInt(process.env.API_RATE_LIMIT_MS || '1000'),
      dataDir: path.join(process.cwd(), 'data'),
      resultsDir: path.join(process.cwd(), 'results'),
    });

    if (gameLimit) {
      console.log(`\n🎯 Limiting to ${gameLimit} games\n`);
    }

    try {
      switch (command) {
        case 'fetch':
          await engine.fetchSeasonGames(year);
          await engine.fetchAllGameData(year, gameLimit);
          break;
          
        case 'evaluate':
          await engine.evaluateSeason(year, gameLimit);
          break;
          
        case 'run':
          await engine.runFullPipeline(year, gameLimit);
          break;
          
        case 'compare':
          const years = args.slice(1).map(a => parseInt(a)).filter(y => !isNaN(y));
          if (years.length < 2) {
            console.error('Please provide at least 2 years for comparison');
            process.exit(1);
          }
          engine.compareSeasons(years);
          break;
          
        default:
          console.error(`Unknown command: ${command}`);
          printUsage();
          process.exit(1);
      }
    } catch (error) {
      console.error('Error:', error);
      process.exit(1);
    }
  };

  main();
}
