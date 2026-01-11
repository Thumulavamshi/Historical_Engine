/**
 * Trigger Evaluators
 * 
 * Implements the 8 initial triggers:
 * - NBA-04: Turnover advantage at halftime
 * - NBA-06: Offensive rebounding control at halftime
 * - NBA-14: Possession advantage while trailing
 * - NBA-22: Quiet possession dominance
 * - NBA-27: Half-court control
 * - NBA-29: Q3 run without shooting spike
 * - NBA-31: PPP gap mid-Q3
 * - NBA-36: Defensive rebounding control entering Q4
 */

import { GameState, GameMetrics, TriggerCode, TriggerResult, TeamStats } from '../types/engine.types';
import { MetricsCalculator } from './metrics-calculator';
import { Logger, createLogger } from '../utils/logger';

export interface TriggerEvaluator {
  code: TriggerCode;
  name: string;
  description: string;
  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult;
}

// ============================================
// NBA-04: Turnover Advantage at Halftime
// ============================================
/**
 * NBA-04: Turnover advantage at halftime
 * 
 * IF: Team has 3+ fewer turnovers at halftime while trailing by ≤5 points
 * PREDICT: Team with turnover advantage wins
 */
export const NBA04: TriggerEvaluator = {
  code: 'NBA-04',
  name: 'Turnover Advantage at Halftime',
  description: 'Team has 3+ fewer turnovers at halftime while trailing by ≤5 points',

  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult {
    const { halftime } = state;
    const homeStats = halftime.homeStats;
    const awayStats = halftime.awayStats;

    // Calculate turnover differential
    const homeTovDiff = awayStats.turnovers - homeStats.turnovers;
    const awayTovDiff = homeStats.turnovers - awayStats.turnovers;

    // Check home team conditions
    const homeTrailing = halftime.homePoints < halftime.awayPoints;
    const homeTrailingBy = halftime.awayPoints - halftime.homePoints;
    const homeHasTovAdvantage = homeTovDiff >= 3;
    const homeConditionMet = homeTrailing && homeTrailingBy <= 5 && homeHasTovAdvantage;

    // Check away team conditions
    const awayTrailing = halftime.awayPoints < halftime.homePoints;
    const awayTrailingBy = halftime.homePoints - halftime.awayPoints;
    const awayHasTovAdvantage = awayTovDiff >= 3;
    const awayConditionMet = awayTrailing && awayTrailingBy <= 5 && awayHasTovAdvantage;

    let fired = false;
    let predictedWinner: 'home' | 'away' | undefined;

    if (homeConditionMet) {
      fired = true;
      predictedWinner = 'home';
    } else if (awayConditionMet) {
      fired = true;
      predictedWinner = 'away';
    }

    return {
      triggerCode: 'NBA-04',
      fired,
      predictedWinner,
      actualWinner: state.winner,
      correct: fired ? predictedWinner === state.winner : undefined,
      gameId: state.gameId,
      details: {
        halftimeScore: `${halftime.homePoints}-${halftime.awayPoints}`,
        homeTurnovers: homeStats.turnovers,
        awayTurnovers: awayStats.turnovers,
        tovDifferential: homeTovDiff,
      },
    };
  },
};

// ============================================
// NBA-06: Offensive Rebounding Control at Halftime
// ============================================
/**
 * NBA-06: Offensive rebounding control at halftime
 * 
 * IF: Team has OREB% ≥ 35% at halftime while trailing
 * PREDICT: Team with OREB control wins
 */
export const NBA06: TriggerEvaluator = {
  code: 'NBA-06',
  name: 'Offensive Rebounding Control at Halftime',
  description: 'Team has OREB% ≥ 35% at halftime while trailing',

  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult {
    const { halftime } = state;
    const homeStats = halftime.homeStats;
    const awayStats = halftime.awayStats;

    // Calculate OREB%
    const homeOrebPct = calculator.calculateOrebPct(homeStats.offensiveRebounds, awayStats.defensiveRebounds);
    const awayOrebPct = calculator.calculateOrebPct(awayStats.offensiveRebounds, homeStats.defensiveRebounds);

    const OREB_THRESHOLD = 0.35;

    // Check home team conditions
    const homeTrailing = halftime.homePoints < halftime.awayPoints;
    const homeHasOrebControl = homeOrebPct >= OREB_THRESHOLD;
    const homeConditionMet = homeTrailing && homeHasOrebControl;

    // Check away team conditions
    const awayTrailing = halftime.awayPoints < halftime.homePoints;
    const awayHasOrebControl = awayOrebPct >= OREB_THRESHOLD;
    const awayConditionMet = awayTrailing && awayHasOrebControl;

    let fired = false;
    let predictedWinner: 'home' | 'away' | undefined;

    if (homeConditionMet) {
      fired = true;
      predictedWinner = 'home';
    } else if (awayConditionMet) {
      fired = true;
      predictedWinner = 'away';
    }

    return {
      triggerCode: 'NBA-06',
      fired,
      predictedWinner,
      actualWinner: state.winner,
      correct: fired ? predictedWinner === state.winner : undefined,
      gameId: state.gameId,
      details: {
        halftimeScore: `${halftime.homePoints}-${halftime.awayPoints}`,
        homeOrebPct: (homeOrebPct * 100).toFixed(1) + '%',
        awayOrebPct: (awayOrebPct * 100).toFixed(1) + '%',
        homeOreb: homeStats.offensiveRebounds,
        awayOreb: awayStats.offensiveRebounds,
      },
    };
  },
};

