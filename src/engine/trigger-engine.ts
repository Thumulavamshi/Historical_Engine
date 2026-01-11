/**
 * Trigger Engine
 * 
 * Main orchestrator that processes games and evaluates triggers.
 */

import { SportradarApiClient } from '../api/client';
import { DataFetcher } from '../services/data-fetcher';
import { GameStateReconstructor } from '../services/game-state-reconstructor';
import { MetricsCalculator } from '../services/metrics-calculator';
import { TRIGGERS, TriggerEvaluator } from '../services/trigger-evaluators';
import { FileStorage } from '../utils/storage';
import { Logger, createLogger } from '../utils/logger';
import {
  GameState,
  GameMetrics,
  TriggerResult,
  TriggerEvaluationResult,
  TriggerSeasonSummary,
  SeasonSummary,
  TriggerCrossSeasonComparison,
  TriggerCode,
  SeasonGames,
} from '../types/engine.types';
import { SummaryResponse, BoxscoreResponse, PbpResponse } from '../types/api.types';

export interface TriggerEngineConfig {
  apiKey: string;
  apiBaseUrl?: string;
  rateLimitMs?: number;
  dataDir: string;
  resultsDir: string;
}

export class TriggerEngine {
  private api: SportradarApiClient;
  private fetcher: DataFetcher;
  private reconstructor: GameStateReconstructor;
  private calculator: MetricsCalculator;
  private dataStorage: FileStorage;
  private resultsStorage: FileStorage;
  private logger: Logger;
  private triggers: TriggerEvaluator[];

  constructor(config: TriggerEngineConfig) {
    this.api = new SportradarApiClient({
      apiKey: config.apiKey,
      baseUrl: config.apiBaseUrl,
      rateLimitMs: config.rateLimitMs,
    });

    this.fetcher = new DataFetcher({
      apiClient: this.api,
      dataDir: config.dataDir,
    });

    this.reconstructor = new GameStateReconstructor();
    this.calculator = new MetricsCalculator();
    this.dataStorage = new FileStorage(config.dataDir);
    this.resultsStorage = new FileStorage(config.resultsDir);
    this.logger = createLogger('TriggerEngine');
    this.triggers = TRIGGERS;
  }

  /**
   * STEP 1: Fetch all games for a season
   */
  async fetchSeasonGames(year: number): Promise<number> {
    this.logger.info(`Fetching games for ${year} season...`);
    const seasonGames = await this.fetcher.fetchSeasonGames(year);
    this.logger.info(`Found ${seasonGames.games.length} games`);
    return seasonGames.games.length;
  }

  /**
   * STEP 2: Fetch detailed data for all games
   */
  async fetchAllGameData(year: number, limit?: number): Promise<void> {
    this.logger.info(`Fetching game data for ${year} season...`);
    await this.fetcher.fetchAllGameData(year, limit);
  }

  /**
   * Process a single game - reconstruct state and evaluate triggers
   */
  processGame(gameId: string): TriggerEvaluationResult | null {
    try {
      // Load game data
      const gameData = this.fetcher.loadGameData(gameId);
      
      if (!gameData.summary || !gameData.boxscore || !gameData.pbp) {
        this.logger.warn(`Incomplete data for game ${gameId}, skipping...`);
        return null;
      }

      // Reconstruct game state
      const gameState = this.reconstructor.reconstructGameState(
        gameId,
        gameData.summary as SummaryResponse,
        gameData.boxscore as BoxscoreResponse,
        gameData.pbp as PbpResponse
      );

      // Calculate game metrics
      const gameMetrics = this.calculator.calculateGameMetrics(gameState);

      // Evaluate all triggers
      const triggerResults: TriggerResult[] = [];
      for (const trigger of this.triggers) {
        try {
          const result = trigger.evaluate(gameState, gameMetrics, this.calculator);
          triggerResults.push(result);
        } catch (error) {
          this.logger.error(`Error evaluating ${trigger.code} for game ${gameId}: ${error}`);
          triggerResults.push({
            triggerCode: trigger.code,
            fired: false,
            actualWinner: gameState.winner,
            gameId,
            details: { error: String(error) },
          });
        }
      }

      return {
        gameId,
        homeTeam: gameState.homeTeamName,
        awayTeam: gameState.awayTeamName,
        winner: gameState.winner,
        triggers: triggerResults,
      };
    } catch (error) {
      this.logger.error(`Failed to process game ${gameId}: ${error}`);
      return null;
    }
  }

