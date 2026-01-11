/**
 * Metrics Calculator
 * 
 * Computes all base metrics from the Triggr Base Metrics document.
 * Implements only the metrics needed for trigger evaluation.
 */

import { TeamStats, BaseMetrics, TeamMetrics, GameMetrics, GameState } from '../types/engine.types';
import { Logger, createLogger } from '../utils/logger';

export class MetricsCalculator {
  private logger: Logger;

  constructor() {
    this.logger = createLogger('MetricsCalculator');
  }

  /**
   * Calculate all base metrics for a team
   */
  calculateTeamMetrics(stats: TeamStats, opponentStats: TeamStats, minutes: number = 48): BaseMetrics {
    const possessions = stats.possessions ?? this.estimatePossessions(stats, opponentStats);

    return {
      // 1. Points Per Possession (PPP)
      ppp: this.calculatePPP(stats.points, possessions),

      // 2. Effective Field Goal % (eFG%)
      efgPct: this.calculateEfgPct(stats.fieldGoalsMade, stats.threePointersMade, stats.fieldGoalsAttempted),

      // 3. True Shooting % (TS%)
      tsPct: this.calculateTsPct(stats.points, stats.fieldGoalsAttempted, stats.freeThrowsAttempted),

      // 4. Turnover Rate (TOV%)
      tovPct: this.calculateTovPct(stats.turnovers, possessions),

      // 5. Assist-to-Turnover Ratio (AST/TO)
      astToRatio: this.calculateAstToRatio(stats.assists, stats.turnovers),

      // 6. Defensive Rebound Rate (DREB%)
      drebPct: this.calculateDrebPct(stats.defensiveRebounds, opponentStats.offensiveRebounds),

      // 7. Free Throw Rate (FTr)
      ftr: this.calculateFtr(stats.freeThrowsAttempted, stats.fieldGoalsAttempted),

      // 9. Pace
      pace: this.calculatePace(possessions, minutes),
    };
  }

  /**
   * Calculate game-level metrics including comparisons
   */
  calculateGameMetrics(state: GameState): GameMetrics {
    const homeMetrics = this.calculateTeamMetrics(state.finalHomeStats, state.finalAwayStats);
    const awayMetrics = this.calculateTeamMetrics(state.finalAwayStats, state.finalHomeStats);

    return {
      gameId: state.gameId,
      home: {
        teamId: state.homeTeamId,
        metrics: homeMetrics,
      },
      away: {
        teamId: state.awayTeamId,
        metrics: awayMetrics,
      },

      // 8. Net Possession Margin
      netPossessionMargin: this.calculateNetPossessionMargin(
        state.finalHomeStats.offensiveRebounds,
        state.finalAwayStats.offensiveRebounds,
        state.finalHomeStats.turnovers,
        state.finalAwayStats.turnovers
      ),

      // 10. Net Rating
      netRating: this.calculateNetRating(homeMetrics.ppp, awayMetrics.ppp),

      // 11. Bench Point Differential
      benchPointDifferential: this.calculateBenchPointDiff(
        state.finalHomeStats.benchPoints,
        state.finalAwayStats.benchPoints
      ),
    };
  }

  /**
   * Calculate metrics at a specific game state (halftime, end of Q3, etc.)
   */
  calculateStateMetrics(
    homeStats: TeamStats,
    awayStats: TeamStats,
    minutes: number
  ): { home: BaseMetrics; away: BaseMetrics } {
    return {
      home: this.calculateTeamMetrics(homeStats, awayStats, minutes),
      away: this.calculateTeamMetrics(awayStats, homeStats, minutes),
    };
  }

  // ============================================
  // Individual Metric Calculations
  // ============================================

  /**
   * 1. Points Per Possession (PPP)
   * PPP = Points / Possessions
   */
  calculatePPP(points: number, possessions: number): number {
    if (possessions === 0) return 0;
    return this.round(points / possessions, 3);
  }

  /**
   * 2. Effective Field Goal % (eFG%)
   * eFG% = (FGM + 0.5 × 3PM) / FGA
   */
  calculateEfgPct(fgm: number, threePm: number, fga: number): number {
    if (fga === 0) return 0;
    return this.round((fgm + 0.5 * threePm) / fga, 3);
  }

  /**
   * 3. True Shooting % (TS%)
   * TS% = Points / (2 × (FGA + 0.44 × FTA))
   */
  calculateTsPct(points: number, fga: number, fta: number): number {
    const denominator = 2 * (fga + 0.44 * fta);
    if (denominator === 0) return 0;
    return this.round(points / denominator, 3);
  }

  /**
   * 4. Turnover Rate (TOV%)
   * TOV% = Turnovers / Possessions
   */
  calculateTovPct(turnovers: number, possessions: number): number {
    if (possessions === 0) return 0;
    return this.round(turnovers / possessions, 3);
  }