// ============================================
// NBA-14: Possession Advantage While Trailing
// ============================================
/**
 * NBA-14: Possession advantage while trailing
 * 
 * IF: Team has ≥3 more possessions while trailing at end of Q3
 * PREDICT: Team with possession advantage wins
 */
export const NBA14: TriggerEvaluator = {
  code: 'NBA-14',
  name: 'Possession Advantage While Trailing',
  description: 'Team has ≥3 more possessions while trailing at end of Q3',

  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult {
    const { endOfQ3 } = state;
    const homeStats = endOfQ3.homeStats;
    const awayStats = endOfQ3.awayStats;

    const homePoss = homeStats.possessions ?? calculator.estimatePossessions(homeStats, awayStats);
    const awayPoss = awayStats.possessions ?? calculator.estimatePossessions(awayStats, homeStats);

    const POSS_THRESHOLD = 3;

    // Check home team conditions
    const homeTrailing = endOfQ3.homePoints < endOfQ3.awayPoints;
    const homePossDiff = homePoss - awayPoss;
    const homeHasPossAdvantage = homePossDiff >= POSS_THRESHOLD;
    const homeConditionMet = homeTrailing && homeHasPossAdvantage;

    // Check away team conditions
    const awayTrailing = endOfQ3.awayPoints < endOfQ3.homePoints;
    const awayPossDiff = awayPoss - homePoss;
    const awayHasPossAdvantage = awayPossDiff >= POSS_THRESHOLD;
    const awayConditionMet = awayTrailing && awayHasPossAdvantage;

    let fired = false;
    let predictedWinner: 'home' | 'away' | undefined;

    if (homeConditionMet) {
      fired = true;
      predictedWinner = 'home';
    } else if (awayConditionMet) {
      fired = true;
      predictedWinner = 'away';
    }

    return {
      triggerCode: 'NBA-14',
      fired,
      predictedWinner,
      actualWinner: state.winner,
      correct: fired ? predictedWinner === state.winner : undefined,
      gameId: state.gameId,
      details: {
        endOfQ3Score: `${endOfQ3.homePoints}-${endOfQ3.awayPoints}`,
        homePossessions: homePoss,
        awayPossessions: awayPoss,
        possDifferential: homePossDiff,
      },
    };
  },
};

// ============================================
// NBA-22: Quiet Possession Dominance
// ============================================
/**
 * NBA-22: Quiet possession dominance
 * 
 * IF: Team has net possession margin ≥5 but trailing by ≤3 at halftime
 * PREDICT: Team with possession dominance wins
 */
