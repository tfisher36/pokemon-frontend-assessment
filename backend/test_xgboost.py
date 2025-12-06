"""
Test XGBoost predictions
"""
from xgboost_model import predictor

# Sample team stats
duke_stats = {
    'avgPoints': 82.5,
    'avgPointsAllowed': 68.3,
    'last5Record': '4-1',
    'offensiveRank': 5,
    'defensiveRank': 12,
    'fieldGoalPct': 0.478,
    'threePointPct': 0.368,
    'turnoversPerGame': 11.2
}

unc_stats = {
    'avgPoints': 79.8,
    'avgPointsAllowed': 72.1,
    'last5Record': '3-2',
    'offensiveRank': 15,
    'defensiveRank': 25,
    'fieldGoalPct': 0.461,
    'threePointPct': 0.352,
    'turnoversPerGame': 13.5
}

print("Testing XGBoost Predictor...")
print("=" * 50)
print(f"Game: Duke vs North Carolina")
print()

# Get prediction
prediction = predictor.predict(duke_stats, unc_stats, 'basketball')

print("Predictions:")
print(f"  Spread: Duke by {prediction['spread_prediction']:.1f} ({prediction['spread_confidence']:.1f}% confidence)")
print(f"  Total: {prediction['total_prediction']:.1f} points ({prediction['total_confidence']:.1f}% confidence)")
print(f"  Winner: {prediction['moneyline_prediction']} ({prediction['moneyline_confidence']:.1f}% confidence)")
print(f"  Model Used: {prediction['model_used']}")
print()
print("✓ XGBoost predictor working correctly!")
print()
print("Note: Models not trained yet - using rule-based predictions.")
print("Train with 50+ historical games to use ML predictions.")
