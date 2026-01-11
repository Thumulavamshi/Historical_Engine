# NBA Trigger Evaluation Engine

A fully automated offline NBA trigger-evaluation engine built in TypeScript using the Sportradar NBA v8 API.

## Purpose

This system analyzes historical NBA games to evaluate trigger conditions and calculate their hit rates. The key question it answers:

> "When this trigger fired in historical NBA games, how often did it correctly predict the winner?"

## Features

- ✅ Fetches game data from Sportradar NBA v8 API
- ✅ Processes games sequentially with rate limiting
- ✅ Computes base metrics (PPP, eFG%, TS%, TOV%, etc.)
- ✅ Evaluates 8 initial triggers
- ✅ Calculates hit rates per trigger per season
- ✅ Supports cross-season comparison
- ✅ File-based JSON storage (no database required)
- ✅ Fully deterministic and reproducible

## Implemented Triggers

| Trigger | Name | Description |
|---------|------|-------------|
| NBA-04 | Turnover Advantage at Halftime | Team has 3+ fewer turnovers at halftime while trailing by ≤5 points |
| NBA-06 | Offensive Rebounding Control | Team has OREB% ≥ 35% at halftime while trailing |
| NBA-14 | Possession Advantage While Trailing | Team has ≥3 more possessions while trailing at end of Q3 |
| NBA-22 | Quiet Possession Dominance | Team has net possession margin ≥5 but trailing by ≤3 at halftime |
| NBA-27 | Half-Court Control | Team has eFG% ≥ 52% AND TOV% ≤ 12% at halftime while within 5 points |
| NBA-29 | Q3 Run Without Shooting Spike | Team scores ≥8 points in first 6 min of Q3 without FG% spike |
| NBA-31 | PPP Gap Mid-Q3 | Team has PPP ≥ 0.15 higher than opponent at mid-Q3 |
| NBA-36 | DREB Control Entering Q4 | Team has DREB% ≥ 78% at end of Q3 while within 6 points |

## Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd Historical_Engine

# Install dependencies
npm install
```

## Configuration

### 1. Get Sportradar API Key

1. Sign up at [Sportradar Developer Portal](https://developer.sportradar.com/)
2. Navigate to NBA API v8
3. Copy your API key

### 2. Setup Environment Variables

Create a `.env` file in the root directory:

```bash
# Windows PowerShell
New-Item -Path .env -ItemType File

# macOS/Linux
touch .env
```

Add the following configuration to `.env`:

```env
SPORTRADAR_API_KEY=your_api_key_here
API_BASE_URL=https://api.sportradar.com/nba/trial/v8/en
API_RATE_LIMIT_MS=1000
DEFAULT_SEASON=2024
```

**Important:** Replace `your_api_key_here` with your actual Sportradar API key.

## Usage

### Quick Start (With Rate Limit Protection)

To avoid API rate limiting, use the `--limit` flag to process a subset of games:

```bash
# Process 200 games from 2024 season (recommended for trial API keys)
npx ts-node src/index.ts run 2024 --limit 200

# Process 200 games from 2025 season
npx ts-node src/index.ts run 2025 --limit 200
```

**Why use --limit?**
- Trial API keys have rate limits (typically 1 request/second)
- Full season has ~1200+ games, each requiring 3 API calls (summary, boxscore, PBP)
- Processing 200 games helps avoid rate limit errors while getting statistically significant results

### Full Season Processing (Without Limit)

If you have a production API key with higher rate limits:

```bash
# Process all games from 2024 season
npx ts-node src/index.ts run 2024

# Process all games from 2025 season
npx ts-node src/index.ts run 2025
```

### Step-by-Step Workflow

You can also run fetch and evaluate separately:

```bash
# Step 1: Fetch game data only (with limit)
npx ts-node src/index.ts fetch 2024 --limit 200

# Step 2: Evaluate triggers on fetched data
npx ts-node src/index.ts evaluate 2024

# Compare multiple seasons
npx ts-node src/index.ts compare 2024 2025
```

### Available Commands

```bash
# Full pipeline (fetch + evaluate)
npx ts-node src/index.ts run <year> [--limit <number>]

