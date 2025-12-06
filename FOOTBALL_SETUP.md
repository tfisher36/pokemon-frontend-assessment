# NCAA Football Predictions Setup

This document explains the NCAA Football predictions feature that has been added to the application.

## Overview

The football predictions feature works alongside the basketball predictions, accessible via a sport toggle on the Sports page. It uses **The Odds API** to fetch live NCAA football games with odds data and generates AI-powered betting predictions.

## Features

### Sport Toggle

- Switch between Basketball 🏀 and Football 🏈 predictions
- Independent data fetching for each sport
- Same best probability algorithm applied to both

### Football-Specific Analysis

- **Higher Scoring**: Adjusted for football's higher point totals (compared to basketball)
- **Larger Spreads**: Typical spreads range from 1.5 to 14+ points
- **Home Field Advantage**: 3.5 points (higher than basketball's 2.5)
- **Football Statistics**:
  - Rushing yards per game
  - Passing yards per game
  - Offensive/Defensive rankings
  - Points per game averages
  - Last 5 games record

### Prediction Types

1. **Spread Betting**: Which team will cover the point spread
2. **Moneyline**: Which team will win outright
3. **Over/Under**: Will total points exceed the line

### Best Bet Identification

- Analyzes all games and all bet types
- Highlights the single best probability bet across all football games
- Displays confidence percentage (0-100%)
- Color-coded confidence indicators:
  - 🟢 Green: 75%+ (Strong confidence)
  - 🟡 Yellow: 60-74% (Moderate confidence)
  - 🔴 Red: <60% (Lower confidence)

## The Odds API Configuration

### API Key Setup

1. Get a free API key from [The Odds API](https://the-odds-api.com/)
2. Open `src/hooks/useNCAAFootball.ts`
3. Replace the API key on line 4:
   ```typescript
   const ODDS_API_KEY = 'YOUR_API_KEY_HERE';
   ```

### API Endpoint

- **Sport**: `americanfootball_ncaaf` (NCAA Football)
- **Markets**:
  - `h2h` (Head-to-head/Moneyline)
  - `spreads` (Point spreads)
  - `totals` (Over/Under)
- **Region**: `us` (US bookmakers)

### Free Tier Limits

- 500 requests per month
- Updates every 5-10 minutes
- Covers all major NCAA football games

## Mock Data for Demo

The football feature includes comprehensive mock data with realistic college football teams:

### Teams Included

1. **Alabama Crimson Tide**

   - 35.2 PPG | 18.4 allowed
   - #2 Offense, #8 Defense
   - 165.3 rush YPG, 285.7 pass YPG

2. **Georgia Bulldogs**

   - 38.6 PPG | 15.2 allowed
   - #1 Offense, #3 Defense
   - 195.8 rush YPG, 268.4 pass YPG

3. **Ohio State Buckeyes**

   - 41.3 PPG | 21.7 allowed
   - #3 Offense, #15 Defense
   - 178.2 rush YPG, 312.5 pass YPG

4. **Michigan Wolverines**

   - 33.8 PPG | 17.9 allowed
   - #6 Offense, #5 Defense
   - 210.4 rush YPG, 245.6 pass YPG

5. **Texas Longhorns**

   - 36.4 PPG | 20.1 allowed
   - #5 Offense, #12 Defense
   - 172.6 rush YPG, 298.3 pass YPG

6. **Oregon Ducks**
   - 39.7 PPG | 22.5 allowed
   - #4 Offense, #18 Defense
   - 158.9 rush YPG, 325.4 pass YPG

### Mock Games

- Alabama vs Georgia (competitive matchup)
- Ohio State vs Michigan (The Game rivalry)
- Texas vs Oregon (high-scoring game)

## Prediction Algorithm

### Spread Calculation

```typescript
predictedDiff = (homeAvgPoints + homeAdvantage) - awayAvgPoints
spreadConfidence = min(|predictedDiff - spread| * 8, 85%)
```

### Moneyline Calculation

```typescript
moneylinePick = team with higher predicted score
moneylineConfidence = min(|predictedDiff| * 7, 90%)
```

### Over/Under Calculation

```typescript
predictedTotal = homeAvgPoints + awayAvgPoints
ouConfidence = min(|predictedTotal - line| * 4, 80%)
```

### Factors Considered

- **Offensive Efficiency**: Points per game, yards per game
- **Defensive Strength**: Points allowed, defensive ranking
- **Recent Form**: Last 5 games record
- **Home Field Advantage**: 3.5 points for home team
- **Ranking**: National offensive/defensive rankings

## Usage

1. Navigate to the Sports page (trophy icon in sidebar)
2. Click the "🏈 Football" toggle button
3. View today's NCAA football games with predictions
4. Check the "BEST BET TODAY" banner for the highest confidence pick
5. Review individual game predictions with reasoning

## Implementation Details

### Hook: `useNCAAFootball.ts`

- Fetches live data from The Odds API
- Falls back to mock data if API unavailable
- Returns: `{ games, predictions, loading, error, topPick }`
- Auto-identifies best bet across all games

### Component: `BasketballPage.tsx` (renamed to handle both sports)

- Sport toggle state management
- Renders both basketball and football
- Shared styling and layout
- Dynamic title and emoji based on selected sport

### Styling

- Same sports-themed dark design
- Green gradient for best bet banner
- Blue active state for sport toggle
- Hover effects and animations

## Testing

### With Live API

- Requires valid API key
- Shows real NCAA football games
- Updates with current odds

### Without API (Demo Mode)

- Automatically uses mock data
- Shows 3 sample games with realistic odds
- Displays warning notice about demo mode

## Future Enhancements

Potential improvements for the football feature:

- Add NFL games support
- Weather data integration (impacts outdoor games)
- Injury reports and player status
- Historical head-to-head records
- Conference strength ratings
- Home/away performance splits
- Time of possession statistics
- Turnover differential analysis

## Troubleshooting

### "Using mock data" warning

- API key not configured or invalid
- API request limit exceeded (500/month)
- Network connectivity issues
- Solution: Check API key in `useNCAAFootball.ts`

### No games displayed

- No games scheduled for current day
- API returning empty dataset
- Check The Odds API dashboard for coverage

### Confidence scores seem off

- Algorithm uses mock statistics in demo mode
- For accurate predictions, use live API with real team data
- Consider adjusting confidence multipliers in algorithm

## Resources

- [The Odds API Documentation](https://the-odds-api.com/liveapi/guides/v4/)
- [NCAA Football Rankings](https://www.ncaa.com/rankings/football/fbs/associated-press)
- [Sports Betting Basics](https://www.ncaa.org/)
