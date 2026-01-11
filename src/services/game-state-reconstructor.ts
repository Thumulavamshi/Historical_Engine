/**
 * Game State Reconstructor
 * 
 * Reconstructs game state at various points (halftime, mid-Q3, end of Q3)
 * from boxscore and play-by-play data.
 * 
 * Implements STEP 3 of the execution flow.
 */

import { 
  BoxscoreResponse, 
  SummaryResponse, 
  PbpResponse, 
  PbpEvent,
  TeamStatistics,
  BoxscoreTeam 
} from '../types/api.types';
import { 
  GameState, 
  TeamStats, 
  HalftimeState, 
  EndOfQ3State, 
  MidQ3State,
  QuarterScore 
} from '../types/engine.types';
import { Logger, createLogger } from '../utils/logger';

export class GameStateReconstructor {
  private logger: Logger;

  constructor() {
    this.logger = createLogger('GameStateReconstructor');
  }

  /**
   * Reconstruct complete game state from API data
   */
  reconstructGameState(
    gameId: string,
    summary: SummaryResponse,
    boxscore: BoxscoreResponse,
    pbp: PbpResponse
  ): GameState {
    // Determine winner
    const finalHomePoints = summary.home.points;
    const finalAwayPoints = summary.away.points;
    const winner: 'home' | 'away' = finalHomePoints > finalAwayPoints ? 'home' : 'away';

    // Extract quarter scores
    const quarterScores = this.extractQuarterScores(boxscore);

    // Build final stats
    const finalHomeStats = this.buildTeamStats(summary.home.id, summary.home.name, summary.home.statistics);
    const finalAwayStats = this.buildTeamStats(summary.away.id, summary.away.name, summary.away.statistics);

    // Calculate possessions for final stats
    finalHomeStats.possessions = this.estimatePossessions(finalHomeStats, finalAwayStats);
    finalAwayStats.possessions = this.estimatePossessions(finalAwayStats, finalHomeStats);

    // Reconstruct halftime state
    const halftime = this.reconstructHalftimeState(boxscore, pbp);

    // Reconstruct end of Q3 state
    const endOfQ3 = this.reconstructEndOfQ3State(boxscore, pbp);

    // Reconstruct mid-Q3 state (at 6:00 mark)
    const midQ3 = this.reconstructMidQ3State(pbp, boxscore);

    return {
      gameId,
      homeTeamId: summary.home.id,
      awayTeamId: summary.away.id,
      homeTeamName: `${summary.home.market} ${summary.home.name}`,
      awayTeamName: `${summary.away.market} ${summary.away.name}`,
      finalHomePoints,
      finalAwayPoints,
      winner,
      quarterScores,
      halftime,
      endOfQ3,
      midQ3,
      finalHomeStats,
      finalAwayStats,
    };
  }

  /**
   * Extract quarter-by-quarter scores from boxscore
   */
  private extractQuarterScores(boxscore: BoxscoreResponse): QuarterScore[] {
    const scores: QuarterScore[] = [];

    const homeScoring = boxscore.home.scoring || [];
    const awayScoring = boxscore.away.scoring || [];

    for (let q = 1; q <= 4; q++) {
      const homeQ = homeScoring.find(s => s.number === q);
      const awayQ = awayScoring.find(s => s.number === q);

      scores.push({
        quarter: q,
        homePoints: homeQ?.points ?? 0,
        awayPoints: awayQ?.points ?? 0,
      });
    }

    return scores;
  }