# Fetch game data only
npx ts-node src/index.ts fetch <year> [--limit <number>]

# Evaluate triggers on existing data
npx ts-node src/index.ts evaluate <year>

# Compare multiple seasons
npx ts-node src/index.ts compare <year1> <year2> [year3...]
```

### Clear Cached Data

If you need to start fresh or update your API key:

```bash
# Windows PowerShell
Remove-Item -Recurse -Force "data\seasons"
Remove-Item -Recurse -Force "data\games"
Remove-Item -Recurse -Force "results"

# macOS/Linux
rm -rf data/seasons data/games results
```

## Output

After running the evaluation, results are saved in the `results/` directory:

### Console Output

You'll see a summary table like this:

```
========================================
TRIGGER EVALUATION SUMMARY - 2024-25
========================================
Total Games: 200
Processed: 200
----------------------------------------
Trigger      | Fires | Hits | Hit Rate | Coverage
-------------|-------|------|----------|----------
NBA-04       |    15 |    6 |    40.0% |     7.5%
NBA-06       |    57 |   18 |    31.6% |    28.5%
NBA-14       |    25 |    2 |     8.0% |    12.5%
NBA-22       |     5 |    2 |    40.0% |     2.5%
NBA-27       |    24 |   14 |    58.3% |    12.0%
NBA-29       |   169 |   85 |    50.3% |    84.5%
NBA-31       |    88 |   78 |    88.6% |    44.0%
NBA-36       |    14 |    7 |    50.0% |     7.0%
========================================
```

**Metrics Explained:**
- **Fires**: Number of times the trigger condition was met
- **Hits**: How many times the predicted team actually won
- **Hit Rate**: Percentage of correct predictions (Hits / Fires)
- **Coverage**: Percentage of games where trigger fired (Fires / Total Games)

### Per-Season Summary

Located at `results/{year}/trigger_summary.json`:

```json
{
  "trigger": "NBA-29",
  "season": "2024-25",
  "fires": 169,
  "hits": 85,
  "hit_rate": 0.503,
  "coverage": 0.845
}
```

### Game-Level Results

Located at `results/{year}/game_results.json`:

```json
{
  "game_id": "abc123",
  "date": "2024-10-22",
  "home_team": "LAL",
  "away_team": "DEN",
  "winner": "home",
  "triggers_fired": ["NBA-29", "NBA-31"],
  "triggers_hit": ["NBA-31"]
}
```

### Cross-Season Comparison

Located at `results/cross_season_comparison.json`:

```json
{
  "trigger": "NBA-31",
  "2024-25": 0.886,
  "2025-26": 0.918,
  "delta": 0.032
}
```

## Project Structure

```
Historical_Engine/
├── src/
│   ├── api/                    # Sportradar API client
│   │   └── client.ts
│   ├── services/               # Core services
│   │   ├── data-fetcher.ts     # Data fetching & caching
│   │   ├── game-state-reconstructor.ts
│   │   ├── metrics-calculator.ts
│   │   └── trigger-evaluators.ts
│   ├── engine/                 # Main engine
│   │   └── trigger-engine.ts
│   ├── types/                  # TypeScript types
│   │   ├── api.types.ts
│   │   └── engine.types.ts
│   ├── utils/                  # Utilities
│   │   ├── storage.ts
│   │   └── logger.ts
│   ├── scripts/                # CLI scripts
│   │   ├── fetch-season.ts
│   │   ├── evaluate-triggers.ts
│   │   ├── compare-seasons.ts
│   │   └── run-pipeline.ts
│   └── index.ts                # Entry point
├── data/                       # Cached API data (gitignored)
│   ├── seasons/{year}/games.json
│   └── games/{game_id}/
│       ├── summary.json
│       ├── boxscore.json
│       └── pbp.json
├── results/                    # Output results (gitignored)
│   ├── {year}/
│   │   ├── trigger_summary.json
│   │   └── game_results.json
│   └── cross_season_comparison.json
├── package.json
├── tsconfig.json
└── README.md
```

## Base Metrics Computed

| Metric | Formula |
|--------|---------|
| PPP | Points / Possessions |
| eFG% | (FGM + 0.5 × 3PM) / FGA |
| TS% | Points / (2 × (FGA + 0.44 × FTA)) |
| TOV% | Turnovers / Possessions |
| AST/TO | Assists / Turnovers |
| DREB% | Team DREB / (Team DREB + Opp OREB) |
| FTr | FTA / FGA |
| Net Poss Margin | (OREB_A − OREB_B) + (TOV_B − TOV_A) |
| Pace | (Possessions / Minutes) × 48 |
| Net Rating | (PPP_A − PPP_B) × 100 |

## Possessions Estimation

Since the Sportradar API doesn't provide possession counts directly, they are estimated using the standard formula:

```
Possessions ≈ FGA + 0.44 × FTA - OREB + TOV
```

This estimation is computed individually for each team at different game checkpoints (halftime, mid-Q3, end-Q3).

## API Information

### Sportradar NBA v8 API

This engine uses the **Sportradar NBA v8 Trial API**. 

**Rate Limits:**
- Trial accounts: ~1 request per second
- Use `--limit` flag to avoid hitting rate limits
- Processing 200 games takes approximately 10-15 minutes

**Getting Your API Key:**
1. Visit [developer.sportradar.com](https://developer.sportradar.com/)
2. Create an account
3. Subscribe to NBA v8 API (free trial available)
4. Copy your API key to the `.env` file

## API Endpoints Used

This engine uses ONLY these approved endpoints:

1. `/games/{game_id}/summary.json`
2. `/games/{game_id}/boxscore.json`
3. `/games/{game_id}/pbp.json`
4. `/games/{year}/PST/schedule.json`
5. `/league/hierarchy.json`
6. `/league/teams.json`
7. `/league/seasons.json`
8. `/teams/{team_id}/profile.json`
9. `/seasons/{year}/REG/teams/{team_id}/statistics.json`
10. `/players/{player_id}/profile.json`
11. `/league/injuries.json`
12. `/seasons/{year}/REG/standings.json`
13. `/league/{year}/{month}/{day}/transfers.json`

## Troubleshooting

### Rate Limit Errors

If you see `429 Too Many Requests` errors:

```bash
# Reduce the number of games processed
npx ts-node src/index.ts run 2024 --limit 100

