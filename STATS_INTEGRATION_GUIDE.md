# Real NCAA Stats Integration - Setup Guide

## Overview

Your prediction system now uses **real NCAA team statistics** from sports-reference.com via a Python Flask backend instead of mock data.

## Architecture

```
React Frontend (TypeScript)
    ↓ HTTP Request
Python Flask Backend (Port 5000)
    ↓ Web Scraping
sportsreference library → sports-reference.com
    ↓ Real Stats
NCAA Basketball & Football Team Data
```

## Quick Start

### 1. Install Backend Dependencies

Open a **new PowerShell terminal** and run:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Start the Backend Server

```powershell
# Still in the backend directory with venv activated
python app.py
```

You should see:

```
* Running on http://127.0.0.1:5000
```

Keep this terminal running!

### 3. Start the Frontend (New Terminal)

Open a **second PowerShell terminal** for the frontend:

```powershell
npm run dev
```

## How It Works

### Before (Mock Data)

```typescript
const getTeamStats = (teamName: string) => {
  return MOCK_TEAM_STATS[teamName] || defaultStats;
};
```

### After (Real Data)

```typescript
const getTeamStats = async (teamName: string) => {
  // Try fetching from backend API
  const response = await fetch(`http://localhost:5000/api/basketball/team-stats/${teamName}`);
  const realStats = await response.json();

  // Falls back to mock data if backend is down
  return realStats;
};
```

## What Changed

### Files Created

- ✅ `backend/app.py` - Flask API server with basketball & football endpoints
- ✅ `backend/requirements.txt` - Python dependencies (flask, sportsreference, flask-cors)
- ✅ `backend/README.md` - Detailed backend documentation
- ✅ `.env` - Added `VITE_STATS_API_URL=http://localhost:5000/api`

### Files Modified

- ✅ `src/hooks/useNCAAGames.ts` - Basketball stats now fetch from backend
- ✅ `src/hooks/useNCAAFootball.ts` - Football stats now fetch from backend

## Real Data Benefits

### Basketball Stats Include:

- ✅ Current season points per game (avgPoints)
- ✅ Points allowed per game (avgPointsAllowed)
- ✅ Win-loss record (last5Record)
- ✅ Offensive & defensive rankings
- ✅ Last 5 games with scores and results

### Football Stats Include:

- ✅ Current season points per game
- ✅ Points allowed per game
- ✅ Win-loss record
- ✅ Offensive & defensive rankings
- ✅ Rushing yards per game
- ✅ Passing yards per game
- ✅ Last 5 games with scores and results

## Fallback Safety

The system has **graceful degradation**:

1. **Backend Running** → Real stats from sports-reference.com ✅
2. **Backend Down** → Falls back to mock data automatically 🔄
3. **Team Not Found** → Returns reasonable default stats 📊

## Testing

### Test Basketball Stats

```bash
curl http://localhost:5000/api/basketball/team-stats/Duke
```

### Test Football Stats

```bash
curl http://localhost:5000/api/football/team-stats/Alabama
```

### Check Backend Health

```bash
curl http://localhost:5000/api/health
```

## Console Logging

Watch your browser console to see real-time fetching:

```
Basketball: Fetching stats for Duke from backend ✓
Basketball: Fetching stats for North Carolina from backend ✓
Football: Fetching stats for Alabama from backend ✓
```

## Performance Notes

### First Request (Slow)

- Scrapes sports-reference.com for team data
- May take 2-5 seconds per team

### Subsequent Requests (Fast)

- Uses in-memory cache
- Returns instantly (<50ms)

### Cache Resets When:

- Backend server restarts
- Team name changes

## Troubleshooting

### Issue: "Failed to fetch stats from backend"

**Solution:** Make sure backend is running:

```powershell
cd backend
.\venv\Scripts\Activate.ps1
python app.py
```

### Issue: "ModuleNotFoundError: No module named 'sportsreference'"

**Solution:** Install dependencies:

```powershell
pip install -r requirements.txt
```

### Issue: Backend starts but crashes on team lookup

**Solution:** The sportsreference library is scraping live data. If sports-reference.com is down or blocking requests, it will fall back to default stats.

### Issue: CORS errors in browser

**Solution:** Ensure flask-cors is installed and backend is running on port 5000.

## Deployment

### Development (Current Setup)

- Frontend: `npm run dev` (port 5173)
- Backend: `python app.py` (port 5000)

### Production Deployment Options

#### Option 1: Separate Services

- Deploy frontend to Vercel/Netlify
- Deploy backend to Heroku/Railway/Render
- Update `.env` with production backend URL

#### Option 2: Same Server

- Build frontend: `npm run build`
- Serve static files from Flask
- Deploy as single Python app

## API Rate Limiting

**Important:** The `sportsreference` library scrapes sports-reference.com. Be respectful:

- ✅ Use caching aggressively (already implemented)
- ✅ Don't make rapid repeated requests
- ✅ Consider adding Redis for persistent cache in production

## Next Steps

1. **Test it out:** Start both servers and load the app
2. **Monitor console:** Watch real stats being fetched
3. **Compare predictions:** See if real stats improve accuracy
4. **Deploy (optional):** Use Heroku/Railway for backend hosting

## Stats Source

All statistics are sourced from **sports-reference.com** via the `sportsreference` Python library, which provides:

- Current season data
- Historical game results
- Team rankings and metrics
- Updated as games are completed

---

**Your predictions now use real NCAA data! 🏀🏈**
