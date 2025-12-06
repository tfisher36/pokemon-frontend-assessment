/**
 * Prediction Storage and Tracking System
 * Saves predictions before games start, then compares with actual results
 */

export interface SavedPrediction {
  gameId: string;
  timestamp: string;
  gameTime: string;
  homeTeam: string;
  awayTeam: string;
  sport?: string; // 'basketball' or 'football'
  predictions: {
    spread: {
      pick: string;
      confidence: number;
      reasoning: string;
    };
    moneyline: {
      pick: string;
      confidence: number;
      reasoning: string;
    };
    overUnder: {
      pick: string;
      confidence: number;
      reasoning: string;
    };
    bestBet: {
      type: string;
      pick: string;
      confidence: number;
      reasoning: string;
    };
  };
  teamStats: {
    home: any;
    away: any;
  };
  odds: {
    homeOdds?: number;
    awayOdds?: number;
    spreadHome?: number;
    spreadAway?: number;
    overUnder?: number;
  };
}

export interface PredictionResult {
  savedPrediction: SavedPrediction;
  actualResult: {
    homeScore: number;
    awayScore: number;
    winner: string;
    margin: number;
    totalPoints: number;
    completed: boolean;
  };
  accuracy: {
    spread: {
      predicted: string;
      actual: string;
      correct: boolean;
      confidence: number;
    };
    moneyline: {
      predicted: string;
      actual: string;
      correct: boolean;
      confidence: number;
    };
    overUnder: {
      predicted: string;
      actual: string;
      correct: boolean;
      confidence: number;
    };
    bestBet: {
      correct: boolean;
      confidence: number;
    };
  };
}

const STORAGE_KEY = 'ncaa_saved_predictions';
const RESULTS_KEY = 'ncaa_prediction_results';
const FAILED_CHECKS_KEY = 'ncaa_failed_checks';

/**
 * Track failed game result checks to avoid infinite loops
 */
interface FailedCheck {
  gameId: string;
  attempts: number;
  lastAttempt: string;
}

/**
 * Save a prediction before game starts
 */
export const savePrediction = (prediction: SavedPrediction): void => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const predictions: SavedPrediction[] = stored ? JSON.parse(stored) : [];

    // Check if prediction already exists
    const existingIndex = predictions.findIndex((p) => p.gameId === prediction.gameId);

    if (existingIndex >= 0) {
      // Update existing prediction
      predictions[existingIndex] = prediction;
    } else {
      // Add new prediction
      predictions.push(prediction);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(predictions));
    // eslint-disable-next-line no-console
    console.log(`✅ Saved prediction for ${prediction.awayTeam} @ ${prediction.homeTeam}`);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error saving prediction:', error);
  }
};

/**
 * Get all saved predictions
 */
export const getSavedPredictions = (): SavedPrediction[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error loading predictions:', error);
    return [];
  }
};

/**
 * Get predictions for games that should have completed
 */
export const getPendingPredictions = (): SavedPrediction[] => {
  const predictions = getSavedPredictions();
  const now = new Date();
  const failedChecks = getFailedChecks();

  return predictions.filter((pred) => {
    const gameTime = new Date(pred.gameTime);
    // Game should have finished (more than 3 hours after start time)
    const timeSinceStart = now.getTime() - gameTime.getTime();
    const threeHours = 3 * 60 * 60 * 1000;
    const sevenDays = 7 * 24 * 60 * 60 * 1000;

    // Don't check games older than 7 days
    if (timeSinceStart > sevenDays) {
      return false;
    }

    // Don't check games that have failed too many times (max 5 attempts)
    const failedCheck = failedChecks.find((fc) => fc.gameId === pred.gameId);
    if (failedCheck && failedCheck.attempts >= 5) {
      return false;
    }

    // Don't check again within 1 hour of last failed attempt
    if (failedCheck) {
      const lastAttemptTime = new Date(failedCheck.lastAttempt).getTime();
      const oneHour = 60 * 60 * 1000;
      if (now.getTime() - lastAttemptTime < oneHour) {
        return false;
      }
    }

    return timeSinceStart > threeHours;
  });
};

