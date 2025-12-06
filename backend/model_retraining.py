"""
XGBoost Model Retraining Pipeline
Collects prediction results and retrains models for continuous improvement
"""

import json
import os
from datetime import datetime, timedelta
import numpy as np
import pandas as pd
import xgboost as xgb
from typing import List, Dict, Any
import pickle


class ModelRetrainingPipeline:
    def __init__(self, data_dir='training_data', models_dir='models'):
        self.data_dir = data_dir
        self.models_dir = models_dir
        
        # Create directories if they don't exist
        os.makedirs(data_dir, exist_ok=True)
        os.makedirs(models_dir, exist_ok=True)
        
        self.training_data_file = os.path.join(data_dir, 'completed_games.json')
        
    def collect_game_result(self, game_data: Dict[str, Any]):
        """
        Store completed game with actual results
        
        game_data should include:
        - prediction_features: Original features used for prediction
        - actual_spread: Actual point differential
        - actual_total: Actual total points
        - actual_winner: Which team won (home/away)
        - timestamp: When game completed
        """
        # Load existing data
        existing_data = []
        if os.path.exists(self.training_data_file):
            with open(self.training_data_file, 'r') as f:
                existing_data = json.load(f)
        
        # Add new game
        existing_data.append({
            **game_data,
            'collected_at': datetime.now().isoformat()
        })
        
        # Save updated data
        with open(self.training_data_file, 'w') as f:
            json.dump(existing_data, f, indent=2)
        
        print(f"✓ Collected result for game (Total: {len(existing_data)} games)")
        
        # Check if we should retrain
        self.check_retraining_trigger(len(existing_data))
    
    def check_retraining_trigger(self, total_games: int):
        """Determine if models should be retrained"""
        last_retrain_file = os.path.join(self.models_dir, 'last_retrain.txt')
        
        # Get last retrain time
        if os.path.exists(last_retrain_file):
            with open(last_retrain_file, 'r') as f:
                last_retrain = datetime.fromisoformat(f.read().strip())
            days_since_retrain = (datetime.now() - last_retrain).days
        else:
            days_since_retrain = 999
        
        # Retrain if:
        # - 100+ new games collected, OR
        # - 7+ days since last retrain AND 20+ new games
        if total_games >= 100 or (days_since_retrain >= 7 and total_games >= 20):
            print(f"\n🔄 Triggering retraining ({total_games} games, {days_since_retrain} days)")
            self.retrain_models()
    
    def prepare_training_data(self) -> tuple:
        """Convert collected game results into training data"""
        if not os.path.exists(self.training_data_file):
            return None, None, None, None, None, None
        
        with open(self.training_data_file, 'r') as f:
            games = json.load(f)
        
        if len(games) < 20:
            print(f"⚠️ Only {len(games)} games collected, need 20+ for retraining")
            return None, None, None, None, None, None
        
        print(f"📊 Preparing training data from {len(games)} completed games...")
        
        # Extract features and targets
        features = []
        spread_targets = []
        total_targets = []
        moneyline_targets = []
        
        for game in games:
            pred_features = game.get('prediction_features', {})
            
            # Build feature vector (same order as original training)
            feature_vector = [
                pred_features.get('home_points_avg', 75),
                pred_features.get('away_points_avg', 75),
                pred_features.get('home_points_allowed_avg', 73),
                pred_features.get('away_points_allowed_avg', 73),
                pred_features.get('home_fg_pct', 45),
                pred_features.get('away_fg_pct', 45),
                pred_features.get('home_3p_pct', 35),
                pred_features.get('away_3p_pct', 35),
                pred_features.get('home_win_rate', 0.5),
                pred_features.get('away_win_rate', 0.5),
                pred_features.get('home_momentum', 0),
                pred_features.get('away_momentum', 0),
                pred_features.get('home_off_rating', 100),
                pred_features.get('away_off_rating', 100),
                pred_features.get('home_def_rating', 100),
                pred_features.get('away_def_rating', 100),
                pred_features.get('home_opp_fg_pct', 45),
                pred_features.get('away_opp_fg_pct', 45),
                pred_features.get('home_opp_3p_pct', 35),
                pred_features.get('away_opp_3p_pct', 35),
                pred_features.get('home_steals_avg', 7),
                pred_features.get('away_steals_avg', 7),
                pred_features.get('home_blocks_avg', 3),
                pred_features.get('away_blocks_avg', 3),
            ]
            
            features.append(feature_vector)
            
            # Targets (actual results)
            spread_targets.append(game.get('actual_spread', 0))  # home_score - away_score
            total_targets.append(game.get('actual_total', 150))
            moneyline_targets.append(1 if game.get('actual_winner') == 'home' else 0)
        
        X = np.array(features)
        y_spread = np.array(spread_targets)
        y_total = np.array(total_targets)
        y_moneyline = np.array(moneyline_targets)
        
        # Split into train/validation (80/20)
        split_idx = int(len(X) * 0.8)
        
        X_train, X_val = X[:split_idx], X[split_idx:]
        y_spread_train, y_spread_val = y_spread[:split_idx], y_spread[split_idx:]
        y_total_train, y_total_val = y_total[:split_idx], y_total[split_idx:]
        y_moneyline_train, y_moneyline_val = y_moneyline[:split_idx], y_moneyline[split_idx:]
        
        print(f"✓ Training set: {len(X_train)} games, Validation: {len(X_val)} games")
        
        return (X_train, y_spread_train, y_total_train, y_moneyline_train,
                X_val, y_spread_val, y_total_val, y_moneyline_val)
    
    def retrain_models(self):
        """Retrain all three models with new data"""
        print("\n" + "="*60)
        print("🎯 RETRAINING XGBOOST MODELS")
        print("="*60)
        
        data = self.prepare_training_data()
        if data[0] is None:
            print("❌ Insufficient data for retraining")
            return
        
        (X_train, y_spread_train, y_total_train, y_moneyline_train,
         X_val, y_spread_val, y_total_val, y_moneyline_val) = data
        
        # Backup current models
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        backup_dir = os.path.join(self.models_dir, f'backup_{timestamp}')
        os.makedirs(backup_dir, exist_ok=True)
        
        for model_name in ['spread_model.json', 'total_model.json', 'moneyline_model.json']:
            model_path = os.path.join(self.models_dir, model_name)
            if os.path.exists(model_path):
                backup_path = os.path.join(backup_dir, model_name)
                os.rename(model_path, backup_path)
                print(f"📦 Backed up {model_name}")
        
        # Train Spread Model
        print("\n1️⃣ Training Spread Model...")
        spread_model = xgb.XGBRegressor(
            n_estimators=200,
            max_depth=6,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42
        )
        spread_model.fit(X_train, y_spread_train, eval_set=[(X_val, y_spread_val)], verbose=False)
        spread_mae = np.mean(np.abs(spread_model.predict(X_val) - y_spread_val))
        print(f"✓ Spread Model MAE: {spread_mae:.2f} points")
        spread_model.save_model(os.path.join(self.models_dir, 'spread_model.json'))
        
        # Train Total Model
        print("\n2️⃣ Training Total Model...")
        total_model = xgb.XGBRegressor(
            n_estimators=200,
            max_depth=6,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42
        )
        total_model.fit(X_train, y_total_train, eval_set=[(X_val, y_total_val)], verbose=False)
        total_mae = np.mean(np.abs(total_model.predict(X_val) - y_total_val))
        print(f"✓ Total Model MAE: {total_mae:.2f} points")
        total_model.save_model(os.path.join(self.models_dir, 'total_model.json'))
        
        # Train Moneyline Model
        print("\n3️⃣ Training Moneyline Model...")
        moneyline_model = xgb.XGBClassifier(
            n_estimators=200,
            max_depth=5,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42
        )
        moneyline_model.fit(X_train, y_moneyline_train, eval_set=[(X_val, y_moneyline_val)], verbose=False)
        moneyline_acc = np.mean((moneyline_model.predict(X_val) > 0.5) == y_moneyline_val)
        print(f"✓ Moneyline Model Accuracy: {moneyline_acc*100:.1f}%")
        moneyline_model.save_model(os.path.join(self.models_dir, 'moneyline_model.json'))
        
        # Save metadata
        metadata = {
            'retrained_at': datetime.now().isoformat(),
            'training_games': len(X_train),
            'validation_games': len(X_val),
            'spread_mae': float(spread_mae),
            'total_mae': float(total_mae),
            'moneyline_accuracy': float(moneyline_acc),
            'backup_dir': backup_dir
        }
        
        with open(os.path.join(self.models_dir, 'last_retrain.txt'), 'w') as f:
            f.write(datetime.now().isoformat())
        
        with open(os.path.join(self.models_dir, 'retrain_metadata.json'), 'w') as f:
            json.dump(metadata, f, indent=2)
        
        # Archive training data (start fresh for next round)
        archive_dir = os.path.join(self.data_dir, 'archives')
        os.makedirs(archive_dir, exist_ok=True)
        archive_path = os.path.join(archive_dir, f'games_{timestamp}.json')
        os.rename(self.training_data_file, archive_path)
        
        print("\n" + "="*60)
        print("✅ RETRAINING COMPLETE!")
        print(f"📊 Spread MAE: {spread_mae:.2f} | Total MAE: {total_mae:.2f} | ML Acc: {moneyline_acc*100:.1f}%")
        print(f"📦 Backup saved to: {backup_dir}")
        print(f"📁 Training data archived to: {archive_path}")
        print("="*60 + "\n")
    
    def get_model_stats(self) -> Dict[str, Any]:
        """Get current model statistics"""
        metadata_path = os.path.join(self.models_dir, 'retrain_metadata.json')
        
        if os.path.exists(metadata_path):
            with open(metadata_path, 'r') as f:
                return json.load(f)
        
        return {
            'status': 'initial_models',
            'message': 'Using initial pre-trained models'
        }


if __name__ == '__main__':
    # Example usage
    pipeline = ModelRetrainingPipeline()
    
    # Check current status
    stats = pipeline.get_model_stats()
    print("📊 Current Model Stats:")
    print(json.dumps(stats, indent=2))