  /**
   * Build TeamStats from API statistics
   */
  private buildTeamStats(teamId: string, teamName: string, stats: TeamStatistics): TeamStats {
    return {
      teamId,
      teamName,
      points: stats.points,
      fieldGoalsMade: stats.field_goals_made,
      fieldGoalsAttempted: stats.field_goals_att,
      threePointersMade: stats.three_points_made,
      threePointersAttempted: stats.three_points_att,
      freeThrowsMade: stats.free_throws_made,
      freeThrowsAttempted: stats.free_throws_att,
      offensiveRebounds: stats.offensive_rebounds,
      defensiveRebounds: stats.defensive_rebounds,
      totalRebounds: stats.rebounds,
      assists: stats.assists,
      steals: stats.steals,
      blocks: stats.blocks,
      turnovers: stats.turnovers + (stats.team_turnovers ?? 0),
      personalFouls: stats.personal_fouls,
      benchPoints: stats.bench_points,
      fastBreakPoints: stats.fast_break_pts,
      secondChancePoints: stats.second_chance_pts,
      pointsOffTurnovers: stats.points_off_turnovers,
      pointsInPaint: stats.points_in_paint,
    };
  }

  /**
   * Estimate possessions using standard formula
   * Team Possessions ≈ FGA + 0.44 * FTA - OREB + TOV
   * 
   * Note: Returns individual team possessions, NOT averaged
   */
  estimatePossessions(team: TeamStats, opponent: TeamStats): number {
    const teamPoss = team.fieldGoalsAttempted 
      + 0.44 * team.freeThrowsAttempted 
      - team.offensiveRebounds 
      + team.turnovers;
    
    return Math.round(teamPoss);
  }

  /**
   * Reconstruct halftime state (after Q1 + Q2)
   */
  private reconstructHalftimeState(boxscore: BoxscoreResponse, pbp: PbpResponse): HalftimeState {
    // Get Q1 and Q2 scores
    const homeQ1 = boxscore.home.scoring?.find(s => s.number === 1)?.points ?? 0;
    const homeQ2 = boxscore.home.scoring?.find(s => s.number === 2)?.points ?? 0;
    const awayQ1 = boxscore.away.scoring?.find(s => s.number === 1)?.points ?? 0;
    const awayQ2 = boxscore.away.scoring?.find(s => s.number === 2)?.points ?? 0;

    const homePoints = homeQ1 + homeQ2;
    const awayPoints = awayQ1 + awayQ2;

    // Reconstruct stats from PBP for first half
    const homeStats = this.reconstructStatsFromPbp(pbp, boxscore.home.id, boxscore.home.name, [1, 2]);
    const awayStats = this.reconstructStatsFromPbp(pbp, boxscore.away.id, boxscore.away.name, [1, 2]);

    // Set points from scoring (more reliable)
    homeStats.points = homePoints;
    awayStats.points = awayPoints;

    // Calculate possessions
    homeStats.possessions = this.estimatePossessions(homeStats, awayStats);
    awayStats.possessions = this.estimatePossessions(awayStats, homeStats);

    return {
      homeStats,
      awayStats,
      homePoints,
      awayPoints,
    };
  }

  /**
   * Reconstruct end of Q3 state
   */
  private reconstructEndOfQ3State(boxscore: BoxscoreResponse, pbp: PbpResponse): EndOfQ3State {
    // Get Q1, Q2, Q3 scores
    const homeQ1 = boxscore.home.scoring?.find(s => s.number === 1)?.points ?? 0;
    const homeQ2 = boxscore.home.scoring?.find(s => s.number === 2)?.points ?? 0;
    const homeQ3 = boxscore.home.scoring?.find(s => s.number === 3)?.points ?? 0;
    const awayQ1 = boxscore.away.scoring?.find(s => s.number === 1)?.points ?? 0;
    const awayQ2 = boxscore.away.scoring?.find(s => s.number === 2)?.points ?? 0;
    const awayQ3 = boxscore.away.scoring?.find(s => s.number === 3)?.points ?? 0;

    const homePoints = homeQ1 + homeQ2 + homeQ3;
    const awayPoints = awayQ1 + awayQ2 + awayQ3;

    // Reconstruct stats from PBP for first 3 quarters
    const homeStats = this.reconstructStatsFromPbp(pbp, boxscore.home.id, boxscore.home.name, [1, 2, 3]);
    const awayStats = this.reconstructStatsFromPbp(pbp, boxscore.away.id, boxscore.away.name, [1, 2, 3]);

    // Set points from scoring
    homeStats.points = homePoints;
    awayStats.points = awayPoints;

    // Calculate possessions
    homeStats.possessions = this.estimatePossessions(homeStats, awayStats);
    awayStats.possessions = this.estimatePossessions(awayStats, homeStats);

    return {
      homeStats,
      awayStats,
      homePoints,
      awayPoints,
    };
  }

