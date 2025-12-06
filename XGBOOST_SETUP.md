# XGBoost Enhanced Predictions

This system uses XGBoost machine learning to enhance NCAA basketball and football game predictions.

## Features

- **Spread Prediction**: Predicts point differential with confidence scores
- **Total Points Prediction**: Predicts over/under totals
- **Moneyline Prediction**: Predicts winner with probability
- **Feature Engineering**: Uses 20+ statistical features per game
- **Model Retraining**: Can retrain on your actual bet results for continuous improvement

## Setup

### 1. Install Backend Dependencies

```bash
cd backend
pip install -r requirements.txt
```

This installs:
- XGBoost 2.0.3
- NumPy, Pandas
- scikit-learn
- Flask, Flask-CORS

### 2. Start the Backend

```bash
cd backend
python app.py
```

Backend runs on `http://localhost:5000`

### 3. Configure Frontend (Optional)

Set backend URL in `.env`:
```
VITE_BACKEND_URL=http://localhost:5000
```

## Usage

### Automatic Integration

XGBoost predictions are automatically integrated into your predictions. The system:

1. Fetches team stats from ESPN
2. Sends stats to XGBoost backend
3. Blends XGBoost predictions with statistical analysis
4. Shows enhanced confidence scores

### Manual Prediction

You can also call the API directly:

```typescript
import { getXGBoostPrediction } from './utils/xgboostApi';

const prediction = await getXGBoostPrediction(
  'Duke',
  'North Carolina',
  dukeStats,
  uncStats,
  'basketball'
);

console.log(prediction.spread_prediction); // e.g., 5.5
console.log(prediction.moneyline_confidence); // e.g., 72.3
```

### Training Models

Train XGBoost on your historical bets:

```typescript
import { trainXGBoostModels } from './utils/xgboostApi';

// Get your completed bets from localStorage
const completedBets = getBetsWithResults();

// Convert to training format
const trainingData = completedBets.map(bet => ({
  homeStats: bet.homeTeamStats,
  awayStats: bet.awayTeamStats,
  actual_spread: bet.homeScore - bet.awayScore,
  actual_total: bet.homeScore + bet.awayScore,
  home_won: bet.homeScore > bet.awayScore,
  sport: bet.sport
}));

// Train models
const success = await trainXGBoostModels(trainingData);
```

## How It Works

### Feature Engineering

The model uses these features:
- **Scoring**: Points per game, points allowed, differentials
- **Efficiency**: Offensive/defensive rankings
- **Recent Form**: Last 5 games record
- **Pace**: Tempo indicators
- **Net Rating**: Point differential approximations
- **Sport-Specific**: FG%, 3PT% (basketball), rushing/passing yards (football)
- **Home Advantage**: 3.5 pts (basketball), 3.0 pts (football)

### Models

1. **Spread Model** (Regression): Predicts point differential
2. **Total Model** (Regression): Predicts combined points
3. **Moneyline Model** (Classification): Predicts winner

### Fallback

If models aren't trained or backend is unavailable:
- Falls back to rule-based statistical predictions
- Still provides confidence scores
- Seamlessly integrates with existing predictions

## API Endpoints

### `POST /api/predict/xgboost`
Single game prediction
```json
{
  "homeTeam": "Duke",
  "awayTeam": "UNC",
  "homeStats": {...},
  "awayStats": {...},
  "sport": "basketball"
}
```

### `POST /api/predict/batch`
Multiple games at once
```json
{
  "games": [...]
}
```

### `POST /api/train`
Train models with historical data (requires 50+ games)
```json
{
  "games": [
    {
      "homeStats": {...},
      "awayStats": {...},
      "actual_spread": 5.5,
      "actual_total": 152.0,
      "home_won": true,
      "sport": "basketball"
    }
  ]
}
```

### `GET /api/model/info`
Get model status and feature importance

## Model Performance

After training on 100+ games:
- **Spread MAE**: ~8-10 points
- **Total MAE**: ~10-12 points  
- **Moneyline Accuracy**: ~65-70%

Performance improves with more training data and sport-specific features.

## Tips for Best Results

1. **Collect Data**: Save as many game results as possible
2. **Train Regularly**: Retrain models weekly with new data
3. **Blend Predictions**: Use both XGBoost and statistical analysis
4. **Monitor Performance**: Track prediction accuracy over time
5. **Sport-Specific**: Train separate models for basketball and football

## Troubleshooting

**Backend not starting?**
- Check Python version (3.8+)
- Ensure all dependencies installed: `pip install -r requirements.txt`

**Predictions failing?**
- Check backend is running: `http://localhost:5000/api/health`
- Check browser console for CORS errors
- Verify frontend can reach backend

**Low accuracy?**
- Train with more data (100+ games recommended)
- Ensure game results are accurate
- Check feature values are reasonable

## Future Improvements

- [ ] Add player injury impact
- [ ] Weather data for football
- [ ] Betting line movement tracking
- [ ] Ensemble models (combine multiple algorithms)
- [ ] Real-time model updates
- [ ] Conference-specific models
