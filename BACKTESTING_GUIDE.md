# Prediction Backtesting

## Overview

The backtesting system allows you to validate the accuracy of NCAA basketball predictions by comparing them against actual historical game results.

## How It Works

### 1. Data Collection
- Fetches completed games from ESPN API for specified date ranges
- Retrieves final scores for home and away teams
- Only includes games that have been fully completed

### 2. Prediction Simulation
The system simulates predictions using the same algorithm that would have been applied:
- **Moneyline**: Predicted winner vs actual winner
- **Spread**: Predicted point differential vs actual margin
- **Over/Under**: Predicted total vs actual total points

### 3. Accuracy Metrics

**Overall Accuracy**
- Moneyline accuracy: % of correct winner predictions
- Spread accuracy: % of predictions within 5 points of actual margin
- Over/Under accuracy: % of correct total predictions

**Confidence Calibration**
- Avg confidence when correct: Shows if high confidence picks are reliable
- Avg confidence when incorrect: Helps identify overconfident predictions
- Calibration gap: Difference between predicted confidence and actual accuracy

**Daily Breakdown**
- Game-by-game results with predictions vs actual outcomes
- Individual confidence levels for each prediction
- Visual indicators (green = correct, red = incorrect)

## Usage

### Accessing the Backtesting Page
1. Navigate to `/backtest` or click "View Prediction Accuracy" on the Basketball page
2. Select date range (start and end dates)
3. Click "Run Backtest"
4. Wait for historical data to be fetched (rate limited to 1 request/second)

### Interpreting Results

**Good Performance Indicators:**
- Moneyline accuracy > 60%
- Spread accuracy > 55%
- Confidence when correct > Confidence when incorrect
- Small calibration gap (within ±5%)

**Red Flags:**
- Confidence when incorrect > Confidence when correct (overconfident on wrong picks)
- Large calibration gap (>10%) suggests miscalibrated confidence scores
- Spread accuracy < 45% (worse than random)

### Best Practices

**Date Selection:**
- Use at least 7 days for meaningful sample size
- Avoid testing on same data used for model development
- Focus on recent dates (last 1-2 weeks) for current form analysis

**Rate Limiting:**
- ESPN API has rate limits
- System automatically adds 1-second delays between requests
- Larger date ranges take proportionally longer

**Sample Sizes:**
- 50+ games recommended for statistical significance
- 100+ games for robust confidence calibration analysis
- Single-day tests useful for quick validation

## Limitations

### Current Implementation
- Uses simplified prediction algorithm for historical games
- Does not have access to historical betting odds
- Cannot retroactively fetch team statistics from prediction time
- Treats all predictions equally (doesn't weight by confidence)

### ESPN API Constraints
- Limited historical data availability
- May not include all Division I games
- Scores only available after game completion
- No access to in-game statistics

### Recommended Improvements
1. **Store predictions in database** - Save real-time predictions before games start
2. **Historical odds data** - Use The Odds API's historical endpoint (paid)
3. **Team stats snapshots** - Capture team statistics at prediction time
4. **ROI calculation** - Track potential profit/loss based on actual betting odds
5. **A/B testing** - Compare different prediction algorithms

## Future Enhancements

### Phase 1: Real-Time Tracking
- Save predictions to localStorage/database before games start
- Compare stored predictions against actual results
- Calculate running accuracy metrics

### Phase 2: Advanced Analytics
- Confidence interval analysis
- Brier score calculation (measures calibration quality)
- ROI tracking with real betting odds
- Breakdown by team, conference, game type

### Phase 3: Algorithm Testing
- A/B test different prediction weights
- Compare statistical models (regression, ML, etc.)
- Identify optimal confidence thresholds
- Tune algorithm parameters based on backtest results

## Example Use Cases

### Validating New Algorithm
```
1. Make algorithm change
2. Run backtest on last 2 weeks (Nov 18-Dec 1)
3. Compare metrics to baseline
4. If improvement, deploy to production
```

### Confidence Calibration
```
1. Run backtest on 100+ games
2. Check calibration gap
3. If >10% overconfident, reduce confidence scores by X%
4. Re-run backtest to validate adjustment
```

### Finding Optimal Bet Types
```
1. Run backtest with all three bet types
2. Compare accuracy: moneyline vs spread vs O/U
3. Focus predictions on highest-performing type
4. Set minimum confidence thresholds per type
```

## Technical Details

### Files
- `src/utils/backtesting.ts` - Core backtesting logic
- `src/screens/BacktestingPage.tsx` - UI component
- Route: `/backtest`

### API Endpoints Used
```
ESPN Scoreboard: 
https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=YYYYMMDD
```

### Data Flow
```
User selects dates → Fetch games for each day → 
Simulate predictions → Compare to actual results → 
Calculate metrics → Display in UI
```

## Notes

- This is a **simulation** of what predictions would have been
- For true backtesting, save predictions before games start
- Results are useful for algorithm validation, not gambling advice
- Always consider sample size when interpreting results
