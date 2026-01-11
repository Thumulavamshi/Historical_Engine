/**
 * Sportradar NBA v8 API Client
 * 
 * Handles all API calls with rate limiting and error handling.
 * Uses ONLY the 13 approved endpoints.
 */

import axios, { AxiosInstance, AxiosError } from 'axios';
import {
  ScheduleResponse,
  BoxscoreResponse,
  SummaryResponse,
  PbpResponse,
  TeamProfileResponse,
  TeamStatisticsResponse,
  StandingsResponse,
  InjuriesResponse,
  HierarchyResponse,
  SeasonsResponse,
  TransfersResponse,
} from '../types/api.types';

export interface ApiClientConfig {
  apiKey: string;
  baseUrl?: string;
  rateLimitMs?: number;
}

export class SportradarApiClient {
  private client: AxiosInstance;
  private apiKey: string;
  private rateLimitMs: number;
  private lastRequestTime: number = 0;

  constructor(config: ApiClientConfig) {
    this.apiKey = config.apiKey;
    this.rateLimitMs = config.rateLimitMs ?? 1000;

    this.client = axios.create({
      baseURL: config.baseUrl ?? 'https://api.sportradar.com/nba/trial/v8/en',
      timeout: 30000,
      headers: {
        'Accept': 'application/json',
      },
    });
  }

  /**
   * Rate-limited request wrapper
   */
  private async request<T>(endpoint: string): Promise<T> {
    // Enforce rate limiting
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimitMs) {
      const waitTime = this.rateLimitMs - timeSinceLastRequest;
      await this.sleep(waitTime);
    }

    try {
      const url = `${endpoint}?api_key=${this.apiKey}`;
      console.log(`[API] Fetching: ${endpoint}`);
      
      const response = await this.client.get<T>(url);
      this.lastRequestTime = Date.now();
      
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError;
        if (axiosError.response?.status === 429) {
          // Rate limited - wait and retry
          console.log('[API] Rate limited, waiting 60 seconds...');
          await this.sleep(60000);
          return this.request<T>(endpoint);
        }
        throw new Error(`API Error: ${axiosError.response?.status} - ${axiosError.message}`);
      }
      throw error;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ============================================
  // Game Endpoints
  // ============================================

  /**
   * 1. Get game summary
   * /games/{game_id}/summary.json
   */
  async getGameSummary(gameId: string): Promise<SummaryResponse> {
    return this.request<SummaryResponse>(`/games/${gameId}/summary.json`);
  }

  /**
   * 2. Get game boxscore
   * /games/{game_id}/boxscore.json
   */
  async getGameBoxscore(gameId: string): Promise<BoxscoreResponse> {
    return this.request<BoxscoreResponse>(`/games/${gameId}/boxscore.json`);
  }

  /**
   * 3. Get game play-by-play
   * /games/{game_id}/pbp.json
   */
  async getGamePbp(gameId: string): Promise<PbpResponse> {
    return this.request<PbpResponse>(`/games/${gameId}/pbp.json`);
  }

  // ============================================
  // Schedule Endpoint
  // ============================================

  /**
   * 4. Get season schedule
   * /games/{year}/PST/schedule.json
   */
  async getSeasonSchedule(year: number, timezone: string = 'REG'): Promise<ScheduleResponse> {
    return this.request<ScheduleResponse>(`/games/${year}/${timezone}/schedule.json`);
  }

  // ============================================
  // League Endpoints
  // ============================================

  /**
   * 5. Get league hierarchy
   * /league/hierarchy.json
   */
  async getLeagueHierarchy(): Promise<HierarchyResponse> {
    return this.request<HierarchyResponse>('/league/hierarchy.json');
  }

  /**
   * 6. Get all teams
   * /league/teams.json
   */
  async getLeagueTeams(): Promise<{ teams: Array<{ id: string; name: string; market: string; alias: string }> }> {
    return this.request('/league/teams.json');
  }

  /**
   * 7. Get all seasons
   * /league/seasons.json
   */
  async getLeagueSeasons(): Promise<SeasonsResponse> {
    return this.request<SeasonsResponse>('/league/seasons.json');
  }

  /**
   * 8. Get league injuries
   * /league/injuries.json
   */
  async getLeagueInjuries(): Promise<InjuriesResponse> {
    return this.request<InjuriesResponse>('/league/injuries.json');
  }

  // ============================================
  // Team Endpoints
  // ============================================

  /**
   * 9. Get team profile
   * /teams/{team_id}/profile.json
   */
  async getTeamProfile(teamId: string): Promise<TeamProfileResponse> {
    return this.request<TeamProfileResponse>(`/teams/${teamId}/profile.json`);
  }

  /**
   * 10. Get team season statistics
   * /seasons/{year}/REG/teams/{team_id}/statistics.json
   */
  async getTeamStatistics(year: number, teamId: string, seasonType: string = 'REG'): Promise<TeamStatisticsResponse> {
    return this.request<TeamStatisticsResponse>(`/seasons/${year}/${seasonType}/teams/${teamId}/statistics.json`);
  }

  // ============================================
  // Player Endpoints
  // ============================================

  /**
   * 11. Get player profile
   * /players/{player_id}/profile.json
   */
  async getPlayerProfile(playerId: string): Promise<any> {
    return this.request(`/players/${playerId}/profile.json`);
  }

  // ============================================
  // Standings & Transfers
  // ============================================

  /**
   * 12. Get season standings
   * /seasons/{year}/REG/standings.json
   */
  async getSeasonStandings(year: number, seasonType: string = 'REG'): Promise<StandingsResponse> {
    return this.request<StandingsResponse>(`/seasons/${year}/${seasonType}/standings.json`);
  }

  /**
   * 13. Get daily transfers
   * /league/{year}/{month}/{day}/transfers.json
   */
  async getDailyTransfers(year: number, month: number, day: number): Promise<TransfersResponse> {
    const monthStr = month.toString().padStart(2, '0');
    const dayStr = day.toString().padStart(2, '0');
    return this.request<TransfersResponse>(`/league/${year}/${monthStr}/${dayStr}/transfers.json`);
  }
}

export default SportradarApiClient;
