/**
 * Automatic Result Collection for XGBoost Learning
 * Checks completed games and submits results to backend for model retraining
 */

import { SavedPrediction } from './predictionTracking';

const XGBOOST_API_URL = 'http://localhost:5000';

interface CompletedGame {
  gameId: string;
  homeScore: number;
  awayScore: number;
  completed: boolean;
  actualStats?: {
    // Basketball stats
    home_fg_pct?: number;
    away_fg_pct?: number;
    home_3p_pct?: number;
    away_3p_pct?: number;
    home_ft_pct?: number;
    away_ft_pct?: number;
    home_rebounds?: number;
    away_rebounds?: number;
    home_assists?: number;
    away_assists?: number;
    home_fgm?: number;
    away_fgm?: number;
    home_fga?: number;
    away_fga?: number;
    // Football stats
    home_rushing_yards?: number;
    away_rushing_yards?: number;
    home_passing_yards?: number;
    away_passing_yards?: number;
    home_total_yards?: number;
    away_total_yards?: number;
    home_turnovers?: number;
    away_turnovers?: number;
    home_third_down_conv?: number;
    away_third_down_conv?: number;
    home_time_of_possession?: number;
    away_time_of_possession?: number;
  };
}

/**
 * Check if games have completed and collect results
 */
export const checkAndCollectResults = async (): Promise<void> => {
  try {
    // Get all saved predictions
    const savedPredictionsKey = 'ncaa_predictions';
    const saved = localStorage.getItem(savedPredictionsKey);

    if (!saved) return;

    const predictions: SavedPrediction[] = JSON.parse(saved);

    // Filter to games that should be completed (game time + 3 hours)
    const now = new Date();
    const potentiallyComplete = predictions.filter((pred) => {
      const gameTime = new Date(pred.gameTime);
      const hoursElapsed = (now.getTime() - gameTime.getTime()) / (1000 * 60 * 60);
      return hoursElapsed >= 3 && hoursElapsed <= 48; // Between 3-48 hours after game start
    });

    if (potentiallyComplete.length === 0) return;

    // eslint-disable-next-line no-console
    console.log(`🔍 Checking ${potentiallyComplete.length} potentially completed games...`);

    // Check each game for actual results (process in parallel to avoid sequential await)
    await Promise.all(potentiallyComplete.map((prediction) => checkSingleGame(prediction)));
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn('Error checking completed games:', error);
  }
};

/**
 * Check single game and submit result if completed
 */