  /**
   * Reconstruct mid-Q3 state (at 6:00 mark)
   */
  private reconstructMidQ3State(pbp: PbpResponse, boxscore: BoxscoreResponse): MidQ3State | undefined {
    // Find Q3 period
    const q3 = pbp.periods?.find(p => p.number === 3);
    if (!q3) {
      return undefined;
    }

    // Find events around 6:00 mark
    const targetClock = this.clockToSeconds('6:00');
    let cutoffEventIndex = 0;

    for (let i = 0; i < q3.events.length; i++) {
      const event = q3.events[i];
      const eventSeconds = this.clockToSeconds(event.clock);
      
      if (eventSeconds <= targetClock) {
        cutoffEventIndex = i;
        break;
      }
    }

    // Reconstruct stats up to Q2 + partial Q3
    const homeStats = this.reconstructStatsFromPbp(pbp, boxscore.home.id, boxscore.home.name, [1, 2]);
    const awayStats = this.reconstructStatsFromPbp(pbp, boxscore.away.id, boxscore.away.name, [1, 2]);

    // Add partial Q3 stats
    this.addPartialQuarterStats(homeStats, q3.events.slice(0, cutoffEventIndex + 1), boxscore.home.id);
    this.addPartialQuarterStats(awayStats, q3.events.slice(0, cutoffEventIndex + 1), boxscore.away.id);

    // Calculate possessions
    homeStats.possessions = this.estimatePossessions(homeStats, awayStats);
    awayStats.possessions = this.estimatePossessions(awayStats, homeStats);

    return {
      clock: '6:00',
      homeStats,
      awayStats,
      homePoints: homeStats.points,
      awayPoints: awayStats.points,
    };
  }

  /**
   * Convert clock string to seconds
   */
  private clockToSeconds(clock: string): number {
    if (!clock) return 0;
    const parts = clock.split(':');
    if (parts.length !== 2) return 0;
    return parseInt(parts[0]) * 60 + parseInt(parts[1]);
  }

  /**
   * Reconstruct team stats from play-by-play for specific quarters
   */
  private reconstructStatsFromPbp(
    pbp: PbpResponse, 
    teamId: string, 
    teamName: string,
    quarters: number[]
  ): TeamStats {
    const stats: TeamStats = {
      teamId,
      teamName,
      points: 0,
      fieldGoalsMade: 0,
      fieldGoalsAttempted: 0,
      threePointersMade: 0,
      threePointersAttempted: 0,
      freeThrowsMade: 0,
      freeThrowsAttempted: 0,
      offensiveRebounds: 0,
      defensiveRebounds: 0,
      totalRebounds: 0,
      assists: 0,
      steals: 0,
      blocks: 0,
      turnovers: 0,
      personalFouls: 0,
    };

    if (!pbp.periods) return stats;

    for (const period of pbp.periods) {
      if (!quarters.includes(period.number)) continue;
      
      for (const event of period.events) {
        // Use event_type for primary classification
        const eventType = (event as any).event_type;
        const attribution = event.attribution;
        
        // Handle event-level types (scoring events use event_type)
        if (attribution?.id === teamId) {
          switch (eventType) {
            case 'twopointmade':
              stats.fieldGoalsMade++;
              stats.fieldGoalsAttempted++;
              stats.points += 2;
              break;
            case 'twopointmiss':
              stats.fieldGoalsAttempted++;
              break;
            case 'threepointmade':
              stats.fieldGoalsMade++;
              stats.fieldGoalsAttempted++;
              stats.threePointersMade++;
              stats.threePointersAttempted++;
              stats.points += 3;
              break;
            case 'threepointmiss':
              stats.fieldGoalsAttempted++;
              stats.threePointersAttempted++;
              break;
            case 'freethrowmade':
              stats.freeThrowsMade++;
              stats.freeThrowsAttempted++;
              stats.points += 1;
              break;
            case 'freethrowmiss':
              stats.freeThrowsAttempted++;
              break;
          }
        }
        
        // Handle statistics array (for rebounds, assists, etc.)
        if (!event.statistics) continue;

        for (const stat of event.statistics) {
          if (stat.team?.id !== teamId) continue;

          // Handle stat with extended type info
          const statWithRebound = stat as any;

          switch (stat.type) {
            case 'rebound':
              // Check rebound_type field for offensive vs defensive
              if (statWithRebound.rebound_type === 'offensive') {
                stats.offensiveRebounds++;
              } else if (statWithRebound.rebound_type === 'defensive') {
                stats.defensiveRebounds++;
              }
              stats.totalRebounds++;
              break;
            case 'offensiverebound':
              stats.offensiveRebounds++;
              stats.totalRebounds++;
              break;
            case 'defensiverebound':
              stats.defensiveRebounds++;
              stats.totalRebounds++;
              break;
            case 'assist':
              stats.assists++;
              break;
            case 'steal':
              stats.steals++;
              break;
            case 'block':
              stats.blocks++;
              break;
            case 'turnover':
              stats.turnovers++;
              break;
            case 'personalfoul':
              stats.personalFouls++;
              break;
          }
        }
      }
    }

    return stats;
  }

