/**
 * Bet Hedging Utility for NCAA Basketball
 * Identifies hedging opportunities to lock in profit or minimize risk
 */

export interface HedgeOpportunity {
  originalBet: {
    type: 'spread' | 'moneyline' | 'overUnder';
    pick: string;
    odds: number;
    stake: number;
    potentialPayout: number;
  };
  hedgeBet: {
    type: 'spread' | 'moneyline' | 'overUnder';
    pick: string;
    odds: number;
    recommendedStake: number;
    potentialPayout: number;
  };
  outcome: {
    guaranteedProfit?: number;
    minimumProfit: number;
    maximumProfit: number;
    riskReduction: number;
  };
  game: string;
  recommendation: string;
}

/**
 * Convert American odds to decimal odds
 */
export const americanToDecimal = (americanOdds: number): number => {
  if (americanOdds > 0) {
    return americanOdds / 100 + 1;
  }
  return 100 / Math.abs(americanOdds) + 1;
};

/**
 * Convert decimal odds to American odds
 */
export const decimalToAmerican = (decimalOdds: number): number => {
  if (decimalOdds >= 2) {
    return Math.round((decimalOdds - 1) * 100);
  }
  return Math.round(-100 / (decimalOdds - 1));
};

/**
 * Calculate implied probability from odds
 */
export const calculateImpliedProbability = (americanOdds: number): number => {
  const decimal = americanToDecimal(americanOdds);
  return (1 / decimal) * 100;
};

/**
 * Calculate optimal hedge bet size for guaranteed profit
 */
export const calculateHedgeStake = (
  originalStake: number,
  originalOdds: number,
  hedgeOdds: number,
): number => {
  const originalDecimal = americanToDecimal(originalOdds);
  const hedgeDecimal = americanToDecimal(hedgeOdds);

  const originalPayout = originalStake * originalDecimal;

  // Calculate stake needed to hedge
  const hedgeStake = originalPayout / hedgeDecimal;

  return hedgeStake;
};

/**
 * Calculate potential profit scenarios
 */
export const calculateProfitScenarios = (
  originalStake: number,
  originalOdds: number,
  hedgeStake: number,
  hedgeOdds: number,
): { originalWins: number; hedgeWins: number; guaranteed: number } => {
  const originalDecimal = americanToDecimal(originalOdds);
  const hedgeDecimal = americanToDecimal(hedgeOdds);

  const originalPayout = originalStake * originalDecimal;
  const hedgePayout = hedgeStake * hedgeDecimal;

  // If original bet wins
  const originalWins = originalPayout - originalStake - hedgeStake;

  // If hedge bet wins
  const hedgeWins = hedgePayout - hedgeStake - originalStake;

  // Guaranteed profit (minimum of both scenarios)
  const guaranteed = Math.min(originalWins, hedgeWins);

  return { originalWins, hedgeWins, guaranteed };
};

/**
 * Find hedging opportunities for a game
 */