const checkSingleGame = async (prediction: SavedPrediction): Promise<void> => {
  try {
    // Check if we've already collected this result
    const collectedKey = `result_collected_${prediction.gameId}`;
    if (localStorage.getItem(collectedKey)) {
      return; // Already collected
    }

    // Fetch game result from Odds API or ESPN
    const gameResult = await fetchGameResult(prediction);

    if (!gameResult || !gameResult.completed) {
      return; // Game not complete yet
    }

    // eslint-disable-next-line no-console
    console.log(`✓ Game completed: ${prediction.awayTeam} @ ${prediction.homeTeam}`);

    // Calculate actual outcomes
    const actualSpread = gameResult.homeScore - gameResult.awayScore;
    const actualTotal = gameResult.homeScore + gameResult.awayScore;
    const actualWinner = gameResult.homeScore > gameResult.awayScore ? 'home' : 'away';

    // Use actual game stats if available, otherwise use predicted stats
    const actualStats = gameResult.actualStats || {};
    const sport = prediction.sport || 'basketball'; // Get sport from prediction

    // Extract features that were used for prediction (use actuals when available)
    let predictionFeatures: any = {
      home_points_avg: prediction.teamStats.home.avgPoints || 75,
      away_points_avg: prediction.teamStats.away.avgPoints || 75,
      home_points_allowed_avg: prediction.teamStats.home.avgPointsAllowed || 73,
      away_points_allowed_avg: prediction.teamStats.away.avgPointsAllowed || 73,
      home_win_rate: prediction.teamStats.home.winRate || 0.5,
      away_win_rate: prediction.teamStats.away.winRate || 0.5,
      home_momentum: prediction.teamStats.home.momentum || 0,
      away_momentum: prediction.teamStats.away.momentum || 0,
      home_off_rating: prediction.teamStats.home.offensiveRating || 100,
      away_off_rating: prediction.teamStats.away.offensiveRating || 100,
      home_def_rating: prediction.teamStats.home.defensiveRating || 100,
      away_def_rating: prediction.teamStats.away.defensiveRating || 100,
    };

    // Add sport-specific stats
    if (sport === 'football') {
      predictionFeatures = {
        ...predictionFeatures,
        home_rushing_yards: prediction.teamStats.home.rushingYardsPerGame || 150,
        away_rushing_yards: prediction.teamStats.away.rushingYardsPerGame || 150,
        home_passing_yards: prediction.teamStats.home.passingYardsPerGame || 250,
        away_passing_yards: prediction.teamStats.away.passingYardsPerGame || 250,
        home_third_down_pct: prediction.teamStats.home.thirdDownPct || 40,
        away_third_down_pct: prediction.teamStats.away.thirdDownPct || 40,
        home_red_zone_pct: prediction.teamStats.home.redZonePct || 75,
        away_red_zone_pct: prediction.teamStats.away.redZonePct || 75,
        home_turnovers: prediction.teamStats.home.turnoversPerGame || 1.5,
        away_turnovers: prediction.teamStats.away.turnoversPerGame || 1.5,
        // Actual game stats
        actual_home_rushing_yards: actualStats.home_rushing_yards || 0,
        actual_away_rushing_yards: actualStats.away_rushing_yards || 0,
        actual_home_passing_yards: actualStats.home_passing_yards || 0,
        actual_away_passing_yards: actualStats.away_passing_yards || 0,
        actual_home_turnovers: actualStats.home_turnovers || 0,
        actual_away_turnovers: actualStats.away_turnovers || 0,
      };
    } else {
      // Basketball stats
      predictionFeatures = {
        ...predictionFeatures,
        home_fg_pct: actualStats.home_fg_pct || prediction.teamStats.home.fieldGoalPct || 45,
        away_fg_pct: actualStats.away_fg_pct || prediction.teamStats.away.fieldGoalPct || 45,
        home_3p_pct: actualStats.home_3p_pct || prediction.teamStats.home.threePointPct || 35,
        away_3p_pct: actualStats.away_3p_pct || prediction.teamStats.away.threePointPct || 35,
        home_opp_fg_pct: prediction.teamStats.home.oppFieldGoalPct || 45,
        away_opp_fg_pct: prediction.teamStats.away.oppFieldGoalPct || 45,
        home_opp_3p_pct: prediction.teamStats.home.oppThreePointPct || 35,
        away_opp_3p_pct: prediction.teamStats.away.oppThreePointPct || 35,
        home_steals_avg: prediction.teamStats.home.stealsPerGame || 7,
        away_steals_avg: prediction.teamStats.away.stealsPerGame || 7,
        home_blocks_avg: prediction.teamStats.home.blocksPerGame || 3,
        away_blocks_avg: prediction.teamStats.away.blocksPerGame || 3,
        // Actual game stats
        actual_home_fg_pct: actualStats.home_fg_pct || 0,
        actual_away_fg_pct: actualStats.away_fg_pct || 0,
        actual_home_3p_pct: actualStats.home_3p_pct || 0,
        actual_away_3p_pct: actualStats.away_3p_pct || 0,
        actual_home_rebounds: actualStats.home_rebounds || 0,
        actual_away_rebounds: actualStats.away_rebounds || 0,
        actual_home_assists: actualStats.home_assists || 0,
        actual_away_assists: actualStats.away_assists || 0,
      };
    }

    // Submit to backend
    const response = await fetch(`${XGBOOST_API_URL}/api/model/collect-result`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game_id: prediction.gameId,
        home_team: prediction.homeTeam,
        away_team: prediction.awayTeam,
        game_time: prediction.gameTime,
        prediction_features: predictionFeatures,
        actual_spread: actualSpread,
        actual_total: actualTotal,
        actual_winner: actualWinner,
        predicted_spread: prediction.predictions.spread.pick,
        predicted_total: prediction.predictions.overUnder.pick,
        predicted_winner: prediction.predictions.moneyline.pick,
        spread_confidence: prediction.predictions.spread.confidence,
        total_confidence: prediction.predictions.overUnder.confidence,
        moneyline_confidence: prediction.predictions.moneyline.confidence,
      }),
    });

    if (response.ok) {
      // eslint-disable-next-line no-console
      console.log(
        `✓ Result submitted for training: ${prediction.awayTeam} @ ${prediction.homeTeam}`,
      );

      // Mark as collected
      localStorage.setItem(collectedKey, 'true');
    } else {
      // eslint-disable-next-line no-console
      console.warn(`Failed to submit result: ${response.status}`);
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn(`Error checking game ${prediction.gameId}:`, error);
  }
};

/**
 * Fetch actual game result from API
 */
const fetchGameResult = async (prediction: SavedPrediction): Promise<CompletedGame | null> => {
  try {
    // Use backend endpoint to check game result
    const sport = prediction.sport || 'basketball';
    const response = await fetch(`${XGBOOST_API_URL}/api/check-game-result`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameId: prediction.gameId,
        homeTeam: prediction.homeTeam,
        awayTeam: prediction.awayTeam,
        gameTime: prediction.gameTime,
        sport,
      }),
    });

    if (!response.ok) {
      // eslint-disable-next-line no-console
      console.warn(`Failed to check game result: ${response.status}`);
      return null;
    }

    const result = await response.json();

    if (result.completed && result.homeScore !== undefined && result.awayScore !== undefined) {
      return {
        gameId: prediction.gameId,
        homeScore: result.homeScore,
        awayScore: result.awayScore,
        completed: true,
      };
    }

    return null;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn('Error fetching game result:', error);
    return null;
  }
};

/**
 * Get model statistics from backend
 */
export const getModelStats = async () => {
  try {
    const response = await fetch(`${XGBOOST_API_URL}/api/model/stats`);
    if (response.ok) {
      return await response.json();
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn('Error getting model stats:', error);
  }
  return null;
};

/**
 * Manually trigger model retraining (admin function)
 */
export const triggerRetraining = async () => {
  try {
    const response = await fetch(`${XGBOOST_API_URL}/api/model/trigger-retrain`, {
      method: 'POST',
    });

    if (response.ok) {
      const result = await response.json();
      // eslint-disable-next-line no-console
      console.log('✓ Models retrained:', result);
      return result;
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error triggering retraining:', error);
  }
  return null;
};
