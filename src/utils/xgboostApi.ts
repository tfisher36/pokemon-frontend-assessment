/**
 * XGBoost API Integration
 * Connects to Flask backend for enhanced ML predictions
 */

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';

export interface XGBoostPrediction {
  spread_prediction: number;
  total_prediction: number;
  moneyline_prediction: 'home' | 'away';
  moneyline_confidence: number;
  spread_confidence: number;
  total_confidence: number;
  model_used: 'xgboost' | 'rule_based';
  homeTeam?: string;
  awayTeam?: string;
  sport?: string;
}

export interface TeamStats {
  team?: string;
  avgPoints: number;
  avgPointsAllowed: number;
  last5Record: string;
  offensiveRank: number;
  defensiveRank: number;
  fieldGoalPct?: number;
  threePointPct?: number;
  turnoversPerGame?: number;
  rushingYardsPerGame?: number;
  passingYardsPerGame?: number;
  thirdDownPct?: number;
  fourthDownPct?: number;
  redZonePct?: number;
  sacksPerGame?: number;
  totalYardsPerGame?: number;
  timeOfPossession?: number;
  last5AvgPoints?: number;
  last5AvgPointsAllowed?: number;
  last5AvgPassYards?: number;
  last5AvgPassYardsAllowed?: number;
  last5AvgRushYards?: number;
  last5AvgRushYardsAllowed?: number;
  last5ThirdDownPct?: number;
  last5RedZonePct?: number;
}

/**
 * Get XGBoost prediction for a single game
 */
export const getXGBoostPrediction = async (
  homeTeam: string,
  awayTeam: string,
  homeStats: TeamStats,
  awayStats: TeamStats,
  sport: 'basketball' | 'football' = 'basketball',
): Promise<XGBoostPrediction | null> => {
  try {
    const response = await fetch(`${BACKEND_URL}/api/predict/xgboost`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        homeTeam,
        awayTeam,
        homeStats,
        awayStats,
        sport,
      }),
    });

    if (!response.ok) {
      console.error('XGBoost API error:', response.status);
      return null;
    }

    const prediction = await response.json();
    return prediction;
  } catch (error) {
    console.error('Error fetching XGBoost prediction:', error);
    return null;
  }
};

/**
 * Get XGBoost predictions for multiple games (batch)
 */
export const getBatchXGBoostPredictions = async (
  games: Array<{
    homeTeam: string;
    awayTeam: string;
    homeStats: TeamStats;
    awayStats: TeamStats;
    sport?: 'basketball' | 'football';
  }>,
): Promise<XGBoostPrediction[]> => {
  try {
    const response = await fetch(`${BACKEND_URL}/api/predict/batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ games }),
    });

    if (!response.ok) {
      console.error('Batch XGBoost API error:', response.status);
      return [];
    }

    const data = await response.json();
    return data.predictions || [];
  } catch (error) {
    console.error('Error fetching batch XGBoost predictions:', error);
    return [];
  }
};

/**
 * Train XGBoost models with historical game data
 */
export const trainXGBoostModels = async (
  games: Array<{
    homeStats: TeamStats;
    awayStats: TeamStats;
    actual_spread: number;
    actual_total: number;
    home_won: boolean;
    sport?: 'basketball' | 'football';
  }>,
): Promise<boolean> => {
  try {
    const response = await fetch(`${BACKEND_URL}/api/train`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ games }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('Training error:', error);
      return false;
    }

    const result = await response.json();
    console.log('Training result:', result);
    return result.success;
  } catch (error) {
    console.error('Error training XGBoost models:', error);
    return false;
  }
};

/**
 * Get model information and feature importance
 */
export const getModelInfo = async (): Promise<any> => {
  try {
    const response = await fetch(`${BACKEND_URL}/api/model/info`);

    if (!response.ok) {
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error('Error fetching model info:', error);
    return null;
  }
};

/**
 * Check if backend is available
 */
export const checkBackendHealth = async (): Promise<boolean> => {
  try {
    const response = await fetch(`${BACKEND_URL}/api/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(3000), // 3 second timeout
    });
    return response.ok;
  } catch (error) {
    console.warn('Backend not available:', error);
    return false;
  }
};

/**
 * Enhance existing prediction with XGBoost
 * Falls back to original prediction if XGBoost fails
 */
export const enhanceWithXGBoost = async (
  game: any,
  homeStats: TeamStats,
  awayStats: TeamStats,
  originalPrediction: any,
  sport: 'basketball' | 'football' = 'basketball',
): Promise<any> => {
  const xgboostPred = await getXGBoostPrediction(
    game.homeTeam,
    game.awayTeam,
    homeStats,
    awayStats,
    sport,
  );

  if (!xgboostPred) {
    // XGBoost failed, return original
    return originalPrediction;
  }

  // Blend XGBoost with original predictions
  const blendWeight = xgboostPred.model_used === 'xgboost' ? 0.7 : 0.3;

  const enhancedRecommendations = {
    spread: {
      ...originalPrediction.recommendations.spread,
      confidence: Math.round(
        originalPrediction.recommendations.spread.confidence * (1 - blendWeight) +
          xgboostPred.spread_confidence * blendWeight,
      ),
      reasoning: `${originalPrediction.recommendations.spread.reasoning} (Enhanced with ${xgboostPred.model_used === 'xgboost' ? 'XGBoost ML' : 'statistical analysis'})`,
    },
    moneyline: {
      ...originalPrediction.recommendations.moneyline,
      confidence: Math.round(
        originalPrediction.recommendations.moneyline.confidence * (1 - blendWeight) +
          xgboostPred.moneyline_confidence * blendWeight,
      ),
      reasoning: `${originalPrediction.recommendations.moneyline.reasoning} (Enhanced with ${xgboostPred.model_used === 'xgboost' ? 'XGBoost ML' : 'statistical analysis'})`,
    },
    overUnder: {
      ...originalPrediction.recommendations.overUnder,
      confidence: Math.round(
        originalPrediction.recommendations.overUnder.confidence * (1 - blendWeight) +
          xgboostPred.total_confidence * blendWeight,
      ),
      reasoning: `${originalPrediction.recommendations.overUnder.reasoning} (Enhanced with ${xgboostPred.model_used === 'xgboost' ? 'XGBoost ML' : 'statistical analysis'})`,
    },
  };

  // Recalculate best bet with enhanced confidences
  const bets = [
    { type: 'spread' as const, ...enhancedRecommendations.spread },
    { type: 'moneyline' as const, ...enhancedRecommendations.moneyline },
    { type: 'overUnder' as const, ...enhancedRecommendations.overUnder },
  ];
  const enhancedBestBet = bets.reduce((best, current) =>
    current.confidence > best.confidence ? current : best,
  );

  return {
    ...originalPrediction,
    recommendations: enhancedRecommendations,
    bestBet: enhancedBestBet,
    xgboost: {
      enabled: true,
      model_used: xgboostPred.model_used,
      spread_prediction: xgboostPred.spread_prediction,
      total_prediction: xgboostPred.total_prediction,
      moneyline_prediction: xgboostPred.moneyline_prediction,
    },
  };
};
