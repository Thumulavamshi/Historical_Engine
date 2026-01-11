/**
 * Debug Script - Check why triggers are showing 0 fires
 * 
 * Usage: npx ts-node src/scripts/debug-triggers.ts
 */

import * as path from 'path';
import * as dotenv from 'dotenv';
import { FileStorage } from '../utils/storage';
import { GameStateReconstructor } from '../services/game-state-reconstructor';
import { MetricsCalculator } from '../services/metrics-calculator';
import { SeasonGames } from '../types/engine.types';
import { SummaryResponse, BoxscoreResponse, PbpResponse } from '../types/api.types';

dotenv.config();

async function main() {
  const dataStorage = new FileStorage(path.join(process.cwd(), 'data'));
  const reconstructor = new GameStateReconstructor();
  const calculator = new MetricsCalculator();

  // Load 2025 season games
  const seasonGames = dataStorage.loadJson<SeasonGames | null>(null, 'seasons/2025/games.json');
  
  if (!seasonGames) {
    console.error('No games found for 2025 season');
    return;
  }

  console.log(`\nFound ${seasonGames.games.length} games in schedule`);
  console.log(`\n${'='.repeat(80)}`);
  console.log('DEBUGGING TRIGGER CONDITIONS');
  console.log('='.repeat(80));

  // Sample a few games to check stats
  const samplesToCheck = 5;
  let checkedCount = 0;

  for (const game of seasonGames.games) {
    if (checkedCount >= samplesToCheck) break;

    const gameDir = `games/${game.gameId}`;
    
    // Check if game data exists
    if (!dataStorage.exists(gameDir, 'summary.json') || 
        !dataStorage.exists(gameDir, 'boxscore.json') ||
        !dataStorage.exists(gameDir, 'pbp.json')) {
      continue;
    }

    const summary = dataStorage.loadJson<SummaryResponse | null>(null, gameDir, 'summary.json');
    const boxscore = dataStorage.loadJson<BoxscoreResponse | null>(null, gameDir, 'boxscore.json');
    const pbp = dataStorage.loadJson<PbpResponse | null>(null, gameDir, 'pbp.json');

    if (!summary || !boxscore || !pbp) continue;

    try {
      const gameState = reconstructor.reconstructGameState(game.gameId, summary, boxscore, pbp);
      
      console.log(`\n${'─'.repeat(80)}`);
      console.log(`GAME: ${gameState.homeTeamName} vs ${gameState.awayTeamName}`);
      console.log(`Final: ${gameState.finalHomePoints} - ${gameState.finalAwayPoints}`);
      console.log(`Winner: ${gameState.winner}`);
      
      // Halftime Stats
      console.log(`\n📊 HALFTIME STATS:`);
      console.log(`  Score: ${gameState.halftime.homePoints} - ${gameState.halftime.awayPoints}`);
      console.log(`  Home OREB: ${gameState.halftime.homeStats.offensiveRebounds}`);
      console.log(`  Away OREB: ${gameState.halftime.awayStats.offensiveRebounds}`);
      console.log(`  Home DREB: ${gameState.halftime.homeStats.defensiveRebounds}`);
      console.log(`  Away DREB: ${gameState.halftime.awayStats.defensiveRebounds}`);
      console.log(`  Home TOV: ${gameState.halftime.homeStats.turnovers}`);
      console.log(`  Away TOV: ${gameState.halftime.awayStats.turnovers}`);
      console.log(`  Home FGA: ${gameState.halftime.homeStats.fieldGoalsAttempted}`);
      console.log(`  Away FGA: ${gameState.halftime.awayStats.fieldGoalsAttempted}`);
      console.log(`  Home Possessions: ${gameState.halftime.homeStats.possessions}`);
      console.log(`  Away Possessions: ${gameState.halftime.awayStats.possessions}`);

      // Calculate metrics for NBA-06
      const homeOrebPct = calculator.calculateOrebPct(
        gameState.halftime.homeStats.offensiveRebounds, 
        gameState.halftime.awayStats.defensiveRebounds
      );
      const awayOrebPct = calculator.calculateOrebPct(
        gameState.halftime.awayStats.offensiveRebounds, 
        gameState.halftime.homeStats.defensiveRebounds
      );
      console.log(`\n📈 NBA-06 (OREB Control) - Threshold: 35%`);
      console.log(`  Home OREB%: ${(homeOrebPct * 100).toFixed(1)}%`);
      console.log(`  Away OREB%: ${(awayOrebPct * 100).toFixed(1)}%`);
      console.log(`  Home trailing: ${gameState.halftime.homePoints < gameState.halftime.awayPoints}`);
      console.log(`  Away trailing: ${gameState.halftime.awayPoints < gameState.halftime.homePoints}`);

      // End of Q3 Stats
      console.log(`\n📊 END OF Q3 STATS:`);
      console.log(`  Score: ${gameState.endOfQ3.homePoints} - ${gameState.endOfQ3.awayPoints}`);
      console.log(`  Home FGA: ${gameState.endOfQ3.homeStats.fieldGoalsAttempted}, FTA: ${gameState.endOfQ3.homeStats.freeThrowsAttempted}, OREB: ${gameState.endOfQ3.homeStats.offensiveRebounds}, TOV: ${gameState.endOfQ3.homeStats.turnovers}`);
      console.log(`  Away FGA: ${gameState.endOfQ3.awayStats.fieldGoalsAttempted}, FTA: ${gameState.endOfQ3.awayStats.freeThrowsAttempted}, OREB: ${gameState.endOfQ3.awayStats.offensiveRebounds}, TOV: ${gameState.endOfQ3.awayStats.turnovers}`);
      console.log(`  Home Possessions: ${gameState.endOfQ3.homeStats.possessions}`);
      console.log(`  Away Possessions: ${gameState.endOfQ3.awayStats.possessions}`);
      console.log(`  Home DREB: ${gameState.endOfQ3.homeStats.defensiveRebounds}`);
      console.log(`  Away DREB: ${gameState.endOfQ3.awayStats.defensiveRebounds}`);

      // Calculate for NBA-14
      const homePoss = gameState.endOfQ3.homeStats.possessions ?? 0;
      const awayPoss = gameState.endOfQ3.awayStats.possessions ?? 0;
      console.log(`\n📈 NBA-14 (Possession Advantage) - Threshold: 3`);
      console.log(`  Possession diff (home-away): ${homePoss - awayPoss}`);

      // Calculate for NBA-36
      const homeDrebPct = calculator.calculateDrebPct(
        gameState.endOfQ3.homeStats.defensiveRebounds,
        gameState.endOfQ3.awayStats.offensiveRebounds
      );
      const awayDrebPct = calculator.calculateDrebPct(
        gameState.endOfQ3.awayStats.defensiveRebounds,
        gameState.endOfQ3.homeStats.offensiveRebounds
      );
      console.log(`\n📈 NBA-36 (DREB Control) - Threshold: 78%`);
      console.log(`  Home DREB%: ${(homeDrebPct * 100).toFixed(1)}%`);
      console.log(`  Away DREB%: ${(awayDrebPct * 100).toFixed(1)}%`);
      console.log(`  Score diff: ${Math.abs(gameState.endOfQ3.homePoints - gameState.endOfQ3.awayPoints)}`);

      // Mid Q3 Stats
      if (gameState.midQ3) {
        console.log(`\n📊 MID-Q3 STATS (6:00):`);
        console.log(`  Score: ${gameState.midQ3.homePoints} - ${gameState.midQ3.awayPoints}`);
        console.log(`  Home Possessions: ${gameState.midQ3.homeStats.possessions}`);
        console.log(`  Away Possessions: ${gameState.midQ3.awayStats.possessions}`);
      } else {
        console.log(`\n⚠️  MID-Q3 STATE NOT AVAILABLE`);
      }

      checkedCount++;
    } catch (error) {
      console.error(`Error processing game ${game.gameId}:`, error);
    }
  }

  // Summary stats across all games
  console.log(`\n${'='.repeat(80)}`);
  console.log('AGGREGATE STATS ACROSS ALL GAMES');
  console.log('='.repeat(80));

  let totalGames = 0;
  let gamesWithHighOreb = 0;
  let gamesWithPossAdvantage = 0;
  let gamesWithHighDreb = 0;
  let gamesWithMidQ3 = 0;
  let maxOrebPct = 0;
  let maxDrebPct = 0;

  for (const game of seasonGames.games) {
    const gameDir = `games/${game.gameId}`;
    
    if (!dataStorage.exists(gameDir, 'summary.json')) continue;

    const summary = dataStorage.loadJson<SummaryResponse | null>(null, gameDir, 'summary.json');
    const boxscore = dataStorage.loadJson<BoxscoreResponse | null>(null, gameDir, 'boxscore.json');
    const pbp = dataStorage.loadJson<PbpResponse | null>(null, gameDir, 'pbp.json');

    if (!summary || !boxscore || !pbp) continue;

    try {
      const gameState = reconstructor.reconstructGameState(game.gameId, summary, boxscore, pbp);
      totalGames++;

      // Check OREB%
      const homeOrebPct = calculator.calculateOrebPct(
        gameState.halftime.homeStats.offensiveRebounds, 
        gameState.halftime.awayStats.defensiveRebounds
      );
      const awayOrebPct = calculator.calculateOrebPct(
        gameState.halftime.awayStats.offensiveRebounds, 
        gameState.halftime.homeStats.defensiveRebounds
      );
      maxOrebPct = Math.max(maxOrebPct, homeOrebPct, awayOrebPct);
      
      const homeTrailing = gameState.halftime.homePoints < gameState.halftime.awayPoints;
      const awayTrailing = gameState.halftime.awayPoints < gameState.halftime.homePoints;
      
      if ((homeTrailing && homeOrebPct >= 0.35) || (awayTrailing && awayOrebPct >= 0.35)) {
        gamesWithHighOreb++;
      }

      // Check possession advantage
      const homePoss = gameState.endOfQ3.homeStats.possessions ?? 0;
      const awayPoss = gameState.endOfQ3.awayStats.possessions ?? 0;
      const homeTrailingQ3 = gameState.endOfQ3.homePoints < gameState.endOfQ3.awayPoints;
      const awayTrailingQ3 = gameState.endOfQ3.awayPoints < gameState.endOfQ3.homePoints;
      
      if ((homeTrailingQ3 && homePoss - awayPoss >= 3) || (awayTrailingQ3 && awayPoss - homePoss >= 3)) {
        gamesWithPossAdvantage++;
      }

      // Check DREB%
      const homeDrebPct = calculator.calculateDrebPct(
        gameState.endOfQ3.homeStats.defensiveRebounds,
        gameState.endOfQ3.awayStats.offensiveRebounds
      );
      const awayDrebPct = calculator.calculateDrebPct(
        gameState.endOfQ3.awayStats.defensiveRebounds,
        gameState.endOfQ3.homeStats.offensiveRebounds
      );
      maxDrebPct = Math.max(maxDrebPct, homeDrebPct, awayDrebPct);
      
      const scoreDiff = Math.abs(gameState.endOfQ3.homePoints - gameState.endOfQ3.awayPoints);
      if (scoreDiff <= 6 && (homeDrebPct >= 0.78 || awayDrebPct >= 0.78)) {
        gamesWithHighDreb++;
      }

      if (gameState.midQ3) {
        gamesWithMidQ3++;
      }

    } catch (error) {
      // Skip errors
    }
  }

  console.log(`\nTotal games processed: ${totalGames}`);
  console.log(`\nNBA-06 (OREB% >= 35% while trailing):`);
  console.log(`  Games meeting criteria: ${gamesWithHighOreb}`);
  console.log(`  Max OREB% seen: ${(maxOrebPct * 100).toFixed(1)}%`);
  
  console.log(`\nNBA-14 (Possession advantage >= 3 while trailing):`);
  console.log(`  Games meeting criteria: ${gamesWithPossAdvantage}`);
  
  console.log(`\nNBA-36 (DREB% >= 78% within 6 pts):`);
  console.log(`  Games meeting criteria: ${gamesWithHighDreb}`);
  console.log(`  Max DREB% seen: ${(maxDrebPct * 100).toFixed(1)}%`);
  
  console.log(`\nNBA-29 (requires midQ3 state):`);
  console.log(`  Games with midQ3 state: ${gamesWithMidQ3} / ${totalGames}`);
}

main().catch(console.error);
