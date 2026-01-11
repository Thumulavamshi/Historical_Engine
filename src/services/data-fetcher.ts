/**
 * Data Fetcher Service
 * 
 * Handles fetching and caching game data from the Sportradar API.
 * Implements STEP 1 and STEP 2 of the execution flow.
 */

import { SportradarApiClient } from '../api/client';
import { FileStorage } from '../utils/storage';
import { Logger, createLogger } from '../utils/logger';
import { SeasonGames, StoredGameData } from '../types/engine.types';
import { ScheduleResponse, BoxscoreResponse, SummaryResponse, PbpResponse } from '../types/api.types';

export interface DataFetcherConfig {
  apiClient: SportradarApiClient;
  dataDir: string;
  skipExisting?: boolean;
}

export class DataFetcher {
  private api: SportradarApiClient;
  private storage: FileStorage;
  private logger: Logger;
  private skipExisting: boolean;

  constructor(config: DataFetcherConfig) {
    this.api = config.apiClient;
    this.storage = new FileStorage(config.dataDir);
    this.logger = createLogger('DataFetcher');
    this.skipExisting = config.skipExisting ?? true;
  }

  // ============================================
  // STEP 1: Fetch Season Games
  // ============================================

  /**
   * Fetch all games for a season and save to data/seasons/{year}/games.json
   */
  async fetchSeasonGames(year: number, seasonType: string = 'REG'): Promise<SeasonGames> {
    const seasonKey = `${year}`;
    const gamesFile = `seasons/${seasonKey}/games.json`;

    // Check cache
    if (this.skipExisting && this.storage.exists(gamesFile)) {
      this.logger.info(`Season ${year} games already fetched, loading from cache...`);
      return this.storage.loadJsonRequired<SeasonGames>(gamesFile);
    }

    this.logger.info(`Fetching schedule for ${year} ${seasonType} season...`);

    const schedule: ScheduleResponse = await this.api.getSeasonSchedule(year, 'REG');

    // Filter for completed games only
    const completedGames = schedule.games.filter(game => 
      game.status === 'closed' || game.status === 'complete'
    );

    const seasonGames: SeasonGames = {
      season: `${year}-${(year + 1).toString().slice(-2)}`,
      seasonType: seasonType,
      fetchedAt: new Date().toISOString(),
      games: completedGames.map(game => ({
        gameId: game.id,
        homeTeamId: game.home.id,
        awayTeamId: game.away.id,
        scheduled: game.scheduled,
        status: game.status,
      })),
    };

    this.storage.saveJson(seasonGames, gamesFile);
    this.logger.info(`Found ${seasonGames.games.length} completed games for ${year} season`);

    return seasonGames;
  }

  /**
   * Get list of game IDs for a season (from cache)
   */
  getSeasonGameIds(year: number): string[] {
    const gamesFile = `seasons/${year}/games.json`;
    
    if (!this.storage.exists(gamesFile)) {
      throw new Error(`Season ${year} not fetched yet. Run fetchSeasonGames first.`);
    }

    const seasonGames = this.storage.loadJsonRequired<SeasonGames>(gamesFile);
    return seasonGames.games.map(g => g.gameId);
  }

  // ============================================
  // STEP 2: Process Games Sequentially
  // ============================================

  /**
   * Fetch all data for a single game
   */
  async fetchGameData(gameId: string): Promise<StoredGameData> {
    const gameDir = `games/${gameId}`;

    // Check if all files exist
    const hasSummary = this.storage.exists(gameDir, 'summary.json');
    const hasBoxscore = this.storage.exists(gameDir, 'boxscore.json');
    const hasPbp = this.storage.exists(gameDir, 'pbp.json');

    if (this.skipExisting && hasSummary && hasBoxscore && hasPbp) {
      this.logger.debug(`Game ${gameId} already fetched, skipping...`);
      return this.loadGameData(gameId);
    }

    const gameData: StoredGameData = {
      gameId,
      homeTeamId: '',
      awayTeamId: '',
      fetchedAt: new Date().toISOString(),
    };

    // Fetch summary
    if (!hasSummary) {
      this.logger.debug(`Fetching summary for game ${gameId}...`);
      try {
        const summary = await this.api.getGameSummary(gameId);
        this.storage.saveJson(summary, gameDir, 'summary.json');
        gameData.summary = summary;
        gameData.homeTeamId = summary.home.id;
        gameData.awayTeamId = summary.away.id;
      } catch (error) {
        this.logger.error(`Failed to fetch summary for ${gameId}: ${error}`);
      }
    }

    // Fetch boxscore
    if (!hasBoxscore) {
      this.logger.debug(`Fetching boxscore for game ${gameId}...`);
      try {
        const boxscore = await this.api.getGameBoxscore(gameId);
        this.storage.saveJson(boxscore, gameDir, 'boxscore.json');
        gameData.boxscore = boxscore;
      } catch (error) {
        this.logger.error(`Failed to fetch boxscore for ${gameId}: ${error}`);
      }
    }

    // Fetch play-by-play
    if (!hasPbp) {
      this.logger.debug(`Fetching PBP for game ${gameId}...`);
      try {
        const pbp = await this.api.getGamePbp(gameId);
        this.storage.saveJson(pbp, gameDir, 'pbp.json');
        gameData.pbp = pbp;
      } catch (error) {
        this.logger.error(`Failed to fetch PBP for ${gameId}: ${error}`);
      }
    }

    return gameData;
  }

