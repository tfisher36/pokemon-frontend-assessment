"""
XGBoost Model for NCAA Game Predictions
Predicts: Spread winner, Total points, Moneyline winner
"""
import xgboost as xgb
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, mean_absolute_error
import joblib
import os
from datetime import datetime

# Model paths
MODEL_DIR = os.path.join(os.path.dirname(__file__), 'models')
SPREAD_MODEL_PATH = os.path.join(MODEL_DIR, 'spread_model.json')
TOTAL_MODEL_PATH = os.path.join(MODEL_DIR, 'total_model.json')
MONEYLINE_MODEL_PATH = os.path.join(MODEL_DIR, 'moneyline_model.json')

# Ensure model directory exists
os.makedirs(MODEL_DIR, exist_ok=True)

class NCAAXGBoostPredictor:
    """XGBoost predictor for NCAA basketball and football games"""
    
    def __init__(self):
        self.spread_model = None
        self.total_model = None
        self.moneyline_model = None
        self.feature_names = None
        self.load_models()
    
    def create_features(self, home_stats, away_stats, sport='basketball'):
        """
        Create feature vector from team statistics
        
        Returns dict of features for model input
        """
        features = {
            # Scoring differential
            'home_avg_points': home_stats.get('avgPoints', 0),
            'away_avg_points': away_stats.get('avgPoints', 0),
            'points_diff': home_stats.get('avgPoints', 0) - away_stats.get('avgPoints', 0),
            
            # Defense
            'home_avg_allowed': home_stats.get('avgPointsAllowed', 0),
            'away_avg_allowed': away_stats.get('avgPointsAllowed', 0),
            'defense_diff': away_stats.get('avgPointsAllowed', 0) - home_stats.get('avgPointsAllowed', 0),
            
            # Efficiency metrics
            'home_offensive_rank': home_stats.get('offensiveRank', 50),
            'home_defensive_rank': home_stats.get('defensiveRank', 50),
            'away_offensive_rank': away_stats.get('offensiveRank', 50),
            'away_defensive_rank': away_stats.get('defensiveRank', 50),
            'rank_diff': (away_stats.get('offensiveRank', 50) + away_stats.get('defensiveRank', 50)) - 
                         (home_stats.get('offensiveRank', 50) + home_stats.get('defensiveRank', 50)),
            
            # Pace and tempo
            'total_avg_points': home_stats.get('avgPoints', 0) + away_stats.get('avgPoints', 0),
            'total_avg_allowed': home_stats.get('avgPointsAllowed', 0) + away_stats.get('avgPointsAllowed', 0),
            
            # Net rating approximation
            'home_net_rating': home_stats.get('avgPoints', 0) - home_stats.get('avgPointsAllowed', 0),
            'away_net_rating': away_stats.get('avgPoints', 0) - away_stats.get('avgPointsAllowed', 0),
            'net_rating_diff': (home_stats.get('avgPoints', 0) - home_stats.get('avgPointsAllowed', 0)) - 
                               (away_stats.get('avgPoints', 0) - away_stats.get('avgPointsAllowed', 0)),
            
            # Recent form (wins/losses from last 5)
            'home_recent_wins': self._parse_record(home_stats.get('last5Record', '3-2'))[0],
            'away_recent_wins': self._parse_record(away_stats.get('last5Record', '3-2'))[0],
            'recent_form_diff': self._parse_record(home_stats.get('last5Record', '3-2'))[0] - 
                                self._parse_record(away_stats.get('last5Record', '3-2'))[0],
        }
        
        # Sport-specific features
        if sport == 'basketball':
            features.update({
                'home_fg_pct': home_stats.get('fieldGoalPct', 0.45),
                'away_fg_pct': away_stats.get('fieldGoalPct', 0.45),
                'home_3pt_pct': home_stats.get('threePointPct', 0.35),
                'away_3pt_pct': away_stats.get('threePointPct', 0.35),
                'home_turnovers': home_stats.get('turnoversPerGame', 12),
                'away_turnovers': away_stats.get('turnoversPerGame', 12),
                'turnover_diff': away_stats.get('turnoversPerGame', 12) - home_stats.get('turnoversPerGame', 12),
            })
        elif sport == 'football':
            features.update({
                'home_rushing_yards': home_stats.get('rushingYardsPerGame', 150),
                'away_rushing_yards': away_stats.get('rushingYardsPerGame', 150),
                'home_passing_yards': home_stats.get('passingYardsPerGame', 250),
                'away_passing_yards': away_stats.get('passingYardsPerGame', 250),
                'rushing_diff': home_stats.get('rushingYardsPerGame', 150) - away_stats.get('rushingYardsPerGame', 150),
                'passing_diff': home_stats.get('passingYardsPerGame', 250) - away_stats.get('passingYardsPerGame', 250),
                'home_third_down_pct': home_stats.get('thirdDownPct', 40.0),
                'away_third_down_pct': away_stats.get('thirdDownPct', 40.0),
                'home_red_zone_pct': home_stats.get('redZonePct', 75.0),
                'away_red_zone_pct': away_stats.get('redZonePct', 75.0),
                'home_sacks': home_stats.get('sacksPerGame', 2.5),
                'away_sacks': away_stats.get('sacksPerGame', 2.5),
                'home_turnovers': home_stats.get('turnoversPerGame', 1.5),
                'away_turnovers': away_stats.get('turnoversPerGame', 1.5),
                'home_total_yards': home_stats.get('totalYardsPerGame', 400.0),
                'away_total_yards': away_stats.get('totalYardsPerGame', 400.0),
                'turnover_diff': away_stats.get('turnoversPerGame', 1.5) - home_stats.get('turnoversPerGame', 1.5),
                'total_yards_diff': home_stats.get('totalYardsPerGame', 400.0) - away_stats.get('totalYardsPerGame', 400.0),
                # Last 5 games stats
                'home_last5_points': home_stats.get('last5AvgPoints', home_stats.get('avgPoints', 28)),
                'away_last5_points': away_stats.get('last5AvgPoints', away_stats.get('avgPoints', 28)),
                'home_last5_points_allowed': home_stats.get('last5AvgPointsAllowed', home_stats.get('avgPointsAllowed', 24)),
                'away_last5_points_allowed': away_stats.get('last5AvgPointsAllowed', away_stats.get('avgPointsAllowed', 24)),
                'home_last5_pass_yards': home_stats.get('last5AvgPassYards', home_stats.get('passingYardsPerGame', 250)),
                'away_last5_pass_yards': away_stats.get('last5AvgPassYards', away_stats.get('passingYardsPerGame', 250)),
                'home_last5_pass_yards_allowed': home_stats.get('last5AvgPassYardsAllowed', 200),
                'away_last5_pass_yards_allowed': away_stats.get('last5AvgPassYardsAllowed', 200),
                'home_last5_rush_yards': home_stats.get('last5AvgRushYards', home_stats.get('rushingYardsPerGame', 150)),
                'away_last5_rush_yards': away_stats.get('last5AvgRushYards', away_stats.get('rushingYardsPerGame', 150)),
                'home_last5_rush_yards_allowed': home_stats.get('last5AvgRushYardsAllowed', 150),
                'away_last5_rush_yards_allowed': away_stats.get('last5AvgRushYardsAllowed', 150),
                'home_last5_third_down': home_stats.get('last5ThirdDownPct', home_stats.get('thirdDownPct', 40.0)),
                'away_last5_third_down': away_stats.get('last5ThirdDownPct', away_stats.get('thirdDownPct', 40.0)),
                'home_last5_red_zone': home_stats.get('last5RedZonePct', home_stats.get('redZonePct', 75.0)),
                'away_last5_red_zone': away_stats.get('last5RedZonePct', away_stats.get('redZonePct', 75.0)),
            })
        
        # Home court/field advantage (constant)
        features['home_advantage'] = 3.5 if sport == 'basketball' else 3.0
        
        return features
    
    def _parse_record(self, record_str):
        """Parse '4-1' format to (wins, losses)"""
        try:
            parts = record_str.split('-')
            return int(parts[0]), int(parts[1])
        except:
            return 3, 2  # Default
    
    def predict(self, home_stats, away_stats, sport='basketball'):
        """
        Make predictions for a game
        
        Returns dict with:
        - spread_prediction: predicted point differential (+ means home wins)
        - total_prediction: predicted total points
        - moneyline_prediction: 'home' or 'away'
        - confidence: model confidence (0-100)
        """
        features = self.create_features(home_stats, away_stats, sport)
        
        # If models aren't trained, use rule-based predictions
        if not self.spread_model or not self.total_model or not self.moneyline_model:
            return self._rule_based_prediction(features, sport)
        
        # Convert features to DataFrame for XGBoost
        feature_df = pd.DataFrame([features])
        
        # Make predictions
        spread_pred = float(self.spread_model.predict(feature_df)[0])
        total_pred = float(self.total_model.predict(feature_df)[0])
        moneyline_prob = float(self.moneyline_model.predict_proba(feature_df)[0][1])  # Probability home wins
        
        return {
            'spread_prediction': round(spread_pred, 1),
            'total_prediction': round(total_pred, 1),
            'moneyline_prediction': 'home' if moneyline_prob > 0.5 else 'away',
            'moneyline_confidence': round(max(moneyline_prob, 1 - moneyline_prob) * 100, 1),
            'spread_confidence': self._calculate_spread_confidence(spread_pred),
            'total_confidence': 70.0,  # Can be improved with more sophisticated methods
            'model_used': 'xgboost'
        }
    
    def _rule_based_prediction(self, features, sport):
        """Fallback rule-based prediction when models aren't trained"""
        # Use statistical analysis
        spread = features['net_rating_diff'] + features['home_advantage']
        total = features['total_avg_points']
        
        # Adjust for recent form
        spread += features['recent_form_diff'] * 0.5
        
        # Confidence based on differential magnitude
        spread_confidence = min(60 + abs(spread) * 2, 85)
        
        return {
            'spread_prediction': round(spread, 1),
            'total_prediction': round(total, 1),
            'moneyline_prediction': 'home' if spread > 0 else 'away',
            'moneyline_confidence': round(spread_confidence, 1),
            'spread_confidence': round(spread_confidence, 1),
            'total_confidence': 65.0,
            'model_used': 'rule_based'
        }
    
    def _calculate_spread_confidence(self, spread_value):
        """Calculate confidence based on spread magnitude"""
        # Larger spreads generally have higher confidence
        base_confidence = 60
        spread_bonus = min(abs(spread_value) * 2, 25)
        return round(base_confidence + spread_bonus, 1)
    
    def train_models(self, training_data):
        """
        Train XGBoost models on historical game data
        
        training_data should be list of dicts with:
        - home_stats: dict of home team stats
        - away_stats: dict of away team stats
        - actual_spread: actual point differential (home - away)
        - actual_total: actual total points scored
        - home_won: boolean, True if home team won
        - sport: 'basketball' or 'football'
        """
        if not training_data or len(training_data) < 50:
            print("⚠️  Insufficient training data (need at least 50 games)")
            return False
        
        print(f"Training XGBoost models on {len(training_data)} games...")
        
        # Prepare features and labels
        X_list = []
        y_spread = []
        y_total = []
        y_moneyline = []
        
        for game in training_data:
            features = self.create_features(
                game['home_stats'], 
                game['away_stats'], 
                game.get('sport', 'basketball')
            )
            X_list.append(features)
            y_spread.append(game['actual_spread'])
            y_total.append(game['actual_total'])
            y_moneyline.append(1 if game['home_won'] else 0)
        
        X = pd.DataFrame(X_list)
        self.feature_names = X.columns.tolist()
        
        # Split data
        X_train, X_test, y_spread_train, y_spread_test = train_test_split(
            X, y_spread, test_size=0.2, random_state=42
        )
        _, _, y_total_train, y_total_test = train_test_split(
            X, y_total, test_size=0.2, random_state=42
        )
        _, _, y_ml_train, y_ml_test = train_test_split(
            X, y_moneyline, test_size=0.2, random_state=42
        )
        
        # Train Spread Model (Regression)
        self.spread_model = xgb.XGBRegressor(
            objective='reg:squarederror',
            n_estimators=100,
            max_depth=6,
            learning_rate=0.1,
            random_state=42
        )
        self.spread_model.fit(X_train, y_spread_train)
        spread_mae = mean_absolute_error(y_spread_test, self.spread_model.predict(X_test))
        print(f"✓ Spread Model MAE: {spread_mae:.2f} points")
        
        # Train Total Model (Regression)
        self.total_model = xgb.XGBRegressor(
            objective='reg:squarederror',
            n_estimators=100,
            max_depth=6,
            learning_rate=0.1,
            random_state=42
        )
        self.total_model.fit(X_train, y_total_train)
        total_mae = mean_absolute_error(y_total_test, self.total_model.predict(X_test))
        print(f"✓ Total Model MAE: {total_mae:.2f} points")
        
        # Train Moneyline Model (Classification)
        self.moneyline_model = xgb.XGBClassifier(
            objective='binary:logistic',
            n_estimators=100,
            max_depth=6,
            learning_rate=0.1,
            random_state=42
        )
        self.moneyline_model.fit(X_train, y_ml_train)
        ml_accuracy = accuracy_score(y_ml_test, self.moneyline_model.predict(X_test))
        print(f"✓ Moneyline Model Accuracy: {ml_accuracy:.2%}")
        
        # Save models
        self.save_models()
        
        return True
    
    def save_models(self):
        """Save trained models to disk"""
        try:
            if self.spread_model:
                self.spread_model.save_model(SPREAD_MODEL_PATH)
            if self.total_model:
                self.total_model.save_model(TOTAL_MODEL_PATH)
            if self.moneyline_model:
                self.moneyline_model.save_model(MONEYLINE_MODEL_PATH)
            print("✓ Models saved successfully")
        except Exception as e:
            print(f"Error saving models: {e}")
    
    def load_models(self):
        """Load trained models from disk"""
        try:
            if os.path.exists(SPREAD_MODEL_PATH):
                self.spread_model = xgb.XGBRegressor()
                self.spread_model.load_model(SPREAD_MODEL_PATH)
                print("✓ Loaded spread model")
            
            if os.path.exists(TOTAL_MODEL_PATH):
                self.total_model = xgb.XGBRegressor()
                self.total_model.load_model(TOTAL_MODEL_PATH)
                print("✓ Loaded total model")
            
            if os.path.exists(MONEYLINE_MODEL_PATH):
                self.moneyline_model = xgb.XGBClassifier()
                self.moneyline_model.load_model(MONEYLINE_MODEL_PATH)
                print("✓ Loaded moneyline model")
        except Exception as e:
            print(f"Note: Could not load models (this is normal on first run): {e}")
    
    def get_feature_importance(self):
        """Get feature importance from trained models"""
        if not self.spread_model or not self.feature_names:
            return None
        
        importance = self.spread_model.feature_importances_
        feature_importance = dict(zip(self.feature_names, importance))
        return sorted(feature_importance.items(), key=lambda x: x[1], reverse=True)

# Global predictor instance
predictor = NCAAXGBoostPredictor()