  /**
   * Evaluate all games in a season
   */
  async evaluateSeason(year: number, limit?: number): Promise<SeasonSummary> {
    const seasonKey = `${year}`;
    const seasonStr = `${year}-${(year + 1).toString().slice(-2)}`;

    this.logger.info(`Starting trigger evaluation for ${seasonStr} season...`);

    // Load game list
    const seasonGames = this.dataStorage.loadJsonRequired<SeasonGames>(`seasons/${year}/games.json`);
    
    // Apply limit if specified
    const gamesToProcess = limit ? seasonGames.games.slice(0, limit) : seasonGames.games;
    const totalGames = gamesToProcess.length;
    
    if (limit) {
      this.logger.info(`Limited to ${limit} games (out of ${seasonGames.games.length} total)`);
    }

    // Initialize counters
    const triggerStats: Map<TriggerCode, { fires: number; hits: number }> = new Map();
    for (const trigger of this.triggers) {
      triggerStats.set(trigger.code, { fires: 0, hits: 0 });
    }

    // Process each game
    const results: TriggerEvaluationResult[] = [];
    let processedCount = 0;
    let errorCount = 0;

    for (let i = 0; i < gamesToProcess.length; i++) {
      const game = gamesToProcess[i];
      
      try {
        const result = this.processGame(game.gameId);
        
        if (result) {
          results.push(result);
          processedCount++;

          // Update trigger stats
          for (const triggerResult of result.triggers) {
            if (triggerResult.fired) {
              const stats = triggerStats.get(triggerResult.triggerCode)!;
              stats.fires++;
              if (triggerResult.correct) {
                stats.hits++;
              }
            }
          }
        } else {
          errorCount++;
        }

        // Progress update
        if ((i + 1) % 50 === 0) {
          this.logger.progress(i + 1, totalGames, `Processed ${processedCount} games`);
        }
      } catch (error) {
        errorCount++;
        this.logger.error(`Error processing game ${game.gameId}: ${error}`);
      }
    }

    this.logger.info(`Completed! Processed: ${processedCount}, Errors: ${errorCount}`);

    // Build summary
    const triggerSummaries: TriggerSeasonSummary[] = [];
    for (const trigger of this.triggers) {
      const stats = triggerStats.get(trigger.code)!;
      triggerSummaries.push({
        trigger: trigger.code,
        season: seasonStr,
        fires: stats.fires,
        hits: stats.hits,
        hit_rate: stats.fires > 0 ? Math.round((stats.hits / stats.fires) * 1000) / 1000 : 0,
        coverage: Math.round((stats.fires / processedCount) * 1000) / 1000,
      });
    }

    const summary: SeasonSummary = {
      season: seasonStr,
      totalGames,
      processedGames: processedCount,
      triggers: triggerSummaries,
      generatedAt: new Date().toISOString(),
    };

    // Save results
    this.resultsStorage.saveJson(summary, `${year}`, 'trigger_summary.json');
    this.resultsStorage.saveJson(results, `${year}`, 'game_results.json');

    this.logger.info(`Results saved to results/${year}/`);

    return summary;
  }

  /**
   * Compare results across multiple seasons
   */
  compareSeasons(years: number[]): TriggerCrossSeasonComparison[] {
    this.logger.info(`Comparing triggers across seasons: ${years.join(', ')}`);

    const comparisons: TriggerCrossSeasonComparison[] = [];

    for (const trigger of this.triggers) {
      const comparison: TriggerCrossSeasonComparison = {
        trigger: trigger.code,
      };

      const hitRates: number[] = [];

      for (const year of years) {
        const seasonStr = `${year}-${(year + 1).toString().slice(-2)}`;
        
        try {
          const summary = this.resultsStorage.loadJsonRequired<SeasonSummary>(
            `${year}`,
            'trigger_summary.json'
          );

          const triggerSummary = summary.triggers.find(t => t.trigger === trigger.code);
          if (triggerSummary) {
            comparison[seasonStr] = triggerSummary.hit_rate;
            hitRates.push(triggerSummary.hit_rate);
          }
        } catch (error) {
          this.logger.warn(`Could not load results for ${year}: ${error}`);
        }
      }

      // Calculate delta (difference between first and last season)
      if (hitRates.length >= 2) {
        comparison.delta = Math.round((hitRates[hitRates.length - 1] - hitRates[0]) * 1000) / 1000;
      }

      comparisons.push(comparison);
    }

    // Save comparison
    this.resultsStorage.saveJson(comparisons, 'cross_season_comparison.json');
    this.logger.info('Cross-season comparison saved');

    return comparisons;
  }

  /**
   * Full pipeline: fetch data and evaluate triggers
   */
  async runFullPipeline(year: number, limit?: number): Promise<SeasonSummary> {
    this.logger.info(`=== Starting Full Pipeline for ${year} ===`);
    if (limit) {
      this.logger.info(`Limited to ${limit} games`);
    }

    // Step 1: Fetch season schedule
    await this.fetchSeasonGames(year);

    // Step 2: Fetch all game data
    await this.fetchAllGameData(year, limit);

    // Step 3: Evaluate triggers
    const summary = await this.evaluateSeason(year, limit);

    this.logger.info(`=== Pipeline Complete for ${year} ===`);
    this.printSummary(summary);

    return summary;
  }

  /**
   * Print summary to console
   */
  printSummary(summary: SeasonSummary): void {
    console.log('\n========================================');
    console.log(`TRIGGER EVALUATION SUMMARY - ${summary.season}`);
    console.log('========================================');
    console.log(`Total Games: ${summary.totalGames}`);
    console.log(`Processed: ${summary.processedGames}`);
    console.log('----------------------------------------');
    console.log('Trigger      | Fires | Hits | Hit Rate | Coverage');
    console.log('-------------|-------|------|----------|----------');
    
    for (const t of summary.triggers) {
      const trigger = t.trigger.padEnd(12);
      const fires = t.fires.toString().padStart(5);
      const hits = t.hits.toString().padStart(4);
      const hitRate = (t.hit_rate * 100).toFixed(1).padStart(7) + '%';
      const coverage = (t.coverage * 100).toFixed(1).padStart(7) + '%';
      console.log(`${trigger} | ${fires} | ${hits} | ${hitRate} | ${coverage}`);
    }
    
    console.log('========================================\n');
  }

  /**
   * Get status of data for a season
   */
  getSeasonStatus(year: number): { total: number; complete: number; incomplete: string[] } {
    return this.fetcher.getCompleteGameCount(year);
  }
}

export default TriggerEngine;
