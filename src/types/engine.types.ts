/**
 * Internal types for the trigger evaluation engine
 */

// ============================================
// Game State Types
// ============================================

export interface TeamStats {
  teamId: string;
  teamName: string;
  
  // Basic stats
  points: number;
  fieldGoalsMade: number;
  fieldGoalsAttempted: number;
  threePointersMade: number;
  threePointersAttempted: number;
  freeThrowsMade: number;
  freeThrowsAttempted: number;
  offensiveRebounds: number;
  defensiveRebounds: number;
  totalRebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  personalFouls: number;
  
  // Optional stats
  benchPoints?: number;
  fastBreakPoints?: number;
  secondChancePoints?: number;
  pointsOffTurnovers?: number;
  pointsInPaint?: number;
  
  // Computed
  possessions?: number;
}

export interface QuarterStats {
  quarter: number;
  homeStats: TeamStats;
  awayStats: TeamStats;
  homePoints: number;
  awayPoints: number;
}

export interface HalftimeState {
  homeStats: TeamStats;
  awayStats: TeamStats;
  homePoints: number;
  awayPoints: number;
}

export interface EndOfQ3State {
  homeStats: TeamStats;
  awayStats: TeamStats;
  homePoints: number;
  awayPoints: number;
}

export interface MidQ3State {
  clock: string;  // e.g., "6:00"
  homeStats: TeamStats;
  awayStats: TeamStats;
  homePoints: number;
  awayPoints: number;
}

export interface GameState {
  gameId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTeamName: string;
  awayTeamName: string;
  
  // Final result
  finalHomePoints: number;
  finalAwayPoints: number;
  winner: 'home' | 'away';
  
  // Quarter-by-quarter
  quarterScores: QuarterScore[];
  
  // Key states
  halftime: HalftimeState;
  endOfQ3: EndOfQ3State;
  midQ3?: MidQ3State;
  
  // Full game stats
  finalHomeStats: TeamStats;
  finalAwayStats: TeamStats;
}

export interface QuarterScore {
  quarter: number;
  homePoints: number;
  awayPoints: number;
}

// ============================================
// Computed Metrics Types
// ============================================

export interface BaseMetrics {
  // Points Per Possession
  ppp: number;
  
  // Effective Field Goal %
  efgPct: number;
  
  // True Shooting %
  tsPct: number;
  
  // Turnover Rate
  tovPct: number;
  
  // Assist to Turnover Ratio
  astToRatio: number;
  
  // Defensive Rebound Rate
  drebPct: number;
  
  // Free Throw Rate
  ftr: number;
  
  // Pace
  pace: number;
}

export interface TeamMetrics {
  teamId: string;
  metrics: BaseMetrics;
}

export interface GameMetrics {
  gameId: string;
  home: TeamMetrics;
  away: TeamMetrics;
  
  // Comparative metrics
  netPossessionMargin: number;
  netRating: number;
  benchPointDifferential: number;
}

// ============================================
// Trigger Types
// ============================================

export type TriggerCode = 
  | 'NBA-04' 
  | 'NBA-06' 
  | 'NBA-14' 
  | 'NBA-22' 
  | 'NBA-27' 
  | 'NBA-29' 
  | 'NBA-31' 
  | 'NBA-36';

export interface TriggerCondition {
  description: string;
  evaluate: (state: GameState, metrics: GameMetrics) => boolean;
}

export interface TriggerDefinition {
  code: TriggerCode;
  name: string;
  description: string;
  conditions: TriggerCondition[];
  predictWinner: (state: GameState, metrics: GameMetrics) => 'home' | 'away';
}

export interface TriggerResult {
  triggerCode: TriggerCode;
  fired: boolean;
  predictedWinner?: 'home' | 'away';
  actualWinner: 'home' | 'away';
  correct?: boolean;
  gameId: string;
  details?: Record<string, any>;
}

export interface TriggerEvaluationResult {
  gameId: string;
  homeTeam: string;
  awayTeam: string;
  winner: 'home' | 'away';
  triggers: TriggerResult[];
}

// ============================================
// Aggregation Types
// ============================================

export interface TriggerSeasonSummary {
  trigger: TriggerCode;
  season: string;
  fires: number;
  hits: number;
  hit_rate: number;
  coverage: number;  // fires / total games
}

export interface TriggerCrossSeasonComparison {
  trigger: TriggerCode;
  delta?: number;
  [season: string]: number | string | undefined;
}

export interface SeasonSummary {
  season: string;
  totalGames: number;
  processedGames: number;
  triggers: TriggerSeasonSummary[];
  generatedAt: string;
}

// ============================================
// Storage Types
// ============================================

export interface StoredGameData {
  gameId: string;
  homeTeamId: string;
  awayTeamId: string;
  fetchedAt: string;
  summary?: any;
  boxscore?: any;
  pbp?: any;
}

export interface SeasonGames {
  season: string;
  seasonType: string;
  fetchedAt: string;
  games: Array<{
    gameId: string;
    homeTeamId: string;
    awayTeamId: string;
    scheduled: string;
    status: string;
  }>;
}

// ============================================
// Config Types
// ============================================

export interface EngineConfig {
  apiKey: string;
  apiBaseUrl: string;
  rateLimitMs: number;
  dataDir: string;
  resultsDir: string;
}

export interface SeasonConfig {
  year: number;
  type: 'REG';
}