/**
 * Get failed check attempts
 */
const getFailedChecks = (): FailedCheck[] => {
  try {
    const stored = localStorage.getItem(FAILED_CHECKS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    return [];
  }
};

/**
 * Record a failed check attempt
 */
const recordFailedCheck = (gameId: string): void => {
  const failedChecks = getFailedChecks();
  const existingIndex = failedChecks.findIndex((fc) => fc.gameId === gameId);

  if (existingIndex >= 0) {
    failedChecks[existingIndex].attempts += 1;
    failedChecks[existingIndex].lastAttempt = new Date().toISOString();
  } else {
    failedChecks.push({
      gameId,
      attempts: 1,
      lastAttempt: new Date().toISOString(),
    });
  }

  localStorage.setItem(FAILED_CHECKS_KEY, JSON.stringify(failedChecks));
};

/**
 * Fetch actual game result from ESPN
 */
export const fetchGameResult = async (
  gameId: string,
  prediction?: SavedPrediction,
): Promise<{
  homeScore: number;
  awayScore: number;
  completed: boolean;
} | null> => {
  try {
    // If we have the prediction with game time, use that date specifically
    const today = new Date();
    const dates = [];

    if (prediction?.gameTime) {
      // Add the specific game date
      const gameDate = new Date(prediction.gameTime);
      dates.push(gameDate.toISOString().split('T')[0].replace(/-/g, ''));

      // Also check the day before and after in case of timezone issues
      const dayBefore = new Date(gameDate);
      dayBefore.setDate(dayBefore.getDate() - 1);
      dates.unshift(dayBefore.toISOString().split('T')[0].replace(/-/g, ''));

      const dayAfter = new Date(gameDate);
      dayAfter.setDate(dayAfter.getDate() + 1);
      dates.push(dayAfter.toISOString().split('T')[0].replace(/-/g, ''));
    } else {
      // Check last 7 days
      for (let i = 0; i < 7; i += 1) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        dates.push(date.toISOString().split('T')[0].replace(/-/g, ''));
      }
    }

    // eslint-disable-next-line no-console
    console.log(`Searching for game ${gameId} on dates: ${dates.join(', ')}`);
    if (prediction) {
      // eslint-disable-next-line no-console
      console.log(
        `  Looking for: ${prediction.awayTeam} @ ${prediction.homeTeam} (${prediction.gameTime})`,
      );
    }

    // eslint-disable-next-line no-restricted-syntax
    for (const date of dates) {
      const url = `https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?dates=${date}&limit=300`;
      // eslint-disable-next-line no-await-in-loop
      const response = await fetch(url);

      if (response.ok) {
        // eslint-disable-next-line no-await-in-loop
        const data = await response.json();

        if (data.events) {
          // eslint-disable-next-line no-console
          console.log(`  Checking ${data.events.length} games on ${date}`);

          // Try exact ID match first
          let event = data.events.find((e: any) => e.id === gameId);

          // If not found and we have prediction info, try matching by team names
          if (!event && prediction) {
            // Try different variations of team name matching
            event = data.events.find((e: any) => {
              const competition = e.competitions?.[0];
              const homeTeam = competition?.competitors?.find((c: any) => c.homeAway === 'home');
              const awayTeam = competition?.competitors?.find((c: any) => c.homeAway === 'away');

              const homeDisplayName = homeTeam?.team?.displayName || '';
              const homeName = homeTeam?.team?.name || '';
              const homeShortName = homeTeam?.team?.shortDisplayName || '';
              const awayDisplayName = awayTeam?.team?.displayName || '';
              const awayName = awayTeam?.team?.name || '';
              const awayShortName = awayTeam?.team?.shortDisplayName || '';

              // Try exact matches first
              const homeExactMatch =
                homeDisplayName === prediction.homeTeam || homeName === prediction.homeTeam;
              const awayExactMatch =
                awayDisplayName === prediction.awayTeam || awayName === prediction.awayTeam;

              if (homeExactMatch && awayExactMatch) {
                return true;
              }

              // Try fuzzy matching (contains)
              const homePartialMatch =
                homeDisplayName.includes(prediction.homeTeam) ||
                prediction.homeTeam.includes(homeDisplayName) ||
                homeShortName.includes(prediction.homeTeam) ||
                prediction.homeTeam.includes(homeShortName);

              const awayPartialMatch =
                awayDisplayName.includes(prediction.awayTeam) ||
                prediction.awayTeam.includes(awayDisplayName) ||
                awayShortName.includes(prediction.awayTeam) ||
                prediction.awayTeam.includes(awayShortName);

              return homePartialMatch && awayPartialMatch;
            });

            if (event) {
              // eslint-disable-next-line no-console
              console.log(
                `✓ Found game by team name match: ${prediction.awayTeam} @ ${prediction.homeTeam}`,
              );
            }
          }

          if (event) {
            const competition = event.competitions?.[0];
            const status = competition?.status?.type;

            // eslint-disable-next-line no-console
            console.log(`  Game status: ${status?.state} (completed: ${status?.completed})`);

            if (status?.completed) {
              const homeTeam = competition.competitors?.find((c: any) => c.homeAway === 'home');
              const awayTeam = competition.competitors?.find((c: any) => c.homeAway === 'away');

              // eslint-disable-next-line no-console
              console.log(
                `✓ Game completed: ${awayTeam?.team?.displayName} ${awayTeam?.score} @ ${homeTeam?.team?.displayName} ${homeTeam?.score}`,
              );

              return {
                homeScore: parseInt(homeTeam?.score, 10) || 0,
                awayScore: parseInt(awayTeam?.score, 10) || 0,
                completed: true,
              };
            }
            // Game found but not completed
            // eslint-disable-next-line no-console
            console.log(`⏳ Game not completed yet or not found`);
            return null;
          }
        }
      }
      // Small delay between requests
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 500);
      });
    }

    // eslint-disable-next-line no-console
    console.log(`❌ Game ${gameId} not found in any date`);
    return null;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error fetching game result:', error);
    return null;
  }
};

