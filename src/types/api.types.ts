/**
 * Type definitions for Sportradar NBA v8 API responses
 */

// ============================================
// Common Types
// ============================================

export interface Team {
  id: string;
  name: string;
  market: string;
  alias: string;
  sr_id?: string;
}

export interface Player {
  id: string;
  full_name: string;
  first_name: string;
  last_name: string;
  jersey_number?: string;
  position?: string;
  primary_position?: string;
}

export interface Venue {
  id: string;
  name: string;
  city: string;
  state?: string;
  country: string;
  capacity?: number;
}

// ============================================
// Schedule Types
// ============================================

export interface ScheduleGame {
  id: string;
  status: string;
  coverage: string;
  scheduled: string;
  home: Team;
  away: Team;
  venue?: Venue;
  broadcast?: {
    network: string;
  };
  home_points?: number;
  away_points?: number;
}

export interface ScheduleResponse {
  league: {
    id: string;
    name: string;
    alias: string;
  };
  season: {
    id: string;
    year: number;
    type: string;
  };
  games: ScheduleGame[];
}

// ============================================
// Boxscore Types
// ============================================

export interface PlayerStatistics {
  minutes: string;
  field_goals_made: number;
  field_goals_att: number;
  three_points_made: number;
  three_points_att: number;
  two_points_made: number;
  two_points_att: number;
  free_throws_made: number;
  free_throws_att: number;
  offensive_rebounds: number;
  defensive_rebounds: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  personal_fouls: number;
  points: number;
  plus_minus?: number;
}

export interface TeamStatistics {
  minutes: string;
  field_goals_made: number;
  field_goals_att: number;
  three_points_made: number;
  three_points_att: number;
  two_points_made: number;
  two_points_att: number;
  blocked_att: number;
  free_throws_made: number;
  free_throws_att: number;
  offensive_rebounds: number;
  defensive_rebounds: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  team_turnovers?: number;
  personal_fouls: number;
  flagrant_fouls?: number;
  technical_fouls?: number;
  points: number;
  fast_break_pts?: number;
  second_chance_pts?: number;
  team_rebounds?: number;
  points_off_turnovers?: number;
  points_in_paint?: number;
  points_in_paint_made?: number;
  points_in_paint_att?: number;
  biggest_lead?: number;
  bench_points?: number;
  effective_fg_pct?: number;
  true_shooting_pct?: number;
  fouls_drawn?: number;
  offensive_fouls?: number;
  team_tech_fouls?: number;
  coach_tech_fouls?: number;
  pls_min?: number;
}

export interface BoxscorePlayer extends Player {
  starter: boolean;
  played: boolean;
  active: boolean;
  statistics?: PlayerStatistics;
}

export interface BoxscoreTeam extends Team {
  points: number;
  scoring: QuarterScore[];
  statistics: TeamStatistics;
  players: BoxscorePlayer[];
}

export interface QuarterScore {
  type: string;
  number: number;
  sequence: number;
  points: number;
}

export interface BoxscoreResponse {
  id: string;
  status: string;
  coverage: string;
  scheduled: string;
  duration?: string;
  attendance?: number;
  lead_changes?: number;
  times_tied?: number;
  clock?: string;
  quarter?: number;
  home: BoxscoreTeam;
  away: BoxscoreTeam;
}

// ============================================
// Summary Types
// ============================================

export interface SummaryResponse {
  id: string;
  status: string;
  coverage: string;
  scheduled: string;
  duration?: string;
  attendance?: number;
  lead_changes?: number;
  times_tied?: number;
  clock?: string;
  quarter?: number;
  home: BoxscoreTeam;
  away: BoxscoreTeam;
}

// ============================================
// Play-by-Play Types
// ============================================

export interface PbpEvent {
  id: string;
  clock: string;
  description: string;
  event_type: string;
  attribution?: Team;
  location?: {
    coord_x: number;
    coord_y: number;
  };
  possession?: Team;
  on_court?: {
    home: { players: Player[] };
    away: { players: Player[] };
  };
  statistics?: Array<{
    type: string;
    team: Team;
    player?: Player;
  }>;
}

export interface PbpQuarter {
  type: string;
  number: number;
  sequence: number;
  events: PbpEvent[];
}

export interface PbpResponse {
  id: string;
  status: string;
  coverage: string;
  scheduled: string;
  home: Team;
  away: Team;
  periods: PbpQuarter[];
}

// ============================================
// Team Profile Types
// ============================================

export interface TeamProfileResponse {
  id: string;
  name: string;
  market: string;
  alias: string;
  founded?: number;
  sr_id?: string;
  venue?: Venue;
  league?: {
    id: string;
    name: string;
    alias: string;
  };
  conference?: {
    id: string;
    name: string;
    alias: string;
  };
  division?: {
    id: string;
    name: string;
    alias: string;
  };
  coaches?: Array<{
    id: string;
    full_name: string;
    position: string;
  }>;
  players?: Player[];
}

// ============================================
// Standings Types
// ============================================

export interface StandingsTeam {
  id: string;
  name: string;
  market: string;
  wins: number;
  losses: number;
  win_pct: number;
  games_behind?: number;
  streak?: {
    kind: string;
    length: number;
  };
  calc_rank?: {
    conf_rank?: number;
    div_rank?: number;
  };
}

export interface StandingsDivision {
  id: string;
  name: string;
  alias: string;
  teams: StandingsTeam[];
}

export interface StandingsConference {
  id: string;
  name: string;
  alias: string;
  divisions: StandingsDivision[];
}

export interface StandingsResponse {
  league: {
    id: string;
    name: string;
    alias: string;
  };
  season: {
    id: string;
    year: number;
    type: string;
  };
  conferences: StandingsConference[];
}

// ============================================
// Injuries Types
// ============================================

export interface InjuredPlayer extends Player {
  status: string;
  desc?: string;
  start_date?: string;
  update_date?: string;
}

export interface InjuredTeam extends Team {
  players: InjuredPlayer[];
}

export interface InjuriesResponse {
  teams: InjuredTeam[];
}

// ============================================
// Hierarchy Types
// ============================================

export interface HierarchyResponse {
  league: {
    id: string;
    name: string;
    alias: string;
  };
  conferences: Array<{
    id: string;
    name: string;
    alias: string;
    divisions: Array<{
      id: string;
      name: string;
      alias: string;
      teams: Team[];
    }>;
  }>;
}

// ============================================
// Seasons Types
// ============================================

export interface SeasonsResponse {
  seasons: Array<{
    id: string;
    year: number;
    type: string;
  }>;
}

// ============================================
// Team Statistics Types
// ============================================

export interface TeamSeasonStatistics {
  own_record: TeamStatistics;
  opponents: TeamStatistics;
  players: Array<{
    id: string;
    full_name: string;
    position: string;
    average: PlayerStatistics;
    total: PlayerStatistics;
  }>;
}

export interface TeamStatisticsResponse {
  id: string;
  name: string;
  market: string;
  season: {
    id: string;
    year: number;
    type: string;
  };
  own_record: TeamStatistics;
  opponents: TeamStatistics;
  players: Array<{
    id: string;
    full_name: string;
    statistics: {
      average: PlayerStatistics;
      total: PlayerStatistics;
    };
  }>;
}

// ============================================
// Transfers Types
// ============================================

export interface Transfer {
  id: string;
  effective_date: string;
  to_team?: Team;
  from_team?: Team;
  player: Player;
  type: string;
}

export interface TransfersResponse {
  league: {
    id: string;
    name: string;
    alias: string;
  };
  transfers: Transfer[];
}