# Clear cache and try again with fresh API key
Remove-Item -Recurse -Force "data\games"
```

### Missing Data

If some games show "incomplete data":
- This is normal - not all games have full PBP data available
- The engine skips incomplete games automatically
- Final results only include games with complete data

### API Key Issues

If you see authentication errors:
1. Verify your API key in `.env` file
2. Check that there are no extra spaces or quotes
3. Ensure your Sportradar subscription is active
4. Try requesting a new API key from the Sportradar portal

### Performance Tips

- Use `--limit 200` for trial API keys
- Process one season at a time
- Run during off-peak hours to avoid API congestion
- Cached data is reused automatically - no need to re-fetch

## Extending

### Adding New Triggers

1. Create a new evaluator in `src/services/trigger-evaluators.ts`:

```typescript
export const NBA_XX: TriggerEvaluator = {
  code: 'NBA-XX',
  name: 'Your Trigger Name',
  description: 'Description of conditions',
  
  evaluate(state: GameState, metrics: GameMetrics, calculator: MetricsCalculator): TriggerResult {
    // Your evaluation logic here
  },
};
```

2. Add to the `TRIGGERS` array:

```typescript
export const TRIGGERS: TriggerEvaluator[] = [
  // ... existing triggers
  NBA_XX,
];
```

### Adding New Metrics

Add calculation methods to `MetricsCalculator` in `src/services/metrics-calculator.ts`.

## Constraints

- ❌ No live ingestion
- ❌ No streaming
- ❌ No databases
- ❌ No ML models
- ❌ No UI
- ❌ No betting logic

## License

MIT