/**
 * Compare prediction with actual result
 */
export const comparePredictionWithResult = (
  prediction: SavedPrediction,
  actualResult: { homeScore: number; awayScore: number; completed: boolean },
): PredictionResult => {
  const { homeScore, awayScore } = actualResult;
  const winner = homeScore > awayScore ? prediction.homeTeam : prediction.awayTeam;
  const margin = Math.abs(homeScore - awayScore);
  const totalPoints = homeScore + awayScore;

  // Check moneyline accuracy
  const moneylineCorrect = prediction.predictions.moneyline.pick === winner;

  // Check spread accuracy
  let spreadCorrect = false;
  let spreadActualText = '';
  const spreadPick = prediction.predictions.spread.pick;
  if (spreadPick.includes(prediction.homeTeam)) {
    // Picked home team to cover
    const coverMargin = homeScore - awayScore;
    const spread = prediction.odds.spreadHome || 0;
    spreadCorrect = coverMargin + spread > 0;
    spreadActualText = `${winner} by ${margin} - ${spreadCorrect ? 'COVERED' : "DIDN'T COVER"} (needed ${spread > 0 ? 'to win by more than' : 'to lose by less than'} ${Math.abs(spread)} pts)`;
  } else {
    // Picked away team to cover
    const coverMargin = awayScore - homeScore;
    const spread = prediction.odds.spreadAway || 0;
    spreadCorrect = coverMargin + spread > 0;
    spreadActualText = `${winner} by ${margin} - ${spreadCorrect ? 'COVERED' : "DIDN'T COVER"} (needed ${spread > 0 ? 'to win by more than' : 'to lose by less than'} ${Math.abs(spread)} pts)`;
  }

  // Check over/under accuracy
  const ouPick = prediction.predictions.overUnder.pick;
  const ouLine = prediction.odds.overUnder || 140;
  const overUnderCorrect = ouPick.toLowerCase().includes('over')
    ? totalPoints > ouLine
    : totalPoints < ouLine;

  // Check best bet accuracy
  let bestBetCorrect = false;
  const bestBetType = prediction.predictions.bestBet.type;
  if (bestBetType === 'moneyline') {
    bestBetCorrect = moneylineCorrect;
  } else if (bestBetType === 'spread') {
    bestBetCorrect = spreadCorrect;
  } else if (bestBetType === 'overUnder') {
    bestBetCorrect = overUnderCorrect;
  }

  return {
    savedPrediction: prediction,
    actualResult: {
      homeScore,
      awayScore,
      winner,
      margin,
      totalPoints,
      completed: actualResult.completed,
    },
    accuracy: {
      spread: {
        predicted: spreadPick,
        actual: spreadActualText,
        correct: spreadCorrect,
        confidence: prediction.predictions.spread.confidence,
      },
      moneyline: {
        predicted: prediction.predictions.moneyline.pick,
        actual: winner,
        correct: moneylineCorrect,
        confidence: prediction.predictions.moneyline.confidence,
      },
      overUnder: {
        predicted: ouPick,
        actual: `Total: ${totalPoints}`,
        correct: overUnderCorrect,
        confidence: prediction.predictions.overUnder.confidence,
      },
      bestBet: {
        correct: bestBetCorrect,
        confidence: prediction.predictions.bestBet.confidence,
      },
    },
  };
};