export const NBA22: TriggerEvaluator = {
  code: 'NBA-22',
  name: 'Quiet Possession Dominance',
  description: 'Team has net possession margin ≥5 but trailing by ≤3 at halftime',

  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult {
    const { halftime } = state;
    const homeStats = halftime.homeStats;
    const awayStats = halftime.awayStats;

    // Net Possession Margin = (OREB_A − OREB_B) + (TOV_B − TOV_A)
    const homeNetPossMargin = calculator.calculateNetPossessionMargin(
      homeStats.offensiveRebounds,
      awayStats.offensiveRebounds,
      homeStats.turnovers,
      awayStats.turnovers
    );
    const awayNetPossMargin = -homeNetPossMargin;

    const MARGIN_THRESHOLD = 5;
    const TRAILING_THRESHOLD = 3;

    // Check home team conditions
    const homeTrailing = halftime.homePoints < halftime.awayPoints;
    const homeTrailingBy = halftime.awayPoints - halftime.homePoints;
    const homeHasPossessionDominance = homeNetPossMargin >= MARGIN_THRESHOLD;
    const homeConditionMet = homeTrailing && homeTrailingBy <= TRAILING_THRESHOLD && homeHasPossessionDominance;

    // Check away team conditions
    const awayTrailing = halftime.awayPoints < halftime.homePoints;
    const awayTrailingBy = halftime.homePoints - halftime.awayPoints;
    const awayHasPossessionDominance = awayNetPossMargin >= MARGIN_THRESHOLD;
    const awayConditionMet = awayTrailing && awayTrailingBy <= TRAILING_THRESHOLD && awayHasPossessionDominance;

    let fired = false;
    let predictedWinner: 'home' | 'away' | undefined;

    if (homeConditionMet) {
      fired = true;
      predictedWinner = 'home';
    } else if (awayConditionMet) {
      fired = true;
      predictedWinner = 'away';
    }

    return {
      triggerCode: 'NBA-22',
      fired,
      predictedWinner,
      actualWinner: state.winner,
      correct: fired ? predictedWinner === state.winner : undefined,
      gameId: state.gameId,
      details: {
        halftimeScore: `${halftime.homePoints}-${halftime.awayPoints}`,
        homeNetPossMargin,
        awayNetPossMargin,
        homeOreb: homeStats.offensiveRebounds,
        awayOreb: awayStats.offensiveRebounds,
        homeTov: homeStats.turnovers,
        awayTov: awayStats.turnovers,
      },
    };
  },
};

// ============================================
// NBA-27: Half-Court Control
// ============================================
/**
 * NBA-27: Half-court control
 * 
 * IF: Team has eFG% ≥ 52% AND TOV% ≤ 12% at halftime while within 5 points
 * PREDICT: Team with half-court control wins
 */
export const NBA27: TriggerEvaluator = {
  code: 'NBA-27',
  name: 'Half-Court Control',
  description: 'Team has eFG% ≥ 52% AND TOV% ≤ 12% at halftime while within 5 points',

  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult {
    const { halftime } = state;
    const homeStats = halftime.homeStats;
    const awayStats = halftime.awayStats;

    // Calculate metrics
    const homeEfgPct = calculator.calculateEfgPct(
      homeStats.fieldGoalsMade,
      homeStats.threePointersMade,
      homeStats.fieldGoalsAttempted
    );
    const awayEfgPct = calculator.calculateEfgPct(
      awayStats.fieldGoalsMade,
      awayStats.threePointersMade,
      awayStats.fieldGoalsAttempted
    );

    const homePoss = homeStats.possessions ?? calculator.estimatePossessions(homeStats, awayStats);
    const awayPoss = awayStats.possessions ?? calculator.estimatePossessions(awayStats, homeStats);

    const homeTovPct = calculator.calculateTovPct(homeStats.turnovers, homePoss);
    const awayTovPct = calculator.calculateTovPct(awayStats.turnovers, awayPoss);

    const EFG_THRESHOLD = 0.52;
    const TOV_THRESHOLD = 0.12;
    const POINT_DIFF_THRESHOLD = 5;

    const scoreDiff = Math.abs(halftime.homePoints - halftime.awayPoints);

    // Check home team conditions
    const homeHasControl = homeEfgPct >= EFG_THRESHOLD && homeTovPct <= TOV_THRESHOLD;
    const awayHasControl = awayEfgPct >= EFG_THRESHOLD && awayTovPct <= TOV_THRESHOLD;

    let fired = false;
    let predictedWinner: 'home' | 'away' | undefined;

    // Only one team should meet the criteria for a clear signal
    if (scoreDiff <= POINT_DIFF_THRESHOLD) {
      if (homeHasControl && !awayHasControl) {
        fired = true;
        predictedWinner = 'home';
      } else if (awayHasControl && !homeHasControl) {
        fired = true;
        predictedWinner = 'away';
      }
    }

    return {
      triggerCode: 'NBA-27',
      fired,
      predictedWinner,
      actualWinner: state.winner,
      correct: fired ? predictedWinner === state.winner : undefined,
      gameId: state.gameId,
      details: {
        halftimeScore: `${halftime.homePoints}-${halftime.awayPoints}`,
        homeEfgPct: (homeEfgPct * 100).toFixed(1) + '%',
        awayEfgPct: (awayEfgPct * 100).toFixed(1) + '%',
        homeTovPct: (homeTovPct * 100).toFixed(1) + '%',
        awayTovPct: (awayTovPct * 100).toFixed(1) + '%',
      },
    };
  },
};