  /**
   * Fetch data for all games in a season
   * @param year Season year
   * @param limit Optional limit on number of games to fetch
   * @param batchSize Batch size for progress logging
   */
  async fetchAllGameData(year: number, limit?: number, batchSize: number = 10): Promise<void> {
    const seasonGames = this.storage.loadJsonRequired<SeasonGames>(`seasons/${year}/games.json`);
    
    // Apply limit if specified
    const gamesToFetch = limit ? seasonGames.games.slice(0, limit) : seasonGames.games;
    const totalGames = gamesToFetch.length;

    if (limit) {
      this.logger.info(`Starting to fetch data for ${totalGames} games (limited from ${seasonGames.games.length})...`);
    } else {
      this.logger.info(`Starting to fetch data for ${totalGames} games...`);
    }

    let processed = 0;
    let skipped = 0;
    let errors = 0;

    for (const game of gamesToFetch) {
      try {
        const gameDir = `games/${game.gameId}`;
        const alreadyFetched = 
          this.storage.exists(gameDir, 'summary.json') &&
          this.storage.exists(gameDir, 'boxscore.json') &&
          this.storage.exists(gameDir, 'pbp.json');

        if (this.skipExisting && alreadyFetched) {
          skipped++;
          processed++;
          continue;
        }

        await this.fetchGameData(game.gameId);
        processed++;

        this.logger.progress(processed, totalGames, `Game ${game.gameId}`);

        // Progress update every batch
        if (processed % batchSize === 0) {
          this.logger.info(`Progress: ${processed}/${totalGames} (${skipped} skipped, ${errors} errors)`);
        }
      } catch (error) {
        errors++;
        this.logger.error(`Failed to process game ${game.gameId}: ${error}`);
      }
    }

    this.logger.info(`Completed! Processed: ${processed}, Skipped: ${skipped}, Errors: ${errors}`);
  }

  /**
   * Load game data from cache
   */
  loadGameData(gameId: string): StoredGameData {
    const gameDir = `games/${gameId}`;

    return {
      gameId,
      homeTeamId: '',
      awayTeamId: '',
      fetchedAt: '',
      summary: this.storage.loadJson<SummaryResponse | undefined>(undefined, gameDir, 'summary.json'),
      boxscore: this.storage.loadJson<BoxscoreResponse | undefined>(undefined, gameDir, 'boxscore.json'),
      pbp: this.storage.loadJson<PbpResponse | undefined>(undefined, gameDir, 'pbp.json'),
    };
  }

  /**
   * Check if a game has all required data
   */
  hasCompleteGameData(gameId: string): boolean {
    const gameDir = `games/${gameId}`;
    return (
      this.storage.exists(gameDir, 'summary.json') &&
      this.storage.exists(gameDir, 'boxscore.json') &&
      this.storage.exists(gameDir, 'pbp.json')
    );
  }

  /**
   * Get count of games with complete data
   */
  getCompleteGameCount(year: number): { total: number; complete: number; incomplete: string[] } {
    const seasonGames = this.storage.loadJsonRequired<SeasonGames>(`seasons/${year}/games.json`);
    const incomplete: string[] = [];

    for (const game of seasonGames.games) {
      if (!this.hasCompleteGameData(game.gameId)) {
        incomplete.push(game.gameId);
      }
    }

    return {
      total: seasonGames.games.length,
      complete: seasonGames.games.length - incomplete.length,
      incomplete,
    };
  }
}

export default DataFetcher;
