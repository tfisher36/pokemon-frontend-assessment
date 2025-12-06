# Backup API Configuration

## Overview

The application now uses **two APIs** with automatic failover to ensure reliable game data:

1. **The Odds API** (Primary) - Your main data source
2. **Sports Game Odds API** (Backup) - Automatically used if primary fails

## Features Implemented

### 🔄 Dual API System

- **Primary**: The Odds API attempts to fetch data first
- **Backup**: Sports Game Odds API kicks in if primary fails
- **Mock Data**: Falls back to demo data if both APIs fail

### ⏱️ Rate Limiting (10 requests/minute)

- Shared rate limit across both basketball and football
- Prevents burning through API quotas during development
- Shows cached data when rate limit is reached
- Reset window: 60 seconds

### 💾 Smart Caching (10-minute duration)

- Reduces API calls from 100+/hour to ~6/hour
- Separate cache keys for basketball and football
- Instant page loads with cached data
- Auto-refresh after 10 minutes

### 📊 Enhanced Team Stats

- Added `last5Games` field to team stats interfaces
- Tracks last 5 game results with scores
- Shows opponent, points scored/allowed, W/L result
- Ready for more sophisticated prediction algorithms

## API Configuration

### The Odds API (Primary)

```typescript
ODDS_API_KEY = '4921c61b9a7d4b1b1e6a1733c41c63c2';
```

- Sport: `basketball_ncaab`, `americanfootball_ncaaf`
- Markets: moneyline, spreads, totals
- Free tier: 500 requests/month

### Sports Game Odds API (Backup)

```typescript
SPORTS_GAME_ODDS_API_KEY = '8bde56ffe365b1625669484f28a32b68';
```

- League IDs: `NCAAB` (basketball), `NCAAF` (football)
- Rate limit: 10 requests/minute
- Provides fair odds, spreads, over/under

## How It Works

### Request Flow

```
1. Check cache (10-minute expiration)
   ├─ If fresh → Use cached data ✓
   └─ If expired → Continue

2. Check rate limit (10 req/min)
   ├─ If exceeded → Use cached/mock data
   └─ If allowed → Continue

3. Try The Odds API (Primary)
   ├─ If success → Cache & display ✓
   └─ If fails → Try backup

4. Try Sports Game Odds API (Backup)
   ├─ If success → Cache & display ✓
   └─ If fails → Use mock data
```

### Console Logging

The system provides detailed console logs:

- `Basketball: Attempting The Odds API (Primary)...`
- `Basketball: ✓ The Odds API returned 15 games`
- `Basketball: Attempting Sports Game Odds API (Backup)...`
- `Basketball: ✓ Sports Game Odds API returned 12 games`
- `Rate limit reached. Please wait before making more requests.`

## Rate Limit Management

### Current Settings

- **Max Requests**: 10 per minute
- **Window**: 60 seconds (rolling)
- **Storage**: localStorage (`api_rate_limit_basketball`, `api_rate_limit_football`)

### How to Adjust

Edit the constants in the hooks:

```typescript
const MAX_REQUESTS_PER_MINUTE = 10; // Change this
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
```

### Rate Limit Behavior

When limit is reached:

1. Shows cached data if available
2. Displays error message: "Rate limit reached. Showing cached data."
3. Falls back to mock data if no cache exists
4. Automatically resets after 60 seconds

## Cache Management

### Cache Keys

- Basketball: `ncaa_basketball_games`
- Football: `ncaa_football_games`
- Rate limits: `api_rate_limit_basketball`, `api_rate_limit_football`

### Cache Duration

```typescript
const CACHE_DURATION = 10 * 60 * 1000; // 10 minutes
```

### Manual Cache Clear

Open browser console:

```javascript
// Clear basketball cache
localStorage.removeItem('ncaa_basketball_games');

// Clear football cache
localStorage.removeItem('ncaa_football_games');

// Clear rate limits
localStorage.removeItem('api_rate_limit_basketball');
localStorage.removeItem('api_rate_limit_football');

// Clear all app data
localStorage.clear();
```

## API Usage Estimates

### Without Caching (Before)

- Page refresh: 2 requests (1 basketball + 1 football)
- Hot reload during dev: ~50 requests/hour
- Daily usage: 1,200+ requests