// ============================================
// NBA-29: Q3 Run Without Shooting Spike
// ============================================
/**
 * NBA-29: Q3 run without shooting spike
 * 
 * IF: Team scores ≥8 points in first 6 min of Q3 without FG% spike (≤50%)
 * PREDICT: Team with sustainable Q3 run wins
 */
export const NBA29: TriggerEvaluator = {
  code: 'NBA-29',
  name: 'Q3 Run Without Shooting Spike',
  description: 'Team scores ≥8 points in first 6 min of Q3 without FG% spike (≤50%)',

  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult {
    const { midQ3, halftime, quarterScores } = state;

    // Need mid-Q3 state for this trigger
    if (!midQ3) {
      return {
        triggerCode: 'NBA-29',
        fired: false,
        actualWinner: state.winner,
        gameId: state.gameId,
        details: { error: 'Mid-Q3 state not available' },
      };
    }

    // Calculate Q3 points scored in first 6 minutes
    const homeQ3Points = midQ3.homePoints - halftime.homePoints;
    const awayQ3Points = midQ3.awayPoints - halftime.awayPoints;

    // Calculate Q3 shooting stats (from mid-Q3 stats minus halftime stats)
    const homeQ3Fgm = midQ3.homeStats.fieldGoalsMade - halftime.homeStats.fieldGoalsMade;
    const homeQ3Fga = midQ3.homeStats.fieldGoalsAttempted - halftime.homeStats.fieldGoalsAttempted;
    const awayQ3Fgm = midQ3.awayStats.fieldGoalsMade - halftime.awayStats.fieldGoalsMade;
    const awayQ3Fga = midQ3.awayStats.fieldGoalsAttempted - halftime.awayStats.fieldGoalsAttempted;

    const homeQ3FgPct = homeQ3Fga > 0 ? homeQ3Fgm / homeQ3Fga : 0;
    const awayQ3FgPct = awayQ3Fga > 0 ? awayQ3Fgm / awayQ3Fga : 0;

    const POINTS_THRESHOLD = 8;
    const FG_PCT_MAX = 0.50; // No shooting spike = FG% ≤ 50%

    // Check home team conditions
    const homeHasRun = homeQ3Points >= POINTS_THRESHOLD;
    const homeNoSpike = homeQ3FgPct <= FG_PCT_MAX || homeQ3Fga < 5; // Low attempts = likely sustainable
    const homeConditionMet = homeHasRun && homeNoSpike;

    // Check away team conditions
    const awayHasRun = awayQ3Points >= POINTS_THRESHOLD;
    const awayNoSpike = awayQ3FgPct <= FG_PCT_MAX || awayQ3Fga < 5;
    const awayConditionMet = awayHasRun && awayNoSpike;

    let fired = false;
    let predictedWinner: 'home' | 'away' | undefined;

    // Predict the team with sustainable Q3 run
    if (homeConditionMet && !awayConditionMet) {
      fired = true;
      predictedWinner = 'home';
    } else if (awayConditionMet && !homeConditionMet) {
      fired = true;
      predictedWinner = 'away';
    } else if (homeConditionMet && awayConditionMet) {
      // Both have runs - predict team with more points
      fired = true;
      predictedWinner = homeQ3Points >= awayQ3Points ? 'home' : 'away';
    }

    return {
      triggerCode: 'NBA-29',
      fired,
      predictedWinner,
      actualWinner: state.winner,
      correct: fired ? predictedWinner === state.winner : undefined,
      gameId: state.gameId,
      details: {
        homeQ3Points,
        awayQ3Points,
        homeQ3FgPct: (homeQ3FgPct * 100).toFixed(1) + '%',
        awayQ3FgPct: (awayQ3FgPct * 100).toFixed(1) + '%',
        midQ3Score: `${midQ3.homePoints}-${midQ3.awayPoints}`,
      },
    };
  },
};

// ============================================
// NBA-31: PPP Gap Mid-Q3
// ============================================
/**
 * NBA-31: PPP gap mid-Q3
 * 
 * IF: Team has PPP ≥ 0.15 higher than opponent at mid-Q3 (6:00 mark)
 * PREDICT: Team with PPP advantage wins
 */