  /**
   * Add partial quarter stats from events
   */
  private addPartialQuarterStats(stats: TeamStats, events: PbpEvent[], teamId: string): void {
    for (const event of events) {
      // Use event_type for primary classification
      const eventType = (event as any).event_type;
      const attribution = event.attribution;
      
      // Handle event-level types (scoring events use event_type)
      if (attribution?.id === teamId) {
        switch (eventType) {
          case 'twopointmade':
            stats.fieldGoalsMade++;
            stats.fieldGoalsAttempted++;
            stats.points += 2;
            break;
          case 'twopointmiss':
            stats.fieldGoalsAttempted++;
            break;
          case 'threepointmade':
            stats.fieldGoalsMade++;
            stats.fieldGoalsAttempted++;
            stats.threePointersMade++;
            stats.threePointersAttempted++;
            stats.points += 3;
            break;
          case 'threepointmiss':
            stats.fieldGoalsAttempted++;
            stats.threePointersAttempted++;
            break;
          case 'freethrowmade':
            stats.freeThrowsMade++;
            stats.freeThrowsAttempted++;
            stats.points += 1;
            break;
          case 'freethrowmiss':
            stats.freeThrowsAttempted++;
            break;
        }
      }
      
      // Handle statistics array (for rebounds, assists, etc.)
      if (!event.statistics) continue;

      for (const stat of event.statistics) {
        if (stat.team?.id !== teamId) continue;

        // Handle stat with extended type info
        const statWithRebound = stat as any;

        switch (stat.type) {
          case 'rebound':
            // Check rebound_type field for offensive vs defensive
            if (statWithRebound.rebound_type === 'offensive') {
              stats.offensiveRebounds++;
            } else if (statWithRebound.rebound_type === 'defensive') {
              stats.defensiveRebounds++;
            }
            stats.totalRebounds++;
            break;
          case 'offensiverebound':
            stats.offensiveRebounds++;
            stats.totalRebounds++;
            break;
          case 'defensiverebound':
            stats.defensiveRebounds++;
            stats.totalRebounds++;
            break;
          case 'assist':
            stats.assists++;
            break;
          case 'steal':
            stats.steals++;
            break;
          case 'block':
            stats.blocks++;
            break;
          case 'turnover':
            stats.turnovers++;
            break;
          case 'personalfoul':
            stats.personalFouls++;
            break;
        }
      }
    }
  }
}

export default GameStateReconstructor;
