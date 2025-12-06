/**
 * Bet Tracking System
 * Track actual bets placed with odds, amounts, and outcomes
 */

export type BetType = 'moneyline' | 'spread' | 'overUnder' | 'parlay';
export type BetStatus = 'pending' | 'won' | 'lost' | 'push';

export interface SingleBet {
  id: string;
  type: 'single';
  betType: Exclude<BetType, 'parlay'>;
  gameId?: string;
  game: string; // e.g., "Duke @ UNC"
  pick: string;
  odds: number; // American odds (e.g., -110, +150)
  stake: number;
  dateTime: string;
  gameTime?: string;
  status: BetStatus;
  result?: {
    finalScore?: string;
    won: boolean;
    payout: number;
    profit: number;
  };
  notes?: string;
  predictionConfidence?: number; // Link to prediction if available
}

export interface ParlayLeg {
  game: string;
  betType: Exclude<BetType, 'parlay'>;
  pick: string;
  odds: number;
  result?: boolean; // true = won, false = lost
}

export interface ParlayBet {
  id: string;
  type: 'parlay';
  legs: ParlayLeg[];
  totalOdds: number; // Combined American odds
  stake: number;
  dateTime: string;
  status: BetStatus;
  result?: {
    legsWon: number;
    legsTotal: number;
    won: boolean;
    payout: number;
    profit: number;
  };
  notes?: string;
}

export type Bet = SingleBet | ParlayBet;

const STORAGE_KEY = 'ncaa_bet_tracker';

/**
 * Generate unique bet ID
 */
