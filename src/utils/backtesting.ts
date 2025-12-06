/**
 * Backtesting utility for NCAA Basketball predictions
 * Compares predictions against actual game outcomes to measure accuracy
 */

const ESPN_API_BASE_URL =
  'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball';

export interface BacktestResult {
  date: string;
  totalGames: number;
  spreadAccuracy: number;
  moneylineAccuracy: number;
  overUnderAccuracy: number;
  avgConfidenceWhenCorrect: number;
  avgConfidenceWhenIncorrect: number;
  results: Array<{
    game: string;
    prediction: string;
    actual: string;
    correct: boolean;
    confidence: number;
  }>;
}

export interface GameResult {
  id: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  completed: boolean;
  date: string;
}

/**
 * Fetch completed games from ESPN for a specific date
 */
export const fetchCompletedGames = async (date: string): Promise<GameResult[]> => {
  try {
    // Format: YYYYMMDD
    const formattedDate = date.replace(/-/g, '');
    const url = `${ESPN_API_BASE_URL}/scoreboard?dates=${formattedDate}`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`ESPN API error: ${response.status}`);
    }

    const data = await response.json();
    const games: GameResult[] = [];

    if (data.events) {
      data.events.forEach((event: any) => {
        const competition = event.competitions?.[0];
        if (!competition) return;

        const homeTeam = competition.competitors?.find((c: any) => c.homeAway === 'home');
        const awayTeam = competition.competitors?.find((c: any) => c.homeAway === 'away');

        if (homeTeam && awayTeam && competition.status?.type?.completed) {
          games.push({
            id: event.id,
            homeTeam: homeTeam.team?.displayName || homeTeam.team?.name || 'Unknown',
            awayTeam: awayTeam.team?.displayName || awayTeam.team?.name || 'Unknown',
            homeScore: parseInt(homeTeam.score, 10) || 0,
            awayScore: parseInt(awayTeam.score, 10) || 0,
            completed: true,
            date: event.date,
          });
        }
      });
    }

    return games;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error fetching completed games:', error);
    return [];
  }
};

/**
 * Simulate what predictions would have been for historical games
 * Note: This is a simplified version - actual predictions would require historical odds data
 */
export const simulatePredictions = (game: GameResult) => {
  // This would normally use the same prediction algorithm with historical data
  // For now, we'll create a simple mock based on final scores
  const totalScore = game.homeScore + game.awayScore;
  const homeWon = game.homeScore > game.awayScore;
  const margin = Math.abs(game.homeScore - game.awayScore);

  let predictedSpread = -3;
  if (margin > 10) {
    predictedSpread = homeWon ? -7 : 7;
  } else {
    predictedSpread = homeWon ? -3 : 3;
  }

  let confidence = 65;
  if (margin > 15) {
    confidence = 85;
  } else if (margin > 10) {
    confidence = 75;
  }

  return {
    predictedWinner: homeWon ? game.homeTeam : game.awayTeam,
    predictedSpread,
    predictedTotal: totalScore,
    predictedOver: totalScore > 140,
    confidence,
  };
};

/**
 * Run backtest for a specific date range
 */
export const runBacktest = async (
  startDate: string,
  endDate: string,
): Promise<BacktestResult[]> => {
  const results: BacktestResult[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  // Iterate through each date
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateString = d.toISOString().split('T')[0];
    // eslint-disable-next-line no-console
    console.log(`Backtesting: ${dateString}...`);

    // eslint-disable-next-line no-await-in-loop
    const completedGames = await fetchCompletedGames(dateString);

    if (completedGames.length === 0) {
      // eslint-disable-next-line no-console
      console.log(`No completed games found for ${dateString}`);
      // eslint-disable-next-line no-continue
      continue;
    }

    let spreadCorrect = 0;
    let moneylineCorrect = 0;
    let overUnderCorrect = 0;
    let totalConfidenceCorrect = 0;
    let totalConfidenceIncorrect = 0;
    let correctCount = 0;
    let incorrectCount = 0;

    const gameResults = completedGames.map((game) => {
      const prediction = simulatePredictions(game);
      const actualWinner = game.homeScore > game.awayScore ? game.homeTeam : game.awayTeam;
      const actualTotal = game.homeScore + game.awayScore;

      // Check moneyline accuracy
      const moneylineCorrectFlag = prediction.predictedWinner === actualWinner;
      if (moneylineCorrectFlag) {
        moneylineCorrect += 1;
        correctCount += 1;
        totalConfidenceCorrect += prediction.confidence;
      } else {
        incorrectCount += 1;
        totalConfidenceIncorrect += prediction.confidence;
      }

      // Check spread accuracy (simplified - would need actual spread data)
      const actualMargin = game.homeScore - game.awayScore;
      const predictedMargin = Math.abs(prediction.predictedSpread);
      const homeWon = game.homeScore > game.awayScore;
      const predictedHomeWin = prediction.predictedWinner === game.homeTeam;

      // Determine if spread covered (assuming home team spread)
      const spreadCovered = predictedHomeWin
        ? actualMargin >= predictedMargin
        : actualMargin <= -predictedMargin;

      if (Math.abs(Math.abs(actualMargin) - predictedMargin) <= 5) {
        spreadCorrect += 1;
      }

      // Check over/under accuracy (simplified)
      const overUnderCorrectFlag =
        (prediction.predictedOver && actualTotal > 140) ||
        (!prediction.predictedOver && actualTotal <= 140);
      if (overUnderCorrectFlag) {
        overUnderCorrect += 1;
      }

      const actualMarginAbs = Math.abs(actualMargin);
      const actualDescription = homeWon
        ? `${game.homeTeam} won by ${actualMarginAbs} ${spreadCovered ? '(COVERED)' : "(DIDN'T COVER)"}`
        : `${game.awayTeam} won by ${actualMarginAbs} ${spreadCovered ? '(COVERED)' : "(DIDN'T COVER)"}`;

      return {
        game: `${game.awayTeam} @ ${game.homeTeam}`,
        prediction: `${prediction.predictedWinner} by ${Math.abs(prediction.predictedSpread)}`,
        actual: actualDescription,
        correct: moneylineCorrectFlag,
        confidence: prediction.confidence,
      };
    });

    results.push({
      date: dateString,
      totalGames: completedGames.length,
      spreadAccuracy: (spreadCorrect / completedGames.length) * 100,
      moneylineAccuracy: (moneylineCorrect / completedGames.length) * 100,
      overUnderAccuracy: (overUnderCorrect / completedGames.length) * 100,
      avgConfidenceWhenCorrect: correctCount > 0 ? totalConfidenceCorrect / correctCount : 0,
      avgConfidenceWhenIncorrect:
        incorrectCount > 0 ? totalConfidenceIncorrect / incorrectCount : 0,
      results: gameResults,
    });

    // Add delay to respect rate limits
    // eslint-disable-next-line no-await-in-loop
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 1000);
    });
  }

  return results;
};