  /**
   * 5. Assist-to-Turnover Ratio (AST/TO)
   */
  calculateAstToRatio(assists: number, turnovers: number): number {
    if (turnovers === 0) return assists > 0 ? 999 : 0;
    return this.round(assists / turnovers, 2);
  }

  /**
   * 6. Defensive Rebound Rate (DREB%)
   * DREB% = Team DREB / (Team DREB + Opponent OREB)
   */
  calculateDrebPct(teamDreb: number, opponentOreb: number): number {
    const total = teamDreb + opponentOreb;
    if (total === 0) return 0;
    return this.round(teamDreb / total, 3);
  }

  /**
   * 7. Free Throw Rate (FTr)
   * FTr = FTA / FGA
   */
  calculateFtr(fta: number, fga: number): number {
    if (fga === 0) return 0;
    return this.round(fta / fga, 3);
  }

  /**
   * 8. Net Possession Margin
   * (OREB_A − OREB_B) + (TOV_B − TOV_A)
   */
  calculateNetPossessionMargin(
    orebA: number,
    orebB: number,
    tovA: number,
    tovB: number
  ): number {
    return (orebA - orebB) + (tovB - tovA);
  }

  /**
   * 9. Pace
   * (Possessions / Minutes) × 48
   */
  calculatePace(possessions: number, minutes: number): number {
    if (minutes === 0) return 0;
    return this.round((possessions / minutes) * 48, 1);
  }

  /**
   * 10. Net Rating (Live)
   * (PPP_A − PPP_B) × 100
   */
  calculateNetRating(pppA: number, pppB: number): number {
    return this.round((pppA - pppB) * 100, 1);
  }

  /**
   * 11. Bench Point Differential
   * BenchPts_A − BenchPts_B
   */
  calculateBenchPointDiff(benchA?: number, benchB?: number): number {
    return (benchA ?? 0) - (benchB ?? 0);
  }

  // ============================================
  // Utility Methods
  // ============================================

  /**
   * Estimate possessions using standard formula
   * Team Possessions ≈ FGA + 0.44 * FTA - OREB + TOV
   * 
   * Note: Returns individual team possessions, NOT averaged game possessions
   */
  estimatePossessions(team: TeamStats, opponent: TeamStats): number {
    // Individual team possession estimation
    const teamPoss = team.fieldGoalsAttempted 
      + 0.44 * team.freeThrowsAttempted 
      - team.offensiveRebounds 
      + team.turnovers;
    
    return Math.round(teamPoss);
  }
  
  /**
   * Estimate average game possessions (for pace calculation)
   * This averages both teams to account for measurement noise
   */
  estimateGamePossessions(team: TeamStats, opponent: TeamStats): number {
    const teamPoss = team.fieldGoalsAttempted 
      + 0.44 * team.freeThrowsAttempted 
      - team.offensiveRebounds 
      + team.turnovers;
    
    const oppPoss = opponent.fieldGoalsAttempted 
      + 0.44 * opponent.freeThrowsAttempted 
      - opponent.offensiveRebounds 
      + opponent.turnovers;

    return Math.round((teamPoss + oppPoss) / 2);
  }

  /**
   * Round to specified decimal places
   */
  private round(value: number, decimals: number): number {
    const factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
  }

  // ============================================
  // Specialized Calculations for Triggers
  // ============================================

  /**
   * Calculate turnover differential
   * Used by NBA-04
   */
  calculateTurnoverDifferential(teamTov: number, opponentTov: number): number {
    return opponentTov - teamTov;
  }

  /**
   * Calculate offensive rebound rate (OREB%)
   * OREB% = Team OREB / (Team OREB + Opponent DREB)
   * Used by NBA-06
   */
  calculateOrebPct(teamOreb: number, opponentDreb: number): number {
    const total = teamOreb + opponentDreb;
    if (total === 0) return 0;
    return this.round(teamOreb / total, 3);
  }

  /**
   * Calculate possession differential
   * Used by NBA-14
   */
  calculatePossessionDifferential(teamPoss: number, opponentPoss: number): number {
    return teamPoss - opponentPoss;
  }

  /**
   * Calculate Q3 run detection
   * Used by NBA-29
   */
  detectQ3Run(
    pointsScored: number,
    fgPct: number,
    threePtPct: number,
    minutes: number = 6
  ): { hasRun: boolean; shootingSpike: boolean } {
    // A "run" is typically 8+ points in first 6 minutes
    const hasRun = pointsScored >= 8;
    
    // Shooting spike is FG% > 55% or 3PT% > 45%
    const shootingSpike = fgPct > 0.55 || threePtPct > 0.45;

    return { hasRun, shootingSpike };
  }

  /**
   * Calculate PPP gap
   * Used by NBA-31
   */
  calculatePppGap(teamPpp: number, opponentPpp: number): number {
    return this.round(teamPpp - opponentPpp, 3);
  }
}

export default MetricsCalculator;