export const findHedgeOpportunities = (
  game: {
    homeTeam: string;
    awayTeam: string;
    homeOdds?: number;
    awayOdds?: number;
    spreadHome?: number;
    spreadAway?: number;
    overUnder?: number;
  },
  originalBet: {
    type: 'spread' | 'moneyline' | 'overUnder';
    pick: string;
    odds: number;
    stake: number;
  },
): HedgeOpportunity | null => {
  const { type, pick, odds, stake } = originalBet;

  // Calculate original potential payout
  const originalDecimal = americanToDecimal(odds);
  const originalPayout = stake * originalDecimal;

  let hedgeBet: HedgeOpportunity['hedgeBet'] | null = null;

  // Find opposing bet based on original bet type
  if (type === 'moneyline') {
    // Hedge with opposite team moneyline
    const opposingTeam = pick === game.homeTeam ? game.awayTeam : game.homeTeam;
    const opposingOdds = pick === game.homeTeam ? game.awayOdds : game.homeOdds;

    if (opposingOdds) {
      const hedgeStake = calculateHedgeStake(stake, odds, opposingOdds);
      const hedgeDecimal = americanToDecimal(opposingOdds);
      const hedgePayout = hedgeStake * hedgeDecimal;

      hedgeBet = {
        type: 'moneyline',
        pick: opposingTeam,
        odds: opposingOdds,
        recommendedStake: hedgeStake,
        potentialPayout: hedgePayout,
      };
    }
  } else if (type === 'spread') {
    // Hedge with opposite spread
    const isHomeBet = pick.includes(game.homeTeam);
    const opposingTeam = isHomeBet ? game.awayTeam : game.homeTeam;
    const opposingSpread = isHomeBet ? game.spreadAway : game.spreadHome;

    if (opposingSpread !== undefined) {
      // Assuming standard -110 odds for spreads
      const opposingOdds = -110;
      const hedgeStake = calculateHedgeStake(stake, odds, opposingOdds);
      const hedgeDecimal = americanToDecimal(opposingOdds);
      const hedgePayout = hedgeStake * hedgeDecimal;

      hedgeBet = {
        type: 'spread',
        pick: `${opposingTeam} ${opposingSpread > 0 ? '+' : ''}${opposingSpread}`,
        odds: opposingOdds,
        recommendedStake: hedgeStake,
        potentialPayout: hedgePayout,
      };
    }
  } else if (type === 'overUnder') {
    // Hedge with opposite O/U
    const isOver = pick.toLowerCase().includes('over');
    const opposingPick = isOver ? 'Under' : 'Over';

    if (game.overUnder) {
      // Assuming standard -110 odds for O/U
      const opposingOdds = -110;
      const hedgeStake = calculateHedgeStake(stake, odds, opposingOdds);
      const hedgeDecimal = americanToDecimal(opposingOdds);
      const hedgePayout = hedgeStake * hedgeDecimal;

      hedgeBet = {
        type: 'overUnder',
        pick: `${opposingPick} ${game.overUnder}`,
        odds: opposingOdds,
        recommendedStake: hedgeStake,
        potentialPayout: hedgePayout,
      };
    }
  }

  if (!hedgeBet) {
    return null;
  }

  // Calculate profit scenarios
  const scenarios = calculateProfitScenarios(stake, odds, hedgeBet.recommendedStake, hedgeBet.odds);

  // Determine if hedging is profitable
  const totalRisk = stake + hedgeBet.recommendedStake;
  const guaranteedProfit = scenarios.guaranteed > 0 ? scenarios.guaranteed : undefined;
  const riskReduction = ((stake - totalRisk) / stake) * 100;

  // Generate recommendation
  let recommendation = '';
  if (guaranteedProfit && guaranteedProfit > 0) {
    const roi = (guaranteedProfit / totalRisk) * 100;
    recommendation = `✅ HEDGE RECOMMENDED: Lock in guaranteed profit of $${guaranteedProfit.toFixed(2)} (${roi.toFixed(1)}% ROI)`;
  } else if (scenarios.hedgeWins > 0 && scenarios.originalWins > 0) {
    recommendation = `⚖️ PARTIAL HEDGE: Profit either way - $${scenarios.originalWins.toFixed(2)} if original wins, $${scenarios.hedgeWins.toFixed(2)} if hedge wins`;
  } else if (scenarios.guaranteed > scenarios.originalWins * -0.5) {
    recommendation = `🛡️ RISK REDUCTION: Hedge to minimize potential loss to $${Math.abs(scenarios.guaranteed).toFixed(2)}`;
  } else {
    recommendation = `❌ NOT RECOMMENDED: Hedging reduces expected value. Let original bet ride.`;
  }

  return {
    originalBet: {
      type,
      pick,
      odds,
      stake,
      potentialPayout: originalPayout,
    },
    hedgeBet,
    outcome: {
      guaranteedProfit,
      minimumProfit: scenarios.guaranteed,
      maximumProfit: Math.max(scenarios.originalWins, scenarios.hedgeWins),
      riskReduction,
    },
    game: `${game.awayTeam} @ ${game.homeTeam}`,
    recommendation,
  };
};

/**
 * Calculate arbitrage opportunity (risk-free profit)
 */
export const calculateArbitrage = (
  game: {
    homeTeam: string;
    awayTeam: string;
    homeOdds?: number;
    awayOdds?: number;
  },
  totalStake: number,
): {
  isArbitrage: boolean;
  homeStake: number;
  awayStake: number;
  guaranteedProfit: number;
  roi: number;
} | null => {
  if (!game.homeOdds || !game.awayOdds) {
    return null;
  }

  const homeProb = calculateImpliedProbability(game.homeOdds);
  const awayProb = calculateImpliedProbability(game.awayOdds);
  const totalProb = homeProb + awayProb;

  // Arbitrage exists when total implied probability < 100%
  if (totalProb >= 100) {
    return null;
  }

  // Calculate optimal stakes
  const homeDecimal = americanToDecimal(game.homeOdds);
  const awayDecimal = americanToDecimal(game.awayOdds);

  const homeStake = totalStake / (1 + homeDecimal / awayDecimal);
  const awayStake = totalStake - homeStake;

  const homePayout = homeStake * homeDecimal;
  const awayPayout = awayStake * awayDecimal;

  const guaranteedProfit = Math.min(homePayout, awayPayout) - totalStake;
  const roi = (guaranteedProfit / totalStake) * 100;

  return {
    isArbitrage: true,
    homeStake,
    awayStake,
    guaranteedProfit,
    roi,
  };
};

/**
 * Calculate middle opportunity (win both bets)
 */
export const findMiddleOpportunity = (
  game: {
    homeTeam: string;
    awayTeam: string;
    spreadHome?: number;
    spreadAway?: number;
  },
  book1Spread: number,
  book2Spread: number,
): {
  hasMiddle: boolean;
  middleRange: { low: number; high: number } | null;
  recommendation: string;
} => {
  // Check if spreads create a middle (gap between them)
  const spreadDiff = Math.abs(book1Spread - book2Spread);

  if (spreadDiff >= 2) {
    // There's a middle opportunity
    const low = Math.min(Math.abs(book1Spread), Math.abs(book2Spread));
    const high = Math.max(Math.abs(book1Spread), Math.abs(book2Spread));

    return {
      hasMiddle: true,
      middleRange: { low, high },
      recommendation: `🎯 MIDDLE OPPORTUNITY: If ${game.homeTeam} wins by ${low + 1} to ${high - 1} points, BOTH bets win! Bet both sides.`,
    };
  }

  return {
    hasMiddle: false,
    middleRange: null,
    recommendation: 'No middle opportunity available.',
  };
};
