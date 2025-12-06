# Testing Without Wasting API Requests

## Method 1: Test Mode (Recommended)

Set test mode in `.env`:

```env
VITE_TEST_MODE=true
```

This will:

- ✅ Skip ALL API calls (odds APIs + stats backend)
- ✅ Use only mock data
- ✅ Test your prediction logic without consuming quota
- ✅ Show "🧪 TEST MODE" warning in console

### To Enable Real API Calls:

```env
VITE_TEST_MODE=false
# or just remove/comment the line
```

---

## Method 2: Use Browser Cache

Your app already caches data for 10 minutes. To test:

1. Load the page once (uses 1 API request)
2. Refresh repeatedly within 10 minutes (uses cache, 0 API requests)
3. Check localStorage in DevTools:
   - `ncaa_basketball_games`
   - `ncaa_football_games`

### Clear Cache When Needed:

```javascript
// In browser console
localStorage.clear();
location.reload();
```

---

## Method 3: Check Remaining Requests

Before testing, check how many requests you have left:

### The Odds API:

```bash
curl "https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds/?apiKey=YOUR_KEY&regions=us&markets=h2h" -I
```

Look for header:

```
x-requests-remaining: 495
x-requests-used: 5
```

### Sports Game Odds API:

Check their dashboard or API response headers.

---

## Method 4: Use Network Tab to Block Requests

In Chrome DevTools:

1. Open **Network** tab
2. Right-click on request → **Block request URL**
3. Test how your app handles failures

---

## Method 5: Backend Testing Only

Test the backend independently:

```bash
# Test basketball stats (backend only, no odds API)
curl http://localhost:5000/api/basketball/team-stats/Duke

# Test football stats
curl http://localhost:5000/api/football/team-stats/Alabama
```

This tests your stats integration without touching odds APIs.

---

## Method 6: Development vs Production Modes

Create separate `.env` files:

### `.env.development` (for testing)

```env
VITE_TEST_MODE=true
```

### `.env.production` (for real use)

```env
VITE_TEST_MODE=false
```

---

## Current Setup

With `VITE_TEST_MODE=true` in your `.env`:

```bash
npm run dev
```

You'll see in console:

```
🧪 TEST MODE: Using mock data only (no API requests)
```

And the app will:

- ✅ Work perfectly
- ✅ Show predictions with mock data
- ✅ Use 0 API requests
- ✅ Test all your code logic

---

## When Ready for Real Testing

1. Change `.env`:

   ```env
   VITE_TEST_MODE=false
   ```

2. Restart dev server:

   ```bash
   # Ctrl+C to stop
   npm run dev
   ```

3. Watch console for real API calls

---

## Request Counter

To track API usage, add this to browser console:

```javascript
// Monitor API requests
const originalFetch = window.fetch;
let apiRequestCount = 0;

window.fetch = function (...args) {
  if (args[0].includes('api.the-odds-api.com')) {
    apiRequestCount++;
    console.log(`📊 Odds API Request #${apiRequestCount}: ${args[0]}`);
  }
  return originalFetch.apply(this, args);
};
```

---

## Summary

**For Development/Testing:**

```env
VITE_TEST_MODE=true
```

- 0 API requests
- Full functionality
- Safe to refresh/test repeatedly

**For Production/Real Data:**

```env
VITE_TEST_MODE=false
```

- Real API calls
- Uses your quota
- 10-minute cache helps conserve requests

**Restart the dev server after changing `.env` files!**
