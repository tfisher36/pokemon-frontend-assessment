# NCAA Stats Backend API

Python Flask backend that provides real-time NCAA basketball and football team statistics using the `sportsreference` library.

## Features

- **Real NCAA Team Stats**: Fetches current season statistics from sports-reference.com
- **Basketball & Football**: Supports both NCAA basketball (NCAAB) and football (NCAAF)
- **Caching**: In-memory caching to reduce scraping load
- **Fuzzy Matching**: Handles team name variations automatically
- **Last 5 Games**: Includes recent game performance data when available
- **CORS Enabled**: Ready for React frontend integration

## Installation

### Prerequisites

- Python 3.8 or higher
- pip (Python package manager)

### Setup

1. Navigate to the backend directory:

```bash
cd backend
```

2. Create a virtual environment (recommended):

```bash
python -m venv venv
```

3. Activate the virtual environment:

- **Windows PowerShell**:
  ```powershell
  .\venv\Scripts\Activate.ps1
  ```
- **Windows CMD**:
  ```cmd
  venv\Scripts\activate.bat
  ```
- **Mac/Linux**:
  ```bash
  source venv/bin/activate
  ```

4. Install dependencies:

```bash
pip install -r requirements.txt
```

## Running the Server

### Development Mode

```bash
python app.py
```

The server will start on `http://localhost:5000`

### Production Mode

```bash
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

## API Endpoints

### Basketball Team Stats

```
GET /api/basketball/team-stats/<team_name>
```

**Example:**

```bash
curl http://localhost:5000/api/basketball/team-stats/Duke
```

**Response:**

```json
{
  "team": "Duke",
  "avgPoints": 82.4,
  "avgPointsAllowed": 68.2,
  "last5Record": "8-2",
  "offensiveRank": 5,
  "defensiveRank": 12,
  "found": true,
  "fullName": "Duke Blue Devils",
  "wins": 8,
  "losses": 2,
  "last5Games": [
    {
      "opponent": "Syracuse",
      "points": 88,
      "pointsAllowed": 72,
      "result": "W"
    }
  ]
}
```

### Football Team Stats

```
GET /api/football/team-stats/<team_name>
```

**Example:**

```bash
curl http://localhost:5000/api/football/team-stats/Alabama
```

**Response:**

```json
{
  "team": "Alabama",
  "avgPoints": 35.2,
  "avgPointsAllowed": 18.5,
  "last5Record": "10-1",
  "offensiveRank": 3,
  "defensiveRank": 8,
  "rushingYardsPerGame": 185.5,
  "passingYardsPerGame": 265.3,
  "found": true,
  "fullName": "Alabama Crimson Tide",
  "wins": 10,
  "losses": 1
}
```

### Health Check

```
GET /api/health
```

## Team Name Matching

The API uses fuzzy matching to handle various team name formats:

- "Duke" → Duke Blue Devils
- "North Carolina" → North Carolina Tar Heels
- "UNC" → North Carolina Tar Heels
- "Alabama" → Alabama Crimson Tide
- "Ohio State" → Ohio State Buckeyes

## Caching

Team stats are cached in-memory to minimize scraping requests. The cache persists until the server restarts. For production, consider implementing Redis or another persistent cache.

## Error Handling

If a team is not found or an error occurs, the API returns default statistics with `"found": false`:

```json
{
  "team": "Unknown Team",
  "avgPoints": 75.0,
  "avgPointsAllowed": 73.0,
  "last5Record": "3-2",
  "offensiveRank": 50,
  "defensiveRank": 50,
  "found": false
}
```

## Frontend Integration

Update your React environment variables:

```env
VITE_STATS_API_URL=http://localhost:5000/api
```

## Deployment

### Heroku

```bash
heroku create your-app-name
git push heroku main
```

### Docker

```dockerfile
FROM python:3.10-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:5000", "app:app"]
```

## Troubleshooting

### Issue: sportsreference not found

```bash
pip install --upgrade sportsreference
```

### Issue: CORS errors

Ensure `flask-cors` is installed and the frontend URL is correct.

### Issue: Slow responses

First request to a team scrapes data (slow). Subsequent requests use cache (fast).

## Notes

- **Rate Limiting**: The sportsreference library scrapes sports-reference.com. Be respectful and cache aggressively.
- **Season Data**: Statistics reflect the current/most recent season.
- **Updates**: Data updates as games are completed on sports-reference.com.