/**
 * Process pending predictions and save results
 */
export const processPendingPredictions = async (): Promise<{
  processed: number;
  newResults: PredictionResult[];
}> => {
  const pending = getPendingPredictions();
  const newResults: PredictionResult[] = [];
  const existingResults = getStoredResults();

  // Limit to checking 10 games at a time to avoid long loops
  const toCheck = pending.slice(0, 10);

  if (toCheck.length === 0) {
    // eslint-disable-next-line no-console
    console.log('No pending predictions to check.');
    return { processed: 0, newResults: [] };
  }

  // eslint-disable-next-line no-console
  console.log(`Checking ${toCheck.length} pending predictions...`);

  // eslint-disable-next-line no-restricted-syntax
  for (const prediction of toCheck) {
    // Skip if already processed
    if (existingResults.find((r) => r.savedPrediction.gameId === prediction.gameId)) {
      // eslint-disable-next-line no-continue
      continue;
    }

    // eslint-disable-next-line no-console
    console.log(`Checking result for ${prediction.awayTeam} @ ${prediction.homeTeam}...`);

    // eslint-disable-next-line no-await-in-loop
    const result = await fetchGameResult(prediction.gameId, prediction);

    if (result?.completed) {
      const comparison = comparePredictionWithResult(prediction, result);
      newResults.push(comparison);

      // Save result
      existingResults.push(comparison);
      localStorage.setItem(RESULTS_KEY, JSON.stringify(existingResults));

      // eslint-disable-next-line no-console
      console.log(
        `✅ ${comparison.accuracy.moneyline.correct ? 'CORRECT' : 'INCORRECT'}: ${comparison.accuracy.moneyline.predicted}`,
      );
    } else {
      // Record failed check to avoid checking again too soon
      recordFailedCheck(prediction.gameId);
      // eslint-disable-next-line no-console
      console.log(`⏳ Game not completed yet or not found`);
    }

    // Delay between requests
    // eslint-disable-next-line no-await-in-loop
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 1000);
    });
  }

  // eslint-disable-next-line no-console
  console.log(`Finished checking. Processed ${newResults.length} new results.`);

  return {
    processed: newResults.length,
    newResults,
  };
};

/**
 * Get stored prediction results
 */