const generateBetId = (): string => `bet_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

/**
 * Convert American odds to decimal
 */
export const americanToDecimal = (americanOdds: number): number => {
  if (americanOdds > 0) {
    return americanOdds / 100 + 1;
  }
  return 100 / Math.abs(americanOdds) + 1;
};

/**
 * Calculate payout from American odds
 */
export const calculatePayout = (stake: number, americanOdds: number): number => {
  const decimal = americanToDecimal(americanOdds);
  return stake * decimal;
};

/**
 * Calculate profit from American odds
 */
export const calculateProfit = (stake: number, americanOdds: number): number =>
  calculatePayout(stake, americanOdds) - stake;

/**
 * Calculate combined odds for parlay (American)
 */
export const calculateParlayOdds = (legs: Array<{ odds: number }>): number => {
  // Convert all to decimal, multiply, then convert back to American
  const decimalOdds = legs.map((leg) => americanToDecimal(leg.odds));
  const combinedDecimal = decimalOdds.reduce((acc, odds) => acc * odds, 1);

  // Convert back to American
  if (combinedDecimal >= 2) {
    return Math.round((combinedDecimal - 1) * 100);
  }
  return Math.round(-100 / (combinedDecimal - 1));
};

/**
 * Save a bet
 */
export const saveBet = (bet: Omit<Bet, 'id'>): Bet => {
  const newBet: Bet = {
    ...bet,
    id: generateBetId(),
  } as Bet;

  const bets = getAllBets();
  bets.push(newBet);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bets));

  return newBet;
};

/**
 * Update a bet
 */
export const updateBet = (betId: string, updates: Partial<Bet>): boolean => {
  try {
    const bets = getAllBets();
    const index = bets.findIndex((b) => b.id === betId);

    if (index === -1) return false;

    bets[index] = { ...bets[index], ...updates } as Bet;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bets));
    return true;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error updating bet:', error);
    return false;
  }
};

/**
 * Delete a bet
 */
export const deleteBet = (betId: string): boolean => {
  try {
    const bets = getAllBets();
    const filtered = bets.filter((b) => b.id !== betId);

    if (filtered.length === bets.length) return false;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    return true;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error deleting bet:', error);
    return false;
  }
};

/**
 * Get all bets
 */
export const getAllBets = (): Bet[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error loading bets:', error);
    return [];
  }
};

/**
 * Get pending bets
 */
export const getPendingBets = (): Bet[] => getAllBets().filter((bet) => bet.status === 'pending');

/**
 * Get settled bets
 */
export const getSettledBets = (): Bet[] => getAllBets().filter((bet) => bet.status !== 'pending');

/**
 * Settle a single bet
 */
export const settleSingleBet = (betId: string, won: boolean, finalScore?: string): boolean => {
  const bets = getAllBets();
  const bet = bets.find((b) => b.id === betId) as SingleBet | undefined;

  if (!bet || bet.type !== 'single') return false;

  const payout = won ? calculatePayout(bet.stake, bet.odds) : 0;
  const profit = payout - bet.stake;

  const updates: Partial<SingleBet> = {
    status: won ? 'won' : 'lost',
    result: {
      finalScore,
      won,
      payout,
      profit,
    },
  };

  return updateBet(betId, updates);
};

/**
 * Settle a parlay bet
 */
export const settleParlayBet = (
  betId: string,
  legResults: boolean[], // Array of win/loss for each leg
): boolean => {
  const bets = getAllBets();
  const bet = bets.find((b) => b.id === betId) as ParlayBet | undefined;

  if (!bet || bet.type !== 'parlay') return false;
  if (legResults.length !== bet.legs.length) return false;

  // Update each leg with result
  const updatedLegs = bet.legs.map((leg, index) => ({
    ...leg,
    result: legResults[index],
  }));

  const legsWon = legResults.filter((r) => r).length;
  const allWon = legsWon === bet.legs.length;

  const payout = allWon ? calculatePayout(bet.stake, bet.totalOdds) : 0;
  const profit = payout - bet.stake;

  const updates: Partial<ParlayBet> = {
    legs: updatedLegs,
    status: allWon ? 'won' : 'lost',
    result: {
      legsWon,
      legsTotal: bet.legs.length,
      won: allWon,
      payout,
      profit,
    },
  };

  return updateBet(betId, updates);
};

/**
 * Calculate overall betting statistics
 */
export interface BettingStats {
  totalBets: number;
  pendingBets: number;
  settledBets: number;
  wonBets: number;
  lostBets: number;
  pushBets: number;
  winRate: number;
  totalStaked: number;
  totalReturned: number;
  netProfit: number;
  roi: number;
  avgStake: number;
  avgOdds: number;
  biggestWin: number;
  biggestLoss: number;
  // By bet type
  singleBets: {
    total: number;
    won: number;
    winRate: number;
    profit: number;
  };
  parlayBets: {
    total: number;
    won: number;
    winRate: number;
    profit: number;
  };
  // By specific bet type
  byBetType: {
    moneyline: { total: number; won: number; winRate: number; profit: number };
    spread: { total: number; won: number; winRate: number; profit: number };
    overUnder: { total: number; won: number; winRate: number; profit: number };
  };
}

export const calculateBettingStats = (): BettingStats => {
  const allBets = getAllBets();
  const settledBets = getSettledBets();
  const pendingBets = getPendingBets();

  const wonBets = settledBets.filter((b) => b.status === 'won');
  const lostBets = settledBets.filter((b) => b.status === 'lost');
  const pushBets = settledBets.filter((b) => b.status === 'push');

  const totalStaked = allBets.reduce((sum, bet) => sum + bet.stake, 0);
  const totalReturned = settledBets.reduce((sum, bet) => sum + (bet.result?.payout || 0), 0);
  const netProfit = totalReturned - settledBets.reduce((sum, bet) => sum + bet.stake, 0);

  const singleBets = allBets.filter((b) => b.type === 'single') as SingleBet[];
  const settledSingles = singleBets.filter((b) => b.status !== 'pending');
  const wonSingles = singleBets.filter((b) => b.status === 'won');

  const parlayBets = allBets.filter((b) => b.type === 'parlay') as ParlayBet[];
  const settledParlays = parlayBets.filter((b) => b.status !== 'pending');
  const wonParlays = parlayBets.filter((b) => b.status === 'won');

  // Calculate by bet type
  const byBetType = {
    moneyline: { total: 0, won: 0, winRate: 0, profit: 0 },
    spread: { total: 0, won: 0, winRate: 0, profit: 0 },
    overUnder: { total: 0, won: 0, winRate: 0, profit: 0 },
  };

  settledSingles.forEach((bet) => {
    const type = bet.betType;
    byBetType[type].total += 1;
    if (bet.status === 'won') {
      byBetType[type].won += 1;
    }
    byBetType[type].profit += bet.result?.profit || 0;
  });

  // Calculate win rates
  Object.keys(byBetType).forEach((key) => {
    const type = key as keyof typeof byBetType;
    if (byBetType[type].total > 0) {
      byBetType[type].winRate = (byBetType[type].won / byBetType[type].total) * 100;
    }
  });

  const biggestWin = Math.max(
    ...settledBets.map((b) => b.result?.profit || 0).filter((p) => p > 0),
    0,
  );
  const biggestLoss = Math.min(
    ...settledBets.map((b) => b.result?.profit || 0).filter((p) => p < 0),
    0,
  );

  return {
    totalBets: allBets.length,
    pendingBets: pendingBets.length,
    settledBets: settledBets.length,
    wonBets: wonBets.length,
    lostBets: lostBets.length,
    pushBets: pushBets.length,
    winRate: settledBets.length > 0 ? (wonBets.length / settledBets.length) * 100 : 0,
    totalStaked,
    totalReturned,
    netProfit,
    roi: totalStaked > 0 ? (netProfit / totalStaked) * 100 : 0,
    avgStake: allBets.length > 0 ? totalStaked / allBets.length : 0,
    avgOdds:
      allBets.length > 0
        ? allBets.reduce(
            (sum, bet) => sum + (bet.type === 'single' ? bet.odds : bet.totalOdds),
            0,
          ) / allBets.length
        : 0,
    biggestWin,
    biggestLoss,
    singleBets: {
      total: singleBets.length,
      won: wonSingles.length,
      winRate: settledSingles.length > 0 ? (wonSingles.length / settledSingles.length) * 100 : 0,
      profit: wonSingles.reduce((sum, b) => sum + (b.result?.profit || 0), 0),
    },
    parlayBets: {
      total: parlayBets.length,
      won: wonParlays.length,
      winRate: settledParlays.length > 0 ? (wonParlays.length / settledParlays.length) * 100 : 0,
      profit: wonParlays.reduce((sum, b) => sum + (b.result?.profit || 0), 0),
    },
    byBetType,
  };
};

/**
 * Export bets to CSV
 */
export const exportBetsToCSV = (): string => {
  const bets = getAllBets();

  const headers = [
    'Date',
    'Type',
    'Bet Type',
    'Game/Legs',
    'Pick',
    'Odds',
    'Stake',
    'Status',
    'Payout',
    'Profit',
    'Notes',
  ];

  const rows = bets.map((bet) => {
    if (bet.type === 'single') {
      return [
        new Date(bet.dateTime).toLocaleString(),
        'Single',
        bet.betType,
        bet.game,
        bet.pick,
        bet.odds.toString(),
        bet.stake.toFixed(2),
        bet.status,
        bet.result?.payout.toFixed(2) || '0.00',
        bet.result?.profit.toFixed(2) || '0.00',
        bet.notes || '',
      ];
    }
    // Parlay
    const legs = bet.legs.map((leg) => `${leg.game}: ${leg.pick}`).join('; ');
    return [
      new Date(bet.dateTime).toLocaleString(),
      'Parlay',
      `${bet.legs.length}-leg`,
      legs,
      '-',
      bet.totalOdds.toString(),
      bet.stake.toFixed(2),
      bet.status,
      bet.result?.payout.toFixed(2) || '0.00',
      bet.result?.profit.toFixed(2) || '0.00',
      bet.notes || '',
    ];
  });

  const csvContent = [headers, ...rows].map((row) => row.join(',')).join('\n');

  return csvContent;
};

/**
 * Clear all bets
 */
export const clearAllBets = (): void => {
  localStorage.removeItem(STORAGE_KEY);
};