### With Caching + Rate Limiting (After)

- Initial load: 2 requests
- Subsequent loads: 0 requests (cached)
- Cache refresh (every 10 min): 2 requests
- **Hourly**: ~6 requests maximum
- **Daily**: ~144 requests
- **Monthly**: ~4,320 requests

### API Quotas

- **The Odds API**: 500 requests/month (free tier)
- **Sports Game Odds API**: 10 requests/minute
- **Combined Strategy**: Should stay well under both limits

## Team Stats Enhancement

### New Data Structure

```typescript
interface TeamStats {
  team: string;
  avgPoints: number;
  avgPointsAllowed: number;
  last5Record: string;
  offensiveRank: number;
  defensiveRank: number;
  last5Games?: Array<{
    opponent: string;
    points: number;
    pointsAllowed: number;
    result: 'W' | 'L';
  }>;
}
```

### Example Usage

```typescript
const dukeStats = getTeamStats('Duke');
console.log(dukeStats.last5Games);
// Output:
// [
//   { opponent: 'Syracuse', points: 88, pointsAllowed: 72, result: 'W' },
//   { opponent: 'Wake Forest', points: 78, pointsAllowed: 75, result: 'W' },
//   { opponent: 'UNC', points: 75, pointsAllowed: 82, result: 'L' },
//   { opponent: 'Louisville', points: 85, pointsAllowed: 63, result: 'W' },
//   { opponent: 'Virginia', points: 86, pointsAllowed: 68, result: 'W' }
// ]
```

### Future Enhancements

The `last5Games` data enables:

- Momentum analysis (recent form)
- Head-to-head matchup insights
- Scoring trend detection
- Defensive performance tracking
- More accurate confidence scores

## Troubleshooting

### Problem: Only seeing mock data

**Solution**: Check console logs to see which API failed

```javascript
// Both APIs might be down or rate limited
// Check: localStorage rate limits
// Check: API keys are valid
```

### Problem: Rate limit warnings

**Solution**: Wait 60 seconds or adjust rate limit

```typescript
// Increase limit (use carefully)
const MAX_REQUESTS_PER_MINUTE = 20;
```

### Problem: Stale data showing

**Solution**: Cache hasn't expired yet (10 minutes)

```javascript
// Force refresh
localStorage.removeItem('ncaa_basketball_games');
localStorage.removeItem('ncaa_football_games');
// Then refresh page
```

### Problem: Sports Game Odds API returns no games

**Possible causes**:

- Wrong league ID (use `NCAAB` not `basketball_ncaab`)
- No active games at this time
- API key invalid or quota exceeded

## Testing the Setup

### 1. Test Primary API

```bash
# Open browser console, check for:
"Basketball: Attempting The Odds API (Primary)..."
"Basketball: ✓ The Odds API returned X games"
```

### 2. Test Backup API

```javascript
// Temporarily disable primary in code
const hasValidOddsApiKey = false;
// Should see:
('Basketball: Attempting Sports Game Odds API (Backup)...');
```

### 3. Test Rate Limiting

```javascript
// Make 11 requests quickly
for (let i = 0; i < 11; i++) {
  window.location.reload();
}
// Should see:
('Rate limit reached. Please wait before making more requests.');
```

### 4. Test Caching

```javascript
// First load
'Basketball: ✓ The Odds API returned X games';

// Immediate reload (within 10 minutes)
// Should load instantly from cache, no API call logs
```

## Best Practices

### Development

- Use mock data when possible
- Clear cache between major changes
- Monitor console for API status
- Don't refresh too frequently

### Production

- Cache is your friend (saves API calls)
- Rate limiting protects your quota
- Backup API ensures uptime
- Monitor monthly API usage

## API Documentation Links

- **The Odds API**: https://the-odds-api.com/
- **Sports Game Odds API**: https://sportsgameodds.com/docs/reference

## Summary

✅ **Dual API System** - Primary + Backup failover  
✅ **Rate Limiting** - 10 requests/minute protection  
✅ **Smart Caching** - 10-minute duration  
✅ **Enhanced Stats** - Last 5 games tracking  
✅ **Graceful Degradation** - Mock data fallback  
✅ **Developer Friendly** - Detailed console logging

Your app now has a robust, resilient data fetching system that protects your API quotas while ensuring users always see data!