export const getStoredResults = (): PredictionResult[] => {
  try {
    const stored = localStorage.getItem(RESULTS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error loading results:', error);
    return [];
  }
};

/**
 * Calculate accuracy metrics from stored results
 */
export const calculateAccuracyMetrics = (results: PredictionResult[]) => {
  if (results.length === 0) {
    return {
      totalGames: 0,
      moneylineAccuracy: 0,
      spreadAccuracy: 0,
      overUnderAccuracy: 0,
      bestBetAccuracy: 0,
      avgConfidenceCorrect: 0,
      avgConfidenceIncorrect: 0,
      highConfidenceAccuracy: 0,
    };
  }

  let moneylineCorrect = 0;
  let spreadCorrect = 0;
  let overUnderCorrect = 0;
  let bestBetCorrect = 0;
  let totalConfidenceCorrect = 0;
  let totalConfidenceIncorrect = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let highConfidenceCorrect = 0;
  let highConfidenceTotal = 0;

  results.forEach((result) => {
    // Moneyline
    if (result.accuracy.moneyline.correct) {
      moneylineCorrect += 1;
      correctCount += 1;
      totalConfidenceCorrect += result.accuracy.moneyline.confidence;
    } else {
      incorrectCount += 1;
      totalConfidenceIncorrect += result.accuracy.moneyline.confidence;
    }

    // Spread
    if (result.accuracy.spread.correct) {
      spreadCorrect += 1;
    }

    // Over/Under
    if (result.accuracy.overUnder.correct) {
      overUnderCorrect += 1;
    }

    // Best Bet
    if (result.accuracy.bestBet.correct) {
      bestBetCorrect += 1;
    }

    // High confidence (>75%)
    if (result.accuracy.bestBet.confidence > 75) {
      highConfidenceTotal += 1;
      if (result.accuracy.bestBet.correct) {
        highConfidenceCorrect += 1;
      }
    }
  });

  return {
    totalGames: results.length,
    moneylineAccuracy: (moneylineCorrect / results.length) * 100,
    spreadAccuracy: (spreadCorrect / results.length) * 100,
    overUnderAccuracy: (overUnderCorrect / results.length) * 100,
    bestBetAccuracy: (bestBetCorrect / results.length) * 100,
    avgConfidenceCorrect: correctCount > 0 ? totalConfidenceCorrect / correctCount : 0,
    avgConfidenceIncorrect: incorrectCount > 0 ? totalConfidenceIncorrect / incorrectCount : 0,
    highConfidenceAccuracy:
      highConfidenceTotal > 0 ? (highConfidenceCorrect / highConfidenceTotal) * 100 : 0,
  };
};

/**
 * Clear old predictions (older than 7 days)
 */
export const clearOldPredictions = (): void => {
  const predictions = getSavedPredictions();
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const filtered = predictions.filter((pred) => {
    const gameTime = new Date(pred.gameTime);
    return gameTime > sevenDaysAgo;
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));

  // Also clear old results
  const results = getStoredResults();
  const filteredResults = results.filter((res) => {
    const gameTime = new Date(res.savedPrediction.gameTime);
    return gameTime > sevenDaysAgo;
  });

  localStorage.setItem(RESULTS_KEY, JSON.stringify(filteredResults));

  // Clear old failed checks
  const failedChecks = getFailedChecks();
  const filteredFailedChecks = failedChecks.filter((fc) => {
    const lastAttempt = new Date(fc.lastAttempt);
    return lastAttempt > sevenDaysAgo;
  });

  localStorage.setItem(FAILED_CHECKS_KEY, JSON.stringify(filteredFailedChecks));
};

/**
 * Clear all failed checks to retry fetching results
 */
export const clearFailedChecks = (): void => {
  localStorage.removeItem(FAILED_CHECKS_KEY);
  // eslint-disable-next-line no-console
  console.log('Cleared all failed check attempts. Will retry fetching results.');
};
