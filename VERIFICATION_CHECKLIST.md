# ✅ Integration Verification Checklist

Run through this checklist to verify your real stats integration is working correctly.

## Prerequisites Check

### 1. Python Installed ✓

```powershell
python --version
# Should show: Python 3.8 or higher
```

Your system: **Python 3.14.0** ✅

### 2. Node/NPM Installed

```powershell
node --version
npm --version
```

### 3. Project Dependencies

```powershell
npm install
```

---

## Backend Verification

### Step 1: Navigate to Backend

```powershell
cd backend
```

### Step 2: Create Virtual Environment (First Time Only)

```powershell
python -m venv venv
```

### Step 3: Activate Virtual Environment

```powershell
.\venv\Scripts\Activate.ps1
```

You should see `(venv)` in your prompt.

### Step 4: Install Dependencies

```powershell
pip install -r requirements.txt
```

Expected output:

```
Successfully installed flask-3.0.0 flask-cors-4.0.0 sportsreference-0.6.0 ...
```

### Step 5: Start Backend Server

```powershell
python app.py
```

Expected output:

```
 * Serving Flask app 'app'
 * Debug mode: on
WARNING: This is a development server. Do not use it in a production deployment.
 * Running on http://127.0.0.1:5000
Press CTRL+C to quit
```

✅ **Backend Running:** http://localhost:5000

---

## API Endpoint Testing

Open a **new PowerShell terminal** (keep backend running) and test:

### Test 1: Health Check

```powershell
curl http://localhost:5000/api/health
```

Expected:

```json
{ "service": "NCAA Stats API", "status": "healthy" }
```

### Test 2: Basketball Stats

```powershell
curl http://localhost:5000/api/basketball/team-stats/Duke
```

Expected (example):

```json
{
  "avgPoints": 82.4,
  "avgPointsAllowed": 68.2,
  "defensiveRank": 12,
  "found": true,
  "fullName": "Duke Blue Devils",
  "last5Record": "8-2",
  "offensiveRank": 5,
  "team": "Duke",
  "wins": 8,
  "losses": 2
}
```

### Test 3: Football Stats

```powershell
curl http://localhost:5000/api/football/team-stats/Alabama
```

Expected (example):

```json
{
  "avgPoints": 35.2,
  "avgPointsAllowed": 18.4,
  "defensiveRank": 8,
  "found": true,
  "fullName": "Alabama Crimson Tide",
  "last5Record": "10-1",
  "offensiveRank": 2,
  "passingYardsPerGame": 285.7,
  "rushingYardsPerGame": 165.3,
  "team": "Alabama",
  "wins": 10,
  "losses": 1
}
```

---

## Frontend Integration Testing

### Step 1: Start Frontend (New Terminal)

```powershell
npm run dev
```

Expected:

```
VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:5173/
```

### Step 2: Open Browser

Navigate to: http://localhost:5173

### Step 3: Open DevTools Console

Press `F12` or right-click → Inspect → Console

### Step 4: Navigate to Basketball Page

Click "Basketball" in the navigation

### Step 5: Watch Console Output

You should see:

```
Basketball: Attempting The Odds API (Primary - Fresh Key)...
Basketball: ✓ Primary key returned 15 games
Basketball: Fetching stats for Duke from backend ✓
Basketball: Fetching stats for North Carolina from backend ✓
Basketball: Fetching stats for Kentucky from backend ✓
```

✅ **Real stats are being fetched!**

### Step 6: Navigate to Football Page

Click "Football" in the navigation

### Step 7: Watch Console Output

You should see:

```
Football: Attempting The Odds API (Primary - Fresh Key)...
Football: ✓ Primary key returned 12 games
Football: Fetching stats for Alabama from backend ✓
Football: Fetching stats for Georgia from backend ✓
```

✅ **Real football stats are being fetched!**

---

## Graceful Fallback Testing

### Test: Backend Down Scenario

1. **Stop the backend** (Ctrl+C in backend terminal)
2. **Refresh the frontend** (F5)
3. **Watch console:**
   ```
   Basketball: Could not fetch stats for Duke from backend: Error
   Basketball: Using fallback mock data
   ```
4. **App still works!** ✅

This proves graceful degradation is working.

---

## Network Tab Verification

### In Browser DevTools:

1. Open **Network** tab
2. Refresh page
3. Navigate to Basketball
4. Look for requests to:
   - `http://localhost:5000/api/basketball/team-stats/Duke`
   - `http://localhost:5000/api/basketball/team-stats/North%20Carolina`

✅ **You should see Status: 200 OK**

---

## Common Issues & Solutions

### Issue: Backend won't start - "No module named flask"

**Solution:**

```powershell
cd backend
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### Issue: "venv\Scripts\Activate.ps1 cannot be loaded"

**Solution:** PowerShell execution policy issue

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### Issue: Frontend shows "Rate limit reached"

**Solution:** You've made too many requests. Wait 1 minute or clear localStorage:

```javascript
// In browser console
localStorage.clear();
location.reload();
```

### Issue: Stats return "found": false for all teams

**Explanation:**

- First request to a team scrapes sports-reference.com (slow)
- sports-reference.com might be temporarily blocking requests
- Backend returns sensible defaults automatically
- This is expected behavior and won't crash the app

### Issue: CORS error in browser console

**Solution:**

1. Ensure backend is running on port 5000
2. Check `.env` file has: `VITE_STATS_API_URL=http://localhost:5000/api`
3. Restart frontend after changing `.env`

---

## Performance Expectations

### First Load (Per Team)

- **Time:** 2-5 seconds
- **Why:** Scraping sports-reference.com
- **User Impact:** Initial loading spinner

### Subsequent Loads

- **Time:** <50ms
- **Why:** In-memory cache
- **User Impact:** Instant

### Cache Lifetime

- **Duration:** Until backend restarts
- **Reset:** Stop/start backend server

---

## Final Verification Checklist

Run through this list to confirm everything works:

- [ ] Backend starts without errors
- [ ] Health check returns `{"status": "healthy"}`
- [ ] Basketball team stats endpoint works (Duke test)
- [ ] Football team stats endpoint works (Alabama test)
- [ ] Frontend starts without errors
- [ ] No TypeScript compilation errors
- [ ] Basketball page loads and shows games
- [ ] Football page loads and shows games
- [ ] Console shows "Fetching stats from backend ✓"
- [ ] Network tab shows successful API calls
- [ ] Predictions display with team stats
- [ ] App still works when backend is stopped (fallback)

---

## 🎉 Success Criteria

If you can answer YES to all these:

1. ✅ Can I see real team names in the predictions?
2. ✅ Do the console logs show "Fetching stats from backend ✓"?
3. ✅ Does the Network tab show successful calls to localhost:5000?
4. ✅ Does the app still work when I stop the backend?

**Then your integration is working perfectly!** 🚀

---

## Next Steps

1. **Test with different teams:** Try various college teams to see real stats
2. **Compare predictions:** See if real stats improve accuracy vs mock data
3. **Monitor performance:** Watch how caching speeds up subsequent requests
4. **Deploy (optional):** Host backend on Heroku/Railway for production use

---

## Support Files

- `REAL_STATS_SUMMARY.md` - Complete overview of what was built
- `STATS_INTEGRATION_GUIDE.md` - Detailed setup instructions
- `backend/README.md` - Backend API documentation
- `start-backend.ps1` - Quick start script
- `start-backend.bat` - Windows CMD alternative

---

**Questions?** Check the documentation files or review the console logs for debugging info.