export const NBA31: TriggerEvaluator = {
  code: 'NBA-31',
  name: 'PPP Gap Mid-Q3',
  description: 'Team has PPP ≥ 0.15 higher than opponent at mid-Q3',

  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult {
    const { midQ3 } = state;

    // Need mid-Q3 state for this trigger
    if (!midQ3) {
      return {
        triggerCode: 'NBA-31',
        fired: false,
        actualWinner: state.winner,
        gameId: state.gameId,
        details: { error: 'Mid-Q3 state not available' },
      };
    }

    const homeStats = midQ3.homeStats;
    const awayStats = midQ3.awayStats;

    const homePoss = homeStats.possessions ?? calculator.estimatePossessions(homeStats, awayStats);
    const awayPoss = awayStats.possessions ?? calculator.estimatePossessions(awayStats, homeStats);

    const homePpp = calculator.calculatePPP(midQ3.homePoints, homePoss);
    const awayPpp = calculator.calculatePPP(midQ3.awayPoints, awayPoss);

    const pppGap = calculator.calculatePppGap(homePpp, awayPpp);

    const PPP_GAP_THRESHOLD = 0.15;

    let fired = false;
    let predictedWinner: 'home' | 'away' | undefined;

    if (pppGap >= PPP_GAP_THRESHOLD) {
      fired = true;
      predictedWinner = 'home';
    } else if (pppGap <= -PPP_GAP_THRESHOLD) {
      fired = true;
      predictedWinner = 'away';
    }

    return {
      triggerCode: 'NBA-31',
      fired,
      predictedWinner,
      actualWinner: state.winner,
      correct: fired ? predictedWinner === state.winner : undefined,
      gameId: state.gameId,
      details: {
        midQ3Score: `${midQ3.homePoints}-${midQ3.awayPoints}`,
        homePpp: homePpp.toFixed(3),
        awayPpp: awayPpp.toFixed(3),
        pppGap: pppGap.toFixed(3),
      },
    };
  },
};

// ============================================
// NBA-36: Defensive Rebounding Control Entering Q4
// ============================================
/**
 * NBA-36: Defensive rebounding control entering Q4
 * 
 * IF: Team has DREB% ≥ 78% at end of Q3 while within 6 points
 * PREDICT: Team with DREB control wins
 */
export const NBA36: TriggerEvaluator = {
  code: 'NBA-36',
  name: 'Defensive Rebounding Control Entering Q4',
  description: 'Team has DREB% ≥ 78% at end of Q3 while within 6 points',

  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult {
    const { endOfQ3 } = state;
    const homeStats = endOfQ3.homeStats;
    const awayStats = endOfQ3.awayStats;

    // Calculate DREB%
    const homeDrebPct = calculator.calculateDrebPct(homeStats.defensiveRebounds, awayStats.offensiveRebounds);
    const awayDrebPct = calculator.calculateDrebPct(awayStats.defensiveRebounds, homeStats.offensiveRebounds);

    const DREB_THRESHOLD = 0.78;
    const POINT_DIFF_THRESHOLD = 6;

    const scoreDiff = Math.abs(endOfQ3.homePoints - endOfQ3.awayPoints);

    // Check home team conditions
    const homeHasDrebControl = homeDrebPct >= DREB_THRESHOLD;
    const awayHasDrebControl = awayDrebPct >= DREB_THRESHOLD;

    let fired = false;
    let predictedWinner: 'home' | 'away' | undefined;

    if (scoreDiff <= POINT_DIFF_THRESHOLD) {
      if (homeHasDrebControl && !awayHasDrebControl) {
        fired = true;
        predictedWinner = 'home';
      } else if (awayHasDrebControl && !homeHasDrebControl) {
        fired = true;
        predictedWinner = 'away';
      }
    }

    return {
      triggerCode: 'NBA-36',
      fired,
      predictedWinner,
      actualWinner: state.winner,
      correct: fired ? predictedWinner === state.winner : undefined,
      gameId: state.gameId,
      details: {
        endOfQ3Score: `${endOfQ3.homePoints}-${endOfQ3.awayPoints}`,
        homeDrebPct: (homeDrebPct * 100).toFixed(1) + '%',
        awayDrebPct: (awayDrebPct * 100).toFixed(1) + '%',
        homeDreb: homeStats.defensiveRebounds,
        awayDreb: awayStats.defensiveRebounds,
        homeOreb: homeStats.offensiveRebounds,
        awayOreb: awayStats.offensiveRebounds,
      },
    };
  },
};

// ============================================
// Trigger Registry
// ============================================

export const TRIGGERS: TriggerEvaluator[] = [
  NBA04,
  NBA06,
  NBA14,
  NBA22,
  NBA27,
  NBA29,
  NBA31,
  NBA36,
];

export const getTriggerByCode = (code: TriggerCode): TriggerEvaluator | undefined => {
  return TRIGGERS.find(t => t.code === code);
};

export default TRIGGERS;
