# XGBoost Continuous Learning System

## Overview
The XGBoost models now have a **continuous learning pipeline** that automatically improves predictions over time by learning from actual game results.

## How It Works

### 1. **Prediction Phase** (Before Games)
- When you view games, predictions are made using current XGBoost models
- Predictions are automatically saved to localStorage with:
  - All team statistics used
  - Predicted outcomes (spread, total, moneyline)
  - Confidence levels
  - Game time

### 2. **Result Collection Phase** (After Games Complete)
- **Automatic checking** every 30 minutes for completed games
- Games are checked 3-48 hours after scheduled start time
- Actual results fetched from Odds API
- Results submitted to backend with:
  - All features used for prediction
  - Actual spread, total, winner
  - How prediction performed

### 3. **Training Data Accumulation**
Backend stores completed games in `training_data/completed_games.json`:
```json
{
  "game_id": "abc123",
  "prediction_features": {
    "home_points_avg": 78.5,
    "away_points_avg": 75.2,
    "home_opp_fg_pct": 42.1,
    ...
  },
  "actual_spread": 5.5,
  "actual_total": 148.0,
  "actual_winner": "home"
}
```

### 4. **Automatic Retraining Triggers**
Models retrain automatically when:
- **100+ new games** collected, OR
- **7+ days** since last retrain AND **20+ games** collected

### 5. **Retraining Process**
When triggered, the system:
1. **Backs up current models** to timestamped folder
2. **Prepares training data** from collected results (80/20 train/val split)
3. **Trains 3 new models**:
   - Spread prediction (regression)
   - Total prediction (regression)
   - Moneyline prediction (classification)
4. **Validates performance** on held-out games
5. **Saves new models** if performance is acceptable
6. **Archives training data** and starts fresh collection
7. **Saves metadata**:
   ```json
   {
     "retrained_at": "2025-12-03T10:30:00",
     "training_games": 85,
     "validation_games": 22,
     "spread_mae": 8.2,
     "total_mae": 11.5,
     "moneyline_accuracy": 68.5
   }
   ```

## API Endpoints

### Collect Game Result (Automatic)
```
POST /api/model/collect-result
Body: {
  "prediction_features": {...},
  "actual_spread": 5.5,
  "actual_total": 148,
  "actual_winner": "home"
}
```

### Get Model Stats
```
GET /api/model/stats
Response: {
  "retrained_at": "2025-12-03T10:30:00",
  "training_games": 85,
  "spread_mae": 8.2,
  "total_mae": 11.5,
  "moneyline_accuracy": 68.5%
}
```

### Manual Retrain (Admin)
```
POST /api/model/trigger-retrain
Response: {
  "status": "success",
  "stats": {...}
}
```

## Frontend Implementation

### Automatic Collection (BasketballPage.tsx)
```typescript
useEffect(() => {
  // Check for completed games immediately
  checkAndCollectResults();
  
  // Then check every 30 minutes
  const interval = setInterval(() => {
    checkAndCollectResults();
  }, 30 * 60 * 1000);
  
  return () => clearInterval(interval);
}, []);
```

### Result Collection Logic (resultCollection.ts)
1. Load saved predictions from localStorage
2. Filter games 3-48 hours after scheduled time
3. Fetch actual results from Odds API
4. Calculate actual outcomes
5. Submit to backend with all features
6. Mark as collected to avoid duplicates

## File Structure

```
backend/
├── model_retraining.py        # Retraining pipeline
├── xgboost_model.py           # Model loading and prediction
├── app.py                     # Flask endpoints
├── models/                    # Current models
│   ├── spread_model.json
│   ├── total_model.json
│   ├── moneyline_model.json
│   ├── retrain_metadata.json
│   └── backup_20251203_103000/  # Timestamped backups
├── training_data/
│   ├── completed_games.json   # Current collection
│   └── archives/              # Historical training sets
│       └── games_20251203_103000.json

frontend/
└── src/
    └── utils/
        ├── predictionTracking.ts    # Save predictions
        └── resultCollection.ts      # Collect results
```

## Benefits

### 1. **Continuous Improvement**
- Models learn from real-world performance
- Adapts to changing team dynamics
- Captures seasonal trends

### 2. **Data-Driven**
- Uses actual features that matter
- Learns which stats best predict outcomes
- Adjusts weights based on real results

### 3. **Automatic & Safe**
- No manual intervention needed
- Old models backed up before replacement
- Validation ensures quality

### 4. **Transparent**
- Track retraining history
- View performance metrics
- See when models were last updated

## Example Improvement Cycle

**Week 1:**
- Initial models: 68% moneyline accuracy
- Make 50 predictions
- Collect 50 results

**Week 2:**
- Auto-retrain triggered (100 games total)
- New models trained on real data
- Moneyline accuracy: 71%
- Continue making predictions

**Week 3:**
- Models now include defensive stats learning
- Accuracy improves to 73%
- Better at predicting close games

**Week 4:**
- 400+ games trained on
- Models specialized for conference play
- Accuracy: 75%+

## Manual Retraining

For immediate retraining (e.g., after major changes):

```bash
cd backend
python -c "from model_retraining import ModelRetrainingPipeline; pipeline = ModelRetrainingPipeline(); pipeline.retrain_models()"
```

Or via API:
```bash
curl -X POST http://localhost:5000/api/model/trigger-retrain
```

## Monitoring

Check model performance:
```typescript
import { getModelStats } from '../utils/resultCollection';

const stats = await getModelStats();
console.log('Last retrain:', stats.retrained_at);
console.log('Games used:', stats.training_games);
console.log('Accuracy:', stats.moneyline_accuracy);
```

## Future Enhancements

1. **A/B Testing**: Compare old vs new models
2. **Feature Engineering**: Add new stats automatically
3. **Conference-Specific Models**: Train separate models per conference
4. **Real-time Updates**: Retrain during season daily
5. **Ensemble Methods**: Combine multiple model versions
6. **Odds Integration**: Learn from betting market movements

## Notes

- **Minimum 20 games** required for retraining
- **80/20 split** for train/validation
- **Backups kept permanently** for rollback
- **Training data archived** after use
- **No duplicate collection** via localStorage flags