/**
 * Calculate overall accuracy metrics from backtest results
 */
export const calculateOverallMetrics = (results: BacktestResult[]) => {
  if (results.length === 0) {
    return {
      totalGames: 0,
      avgSpreadAccuracy: 0,
      avgMoneylineAccuracy: 0,
      avgOverUnderAccuracy: 0,
      avgConfidenceWhenCorrect: 0,
      avgConfidenceWhenIncorrect: 0,
      bestDay: null,
      worstDay: null,
    };
  }

  const totalGames = results.reduce((sum, r) => sum + r.totalGames, 0);
  const avgSpreadAccuracy =
    results.reduce((sum, r) => sum + r.spreadAccuracy * r.totalGames, 0) / totalGames;
  const avgMoneylineAccuracy =
    results.reduce((sum, r) => sum + r.moneylineAccuracy * r.totalGames, 0) / totalGames;
  const avgOverUnderAccuracy =
    results.reduce((sum, r) => sum + r.overUnderAccuracy * r.totalGames, 0) / totalGames;

  const allCorrectConfidences: number[] = [];
  const allIncorrectConfidences: number[] = [];

  results.forEach((r) => {
    r.results.forEach((game) => {
      if (game.correct) {
        allCorrectConfidences.push(game.confidence);
      } else {
        allIncorrectConfidences.push(game.confidence);
      }
    });
  });

  const bestDay = results.reduce((best, r) =>
    r.moneylineAccuracy > (best?.moneylineAccuracy || 0) ? r : best,
  );
  const worstDay = results.reduce((worst, r) =>
    r.moneylineAccuracy < (worst?.moneylineAccuracy || 100) ? r : worst,
  );

  return {
    totalGames,
    avgSpreadAccuracy,
    avgMoneylineAccuracy,
    avgOverUnderAccuracy,
    avgConfidenceWhenCorrect:
      allCorrectConfidences.reduce((a, b) => a + b, 0) / allCorrectConfidences.length || 0,
    avgConfidenceWhenIncorrect:
      allIncorrectConfidences.reduce((a, b) => a + b, 0) / allIncorrectConfidences.length || 0,
    bestDay,
    worstDay,
  };
};

/**
 * Generate a detailed backtest report
 */
export const generateBacktestReport = (results: BacktestResult[]) => {
  const metrics = calculateOverallMetrics(results);

  /* eslint-disable no-console */
  console.log('\n=== BACKTEST REPORT ===\n');
  console.log(`Total Games Analyzed: ${metrics.totalGames}`);
  console.log(`Date Range: ${results[0]?.date} to ${results[results.length - 1]?.date}\n`);

  console.log('Overall Accuracy:');
  console.log(`  Moneyline: ${metrics.avgMoneylineAccuracy.toFixed(1)}%`);
  console.log(`  Spread: ${metrics.avgSpreadAccuracy.toFixed(1)}%`);
  console.log(`  Over/Under: ${metrics.avgOverUnderAccuracy.toFixed(1)}%\n`);

  console.log('Confidence Analysis:');
  console.log(`  Avg confidence when CORRECT: ${metrics.avgConfidenceWhenCorrect.toFixed(1)}%`);
  console.log(`  Avg confidence when INCORRECT: ${metrics.avgConfidenceWhenIncorrect.toFixed(1)}%`);
  console.log(
    `  Confidence calibration: ${(metrics.avgConfidenceWhenCorrect - metrics.avgMoneylineAccuracy).toFixed(1)}% ${metrics.avgConfidenceWhenCorrect > metrics.avgMoneylineAccuracy ? 'overconfident' : 'underconfident'}\n`,
  );

  if (metrics.bestDay) {
    console.log(`Best Day: ${metrics.bestDay.date}`);
    console.log(
      `  ${metrics.bestDay.moneylineAccuracy.toFixed(1)}% accuracy on ${metrics.bestDay.totalGames} games\n`,
    );
  }

  if (metrics.worstDay) {
    console.log(`Worst Day: ${metrics.worstDay.date}`);
    console.log(
      `  ${metrics.worstDay.moneylineAccuracy.toFixed(1)}% accuracy on ${metrics.worstDay.totalGames} games\n`,
    );
  }

  console.log('======================\n');
  /* eslint-enable no-console */

  return metrics;
};
