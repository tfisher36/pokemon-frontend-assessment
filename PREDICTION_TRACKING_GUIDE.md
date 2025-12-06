# Prediction Tracking System

## Overview
The Prediction Tracking System automatically saves predictions before games start and compares them with actual results after completion. This enables **real backtesting** with your actual predictions rather than simulations.

## Features

### Automatic Prediction Saving
- **Auto-saves** every prediction when generated on the Basketball page
- Saves predictions only for games that haven't started yet
- Stores complete prediction data including:
  - All bet types (moneyline, spread, over/under)
  - Confidence levels
  - Reasoning
  - Team statistics at prediction time
  - Current odds

### Result Verification
- Automatically fetches final scores from ESPN API
- Checks the last 7 days for completed games
- Compares predictions against actual outcomes
- Calculates accuracy for each bet type

### Accuracy Metrics
- **Moneyline Accuracy**: Percentage of correct winner predictions
- **Spread Accuracy**: Percentage of correct spread covers
- **Over/Under Accuracy**: Percentage of correct O/U predictions
- **Best Bet Accuracy**: Success rate of your highest confidence picks
- **High Confidence Tracking**: Special tracking for predictions >75% confidence
- **Confidence Calibration**: Average confidence for correct vs incorrect predictions

## How to Use

### 1. Generate Predictions
Visit the Basketball page (`/basketball`) and view today's games. Predictions are **automatically saved** to localStorage.

### 2. Check Results
After games complete (3+ hours after start time), visit the Prediction Tracking page (`/tracking`) and click:
- **"Check Results"** - Fetches final scores and verifies predictions
- Results are permanently saved for historical analysis

### 3. View Performance
The page displays:
- **Overview Stats**: Total predictions, upcoming games, pending results, verified results
- **Accuracy Metrics**: Visual progress bars for each bet type
- **Verified Results**: Detailed breakdown of each completed prediction
- **Upcoming Predictions**: Games with saved predictions awaiting results

### 4. Maintenance
- **Refresh**: Reload data from localStorage
- **Clear Old Data**: Remove predictions and results older than 7 days

## Data Storage

### LocalStorage Keys
- `ncaa_saved_predictions`: All predictions made before games
- `ncaa_prediction_results`: Verified results after game completion

### Data Retention
- Predictions automatically cleared after 7 days
- Results stored alongside predictions
- No server required - all data stays local

## Technical Details

### Prediction Structure
```typescript
{
  gameId: string;           // Unique game identifier
  timestamp: string;        // When prediction was made
  gameTime: string;         // When game starts
  predictions: {
    spread: { pick, confidence, reasoning }
    moneyline: { pick, confidence, reasoning }
    overUnder: { pick, confidence, reasoning }
    bestBet: { type, pick, confidence, reasoning }
  }
  teamStats: { home, away }
  odds: { ... }
}
```

### Result Verification Process
1. Filter predictions for games that ended 3+ hours ago
2. Query ESPN API for each game's final score
3. Compare prediction with actual outcome:
   - **Moneyline**: Did predicted team win?
   - **Spread**: Did predicted team cover the spread?
   - **Over/Under**: Did total go over/under the line?
4. Save verification results with accuracy flags
5. Update metrics dashboard

### API Integration
- **ESPN Scoreboard API**: Used for fetching final scores
- Rate-limited with 1-second delays between requests
- Searches last 7 days for game results
- No API key required

## Advantages Over Simulation

| Simulation Backtesting | Real Prediction Tracking |
|------------------------|--------------------------|
| ✗ Uses retroactive predictions | ✓ Uses actual predictions made before games |
| ✗ Simplified algorithms | ✓ Your real prediction algorithm |
| ✗ No historical odds data | ✓ Saves odds at prediction time |
| ✗ Cannot verify confidence accuracy | ✓ Tracks confidence calibration |
| ✗ Doesn't account for info available at decision time | ✓ Uses only info available when prediction made |

## Accuracy Interpretation

### What the metrics mean:
- **>55%** on moneyline/spread = Better than typical sportsbook break-even
- **>52.4%** on spread = Beating the vig (assuming -110 odds)
- **High confidence calibration**: Are your 80% confidence picks actually correct 80% of the time?

### Confidence Calibration
- If **avgConfidenceCorrect** > **avgConfidenceIncorrect**: Your confidence correlates with accuracy (good!)
- If reversed: You may be overconfident in losing picks

## Future Enhancements

Possible additions:
1. **Export to CSV** - Download results for external analysis
2. **ROI Tracking** - Calculate profit/loss assuming unit bets
3. **Streak Tracking** - Monitor winning/losing streaks
4. **Time-based Analysis** - Performance by day of week, month, etc.
5. **Team-specific Stats** - Which teams you predict best
6. **Parlay Tracking** - Save and verify parlay combinations

## Troubleshooting

### "No results found"
- Games must finish and wait 3+ hours before results can be fetched
- ESPN API may have delays posting final scores
- Check if game ID matches ESPN's database

### "Awaiting Results" stuck
- Some games may not be in ESPN API (non-televised, etc.)
- Try clicking "Check Results" again after more time passes
- Manual verification may be needed for obscure games

### Predictions not saving
- Check browser localStorage is enabled
- Ensure you're viewing predictions on the Basketball page
- Look for console errors (F12 developer tools)

## Privacy & Data

- **All data stored locally** in your browser
- No data sent to external servers (except ESPN for scores)
- Clear browser data = lose all predictions
- Export feature recommended before clearing browser data
