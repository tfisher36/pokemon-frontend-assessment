# NCAA Basketball Predictions Setup

## 🏀 About This Feature

The Basketball Predictions page provides AI-powered betting predictions for today's NCAA basketball games, including:

- **Spread predictions** with confidence ratings
- **Moneyline picks** based on team statistics
- **Over/Under recommendations** using scoring trends
- **Team statistics** including last 5 games, offensive/defensive rankings

## 📊 Data Sources

### Demo Mode (Default)

The app includes mock data with 3 sample games and realistic team statistics. This allows you to see the feature immediately without API setup.

### Live Data (The Odds API)

To fetch real NCAA basketball games and odds:

1. **Get a free API key**:

   - Visit [https://the-odds-api.com](https://the-odds-api.com)
   - Sign up for a free account
   - Get your API key from the dashboard
   - Free tier includes: 500 requests/month

2. **Configure the API key**:

   - Open `src/hooks/useNCAAGames.ts`
   - Replace `'YOUR_API_KEY_HERE'` with your actual API key:

   ```typescript
   const ODDS_API_KEY = '4921c61b9a7d4b1b1e6a1733c41c63c2';
   ```

3. **Restart the dev server**:
   ```bash
   npm run dev
   ```

## 🎯 Prediction Algorithm

The AI predictions are calculated using:

- **Team offensive averages** (points per game)
- **Team defensive stats** (points allowed per game)
- **Recent form** (last 5 games record)
- **Home court advantage** (standard 3-point boost)
- **National rankings** (offensive and defensive efficiency)

### Confidence Levels

- **75%+** (Green): High confidence pick
- **60-74%** (Yellow): Moderate confidence
- **Below 60%** (Red): Lower confidence, closer matchup

## 🔄 Data Refresh

- Mock data is static for demo purposes
- Live API data refreshes on page load
- Consider implementing auto-refresh for real-time updates

## 🚀 Future Enhancements

Potential improvements:

- Add player statistics and injury reports
- Implement historical performance tracking
- Add more advanced metrics (tempo, efficiency ratings)
- Include live scores during games
- Add user predictions tracking
- Integrate multiple sportsbook odds for comparison

## 📝 Notes

- Free tier API limits: Monitor your usage at [the-odds-api.com/account](https://the-odds-api.com/account)
- Games are filtered for NCAA Men's Basketball (`basketball_ncaab`)
- Odds are pulled from US bookmakers
- Statistics in demo mode are representative but not real-time

## 🎨 Styling

The basketball page uses a custom sports-themed design separate from the Pokemon theme, featuring:

- Dark card-based layout
- Color-coded confidence indicators
- Responsive grid for multiple games
- Hover effects and smooth transitions
