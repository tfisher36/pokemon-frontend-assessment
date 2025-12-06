import { useEffect, useState } from 'react';
import { enhanceWithXGBoost } from '../utils/xgboostApi';
import { savePrediction, SavedPrediction } from '../utils/predictionTracking';

// The Odds API Keys
const ODDS_API_KEY_PRIMARY = '59e86a3865bd16fe93d6ababfe9bd854'; // Fresh key (500 requests)
const ODDS_API_KEY_SECONDARY = '4921c61b9a7d4b1b1e6a1733c41c63c2'; // Backup key
const ODDS_API_BASE_URL = 'https://api.the-odds-api.com/v4';

// Sports Game Odds API (Final Backup)
const SPORTS_GAME_ODDS_API_KEY = '8bde56ffe365b1625669484f28a32b68';
const SPORTS_GAME_ODDS_API_BASE_URL = 'https://api.sportsgameodds.com/v2';

// Stats API Backend
const STATS_API_URL = import.meta.env.VITE_STATS_API_URL || 'http://localhost:5000/api';

// Test Mode - Set to 'true' to use only mock data (no API calls)
const TEST_MODE = import.meta.env.VITE_TEST_MODE === 'true';

// Rate limiting: 10 requests per minute (shared across both sports)
const RATE_LIMIT_KEY = 'api_rate_limit_football';
const MAX_REQUESTS_PER_MINUTE = 10;
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute in milliseconds

export interface FootballGame {
  id: string;
  homeTeam: string;
  awayTeam: string;
  commenceTime: string;
  homeOdds?: number;
  awayOdds?: number;
  spreadHome?: number;
  spreadAway?: number;
  overUnder?: number;
}

export interface FootballTeamStats {
  team: string;
  avgPoints: number;
  avgPointsAllowed: number;
  last5Record: string;
  offensiveRank: number;
  defensiveRank: number;
  rushingYardsPerGame: number;
  passingYardsPerGame: number;
  thirdDownPct?: number;
  fourthDownPct?: number;
  redZonePct?: number;
  sacksPerGame?: number;
  turnoversPerGame?: number;
  totalYardsPerGame?: number;
  timeOfPossession?: number;
  // Last 5 games specific averages
  last5AvgPoints?: number;
  last5AvgPointsAllowed?: number;
  last5AvgPassYards?: number;
  last5AvgPassYardsAllowed?: number;
  last5AvgRushYards?: number;
  last5AvgRushYardsAllowed?: number;
  last5ThirdDownPct?: number;
  last5RedZonePct?: number;
  last5Games?: Array<{
    opponent: string;
    points: number;
    pointsAllowed: number;
    passYards?: number;
    rushYards?: number;
    passYardsAllowed?: number;
    rushYardsAllowed?: number;
    result: 'W' | 'L';
  }>;
}

export interface FootballPrediction {
  game: FootballGame;
  homeTeamStats: FootballTeamStats;
  awayTeamStats: FootballTeamStats;
  recommendations: {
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
  };
  bestBet?: {
    type: 'spread' | 'moneyline' | 'overUnder';
    pick: string;
    confidence: number;
    reasoning: string;
  };
  dataQuality?: {
    homeHasRealStats: boolean;
    awayHasRealStats: boolean;
    homeHasDefensiveStats: boolean;
    awayHasDefensiveStats: boolean;
  };
}

// Mock team statistics for football
const MOCK_FOOTBALL_STATS: Record<string, FootballTeamStats> = {
  Alabama: {
    team: 'Alabama',
    avgPoints: 35.2,
    avgPointsAllowed: 18.4,
    last5Record: '4-1',
    offensiveRank: 2,
    defensiveRank: 8,
    rushingYardsPerGame: 165.3,
    passingYardsPerGame: 285.7,
    last5Games: [
      { opponent: 'Auburn', points: 42, pointsAllowed: 27, result: 'W' },
      { opponent: 'LSU', points: 31, pointsAllowed: 17, result: 'W' },
      { opponent: 'Georgia', points: 24, pointsAllowed: 27, result: 'L' },
      { opponent: 'Tennessee', points: 38, pointsAllowed: 14, result: 'W' },
      { opponent: 'Mississippi', points: 41, pointsAllowed: 21, result: 'W' },
    ],
  },
  Georgia: {
    team: 'Georgia',
    avgPoints: 38.6,
    avgPointsAllowed: 15.2,
    last5Record: '5-0',
    offensiveRank: 1,
    defensiveRank: 3,
    rushingYardsPerGame: 195.8,
    passingYardsPerGame: 268.4,
  },
  'Ohio State': {
    team: 'Ohio State',
    avgPoints: 41.3,
    avgPointsAllowed: 21.7,
    last5Record: '5-0',
    offensiveRank: 3,
    defensiveRank: 15,
    rushingYardsPerGame: 178.2,
    passingYardsPerGame: 312.5,
  },
  Michigan: {
    team: 'Michigan',
    avgPoints: 33.8,
    avgPointsAllowed: 17.9,
    last5Record: '4-1',
    offensiveRank: 6,
    defensiveRank: 5,
    rushingYardsPerGame: 210.4,
    passingYardsPerGame: 245.6,
  },
  Texas: {
    team: 'Texas',
    avgPoints: 36.4,
    avgPointsAllowed: 20.1,
    last5Record: '4-1',
    offensiveRank: 5,
    defensiveRank: 12,
    rushingYardsPerGame: 172.6,
    passingYardsPerGame: 298.3,
  },
  Oregon: {
    team: 'Oregon',
    avgPoints: 39.7,
    avgPointsAllowed: 22.5,
    last5Record: '5-0',
    offensiveRank: 4,
    defensiveRank: 18,
    rushingYardsPerGame: 158.9,
    passingYardsPerGame: 325.4,
  },
  'Charlotte 49ers': {
    team: 'Charlotte 49ers',
    avgPoints: 26.8,
    avgPointsAllowed: 31.2,
    last5Record: '2-3',
    offensiveRank: 72,
    defensiveRank: 95,
    rushingYardsPerGame: 142.5,
    passingYardsPerGame: 218.3,
  },
  'Tulane Green Wave': {
    team: 'Tulane Green Wave',
    avgPoints: 32.4,
    avgPointsAllowed: 23.7,
    last5Record: '4-1',
    offensiveRank: 28,
    defensiveRank: 35,
    rushingYardsPerGame: 168.9,
    passingYardsPerGame: 246.5,
  },
  'Northwestern Wildcats': {
    team: 'Northwestern Wildcats',
    avgPoints: 24.6,
    avgPointsAllowed: 28.4,
    last5Record: '2-3',
    offensiveRank: 88,
    defensiveRank: 67,
    rushingYardsPerGame: 135.7,
    passingYardsPerGame: 195.8,
  },
  'Illinois Fighting Illini': {
    team: 'Illinois Fighting Illini',
    avgPoints: 29.3,
    avgPointsAllowed: 21.8,
    last5Record: '3-2',
    offensiveRank: 45,
    defensiveRank: 28,
    rushingYardsPerGame: 156.2,
    passingYardsPerGame: 232.7,
  },
};

// Mock games data for demo
const MOCK_FOOTBALL_GAMES: FootballGame[] = [
  {
    id: '1',
    homeTeam: 'Alabama',
    awayTeam: 'Georgia',
    commenceTime: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
    homeOdds: 140,
    awayOdds: -160,
    spreadHome: 3.5,
    spreadAway: -3.5,
    overUnder: 52.5,
  },
  {
    id: '2',
    homeTeam: 'Ohio State',
    awayTeam: 'Michigan',
    commenceTime: new Date(Date.now() + 86400000 * 2).toISOString(),
    homeOdds: -180,
    awayOdds: 155,
    spreadHome: -4.5,
    spreadAway: 4.5,
    overUnder: 56.5,
  },
  {
    id: '3',
    homeTeam: 'Texas',
    awayTeam: 'Oregon',
    commenceTime: new Date(Date.now() + 86400000 * 3).toISOString(),
    homeOdds: -110,
    awayOdds: -110,
    spreadHome: -1.5,
    spreadAway: 1.5,
    overUnder: 58.5,
  },
];

// Rate limiting helper functions
const checkRateLimitFootball = (): boolean => {
  const rateLimitData = localStorage.getItem(RATE_LIMIT_KEY);
  const now = Date.now();

  if (!rateLimitData) {
    localStorage.setItem(
      RATE_LIMIT_KEY,
      JSON.stringify({
        requests: [now],
      }),
    );
    return true;
  }

  const { requests } = JSON.parse(rateLimitData);
  const recentRequests = requests.filter((time: number) => now - time < RATE_LIMIT_WINDOW);

  if (recentRequests.length >= MAX_REQUESTS_PER_MINUTE) {
    // eslint-disable-next-line no-console
    console.warn('Football: Rate limit reached. Please wait before making more requests.');
    return false;
  }

  recentRequests.push(now);
  localStorage.setItem(
    RATE_LIMIT_KEY,
    JSON.stringify({
      requests: recentRequests,
    }),
  );
  return true;
};

// Fetch games from Sports Game Odds API (backup)
const fetchFootballFromSportsGameOdds = async (): Promise<FootballGame[]> => {
  const response = await fetch(
    `${SPORTS_GAME_ODDS_API_BASE_URL}/events/?sportID=FOOTBALL&leagueID=NCAAF&oddsAvailable=true`,
    {
      headers: {
        'X-Api-Key': SPORTS_GAME_ODDS_API_KEY,
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Sports Game Odds API failed: ${response.status}`);
  }

  const result = await response.json();
  const events = result.data || [];

  return events.map((event: any) => {
    const mlHome = event.odds?.['points-home-game-ml-home'];
    const mlAway = event.odds?.['points-away-game-ml-away'];
    const spreadHome = event.odds?.['points-home-game-sp-home'];
    const spreadAway = event.odds?.['points-away-game-sp-away'];
    const ouOver = event.odds?.['points-all-game-ou-over'];

    return {
      id: event.eventID,
      homeTeam: event.teams?.home?.names?.long || event.teams?.home?.names?.medium || 'Unknown',
      awayTeam: event.teams?.away?.names?.long || event.teams?.away?.names?.medium || 'Unknown',
      commenceTime: event.status?.startsAt || new Date().toISOString(),
      homeOdds: mlHome?.fairOdds ? parseFloat(mlHome.fairOdds) : undefined,
      awayOdds: mlAway?.fairOdds ? parseFloat(mlAway.fairOdds) : undefined,
      spreadHome: spreadHome?.fairSpread ? parseFloat(spreadHome.fairSpread) : undefined,
      spreadAway: spreadAway?.fairSpread ? parseFloat(spreadAway.fairSpread) : undefined,
      overUnder: ouOver?.fairOverUnder ? parseFloat(ouOver.fairOverUnder) : undefined,
    };
  });
};

const getFootballTeamStats = async (
  teamName: string,
): Promise<FootballTeamStats & { found?: boolean }> => {
  // TEST MODE: Skip backend API calls
  if (TEST_MODE) {
    return (
      MOCK_FOOTBALL_STATS[teamName] || {
        team: teamName,
        avgPoints: 28.0,
        avgPointsAllowed: 24.0,
        last5Record: '3-2',
        offensiveRank: 50,
        defensiveRank: 50,
        rushingYardsPerGame: 150,
        passingYardsPerGame: 250,
        found: false,
      }
    );
  }

  // Try fetching from backend API first
  try {
    const response = await fetch(
      `${STATS_API_URL}/football/team-stats/${encodeURIComponent(teamName)}`,
    );
    if (response.ok) {
      const data = await response.json();
      // eslint-disable-next-line no-console
      console.log(
        `Football: Fetched stats for ${teamName} from backend`,
        data.found ? '✓' : '(using defaults)',
      );
      return {
        team: teamName,
        avgPoints: data.avgPoints,
        avgPointsAllowed: data.avgPointsAllowed,
        last5Record: data.last5Record,
        offensiveRank: data.offensiveRank,
        defensiveRank: data.defensiveRank,
        rushingYardsPerGame: data.rushingYardsPerGame,
        passingYardsPerGame: data.passingYardsPerGame,
        thirdDownPct: data.thirdDownPct,
        fourthDownPct: data.fourthDownPct,
        redZonePct: data.redZonePct,
        sacksPerGame: data.sacksPerGame,
        turnoversPerGame: data.turnoversPerGame,
        totalYardsPerGame: data.totalYardsPerGame,
        timeOfPossession: data.timeOfPossession,
        last5AvgPoints: data.last5AvgPoints,
        last5AvgPointsAllowed: data.last5AvgPointsAllowed,
        last5AvgPassYards: data.last5AvgPassYards,
        last5AvgPassYardsAllowed: data.last5AvgPassYardsAllowed,
        last5AvgRushYards: data.last5AvgRushYards,
        last5AvgRushYardsAllowed: data.last5AvgRushYardsAllowed,
        last5ThirdDownPct: data.last5ThirdDownPct,
        last5RedZonePct: data.last5RedZonePct,
        last5Games: data.last5Games,
        found: data.found,
      };
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn(`Football: Could not fetch stats for ${teamName} from backend:`, error);
  }

  // Fallback to mock data if backend fails
  const stats = MOCK_FOOTBALL_STATS[teamName] || {
    team: teamName,
    avgPoints: 28.0,
    avgPointsAllowed: 24.0,
    last5Record: '3-2',
    offensiveRank: 50,
    defensiveRank: 50,
    rushingYardsPerGame: 150.0,
    passingYardsPerGame: 250.0,
    found: false,
  };
  return stats;
};

const calculateFootballPrediction = async (game: FootballGame): Promise<FootballPrediction> => {
  const homeStats = await getFootballTeamStats(game.homeTeam);
  const awayStats = await getFootballTeamStats(game.awayTeam);

  // Use last 5 games data if available, otherwise use season averages
  const homeOffense = homeStats.last5AvgPoints || homeStats.avgPoints;
  const homeDefense = homeStats.last5AvgPointsAllowed || homeStats.avgPointsAllowed;
  const awayOffense = awayStats.last5AvgPoints || awayStats.avgPoints;
  const awayDefense = awayStats.last5AvgPointsAllowed || awayStats.avgPointsAllowed;

  // Calculate predicted point differential (home field advantage is bigger in football)
  const homeAdvantage = 3.5; // Standard home field advantage in football

  // Consider offensive vs defensive matchup
  const homePredictedVsAwayDef = (homeOffense + awayDefense) / 2;
  const awayPredictedVsHomeDef = (awayOffense + homeDefense) / 2;

  const predictedHomePts = homePredictedVsAwayDef + homeAdvantage;
  const predictedAwayPts = awayPredictedVsHomeDef;
  const predictedDiff = predictedHomePts - predictedAwayPts;

  // Factor in third down and red zone efficiency if available
  let efficiencyBonus = 0;
  if (homeStats.last5ThirdDownPct && awayStats.last5ThirdDownPct) {
    const thirdDownDiff = (homeStats.last5ThirdDownPct || 0) - (awayStats.last5ThirdDownPct || 0);
    efficiencyBonus += thirdDownDiff * 0.05; // 5% third down = ~0.25 point impact
  }
  if (homeStats.last5RedZonePct && awayStats.last5RedZonePct) {
    const redZoneDiff = (homeStats.last5RedZonePct || 0) - (awayStats.last5RedZonePct || 0);
    efficiencyBonus += redZoneDiff * 0.04; // Red zone efficiency impact
  }

  // Spread prediction
  const adjustedDiff = predictedDiff + efficiencyBonus;
  const spreadPick =
    game.spreadHome && adjustedDiff > Math.abs(game.spreadHome) ? game.homeTeam : game.awayTeam;
  const spreadConfidence = Math.min(
    Math.abs(adjustedDiff - Math.abs(game.spreadHome || 0)) * 8,
    85,
  );

  // Moneyline prediction
  const moneylinePick = adjustedDiff > 0 ? game.homeTeam : game.awayTeam;
  const moneylineConfidence = Math.min(Math.abs(adjustedDiff) * 7, 90);

  // Over/Under prediction - use last 5 games data
  const homeL5Pass = homeStats.last5AvgPassYards || homeStats.passingYardsPerGame;
  const awayL5Pass = awayStats.last5AvgPassYards || awayStats.passingYardsPerGame;
  const predictedTotal = predictedHomePts + predictedAwayPts;
  const ouPick = game.overUnder && predictedTotal > game.overUnder ? 'Over' : 'Under';
  const ouConfidence = Math.min(Math.abs(predictedTotal - (game.overUnder || 0)) * 4, 80);

  // Determine spread pick display value
  let spreadPickDisplay = spreadPick;
  if (game.spreadHome) {
    spreadPickDisplay =
      spreadPick === game.homeTeam
        ? `${spreadPick} ${game.spreadHome}`
        : `${spreadPick} ${game.spreadAway}`;
  }

  const recommendations = {
    spread: {
      pick: spreadPickDisplay,
      confidence: Math.round(spreadConfidence),
      reasoning: `Based on last 5 games: ${homeStats.team} averaging ${homeOffense.toFixed(1)} ppg, allowing ${homeDefense.toFixed(1)} ppg. ${awayStats.team} ${awayOffense.toFixed(1)} ppg, allowing ${awayDefense.toFixed(1)} ppg. Pass yards: ${homeL5Pass.toFixed(0)} vs ${awayL5Pass.toFixed(0)}.`,
    },
    moneyline: {
      pick: moneylinePick,
      confidence: Math.round(moneylineConfidence),
      reasoning: `${moneylinePick} has ${predictedDiff > 0 ? homeStats.offensiveRank : awayStats.offensiveRank} offensive ranking and ${predictedDiff > 0 ? homeStats.last5Record : awayStats.last5Record} in last 5 games.`,
    },
    overUnder: {
      pick: `${ouPick} ${game.overUnder}`,
      confidence: Math.round(ouConfidence),
      reasoning: `Combined average of ${predictedTotal.toFixed(1)} points. ${predictedTotal > (game.overUnder || 0) ? 'Both offenses trending strong' : 'Strong defensive matchup'}.`,
    },
  };

  // Determine the best bet (highest confidence)
  const bets = [
    { type: 'spread' as const, ...recommendations.spread },
    { type: 'moneyline' as const, ...recommendations.moneyline },
    { type: 'overUnder' as const, ...recommendations.overUnder },
  ];
  const bestBet = bets.reduce((best, current) =>
    current.confidence > best.confidence ? current : best,
  );

  // Save prediction to tracking system (before game starts)
  const gameTime = new Date(game.commenceTime);
  const now = new Date();

  // Only save if game hasn't started yet
  if (gameTime > now) {
    const savedPrediction: SavedPrediction = {
      gameId: game.id,
      timestamp: now.toISOString(),
      gameTime: game.commenceTime,
      homeTeam: game.homeTeam,
      awayTeam: game.awayTeam,
      sport: 'football',
      predictions: {
        spread: {
          pick: recommendations.spread.pick,
          confidence: recommendations.spread.confidence,
          reasoning: recommendations.spread.reasoning,
        },
        moneyline: {
          pick: recommendations.moneyline.pick,
          confidence: recommendations.moneyline.confidence,
          reasoning: recommendations.moneyline.reasoning,
        },
        overUnder: {
          pick: recommendations.overUnder.pick,
          confidence: recommendations.overUnder.confidence,
          reasoning: recommendations.overUnder.reasoning,
        },
        bestBet: {
          type: bestBet.type,
          pick: bestBet.pick,
          confidence: bestBet.confidence,
          reasoning: bestBet.reasoning,
        },
      },
      teamStats: {
        home: homeStats,
        away: awayStats,
      },
      odds: {
        homeOdds: game.homeOdds,
        awayOdds: game.awayOdds,
        spreadHome: game.spreadHome,
        spreadAway: game.spreadAway,
        overUnder: game.overUnder,
      },
    };

    try {
      savePrediction(savedPrediction);
    } catch (err) {
      // Silent fail - don't disrupt user experience
      // eslint-disable-next-line no-console
      console.error('Failed to save football prediction:', err);
    }
  }

  const basePrediction = {
    game,
    homeTeamStats: homeStats,
    awayTeamStats: awayStats,
    recommendations,
    bestBet,
    dataQuality: {
      homeHasRealStats: homeStats.found !== false,
      awayHasRealStats: awayStats.found !== false,
      homeHasDefensiveStats:
        homeStats.found !== false && homeStats.last5AvgPointsAllowed !== undefined,
      awayHasDefensiveStats:
        awayStats.found !== false && awayStats.last5AvgPointsAllowed !== undefined,
    },
  };

  // Enhance with XGBoost if backend available
  const enhancedPrediction = await enhanceWithXGBoost(
    game,
    homeStats,
    awayStats,
    basePrediction,
    'football',
  );

  return enhancedPrediction;
};

export const useNCAAFootball = () => {
  const [games, setGames] = useState<FootballGame[]>([]);
  const [predictions, setPredictions] = useState<FootballPrediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [topPick, setTopPick] = useState<{
    prediction: FootballPrediction;
    betType: string;
    confidence: number;
  } | null>(null);

  const findBestPick = (gamePredictions: FootballPrediction[]) => {
    let bestOverall: {
      prediction: FootballPrediction;
      betType: string;
      confidence: number;
    } | null = null;

    gamePredictions.forEach((prediction) => {
      if (prediction.bestBet) {
        if (!bestOverall || prediction.bestBet.confidence > bestOverall.confidence) {
          bestOverall = {
            prediction,
            betType: prediction.bestBet.type,
            confidence: prediction.bestBet.confidence,
          };
        }
      }
    });

    setTopPick(bestOverall);
  };

  useEffect(() => {
    const fetchGames = async () => {
      try {
        setLoading(true);

        // Check cache first (cache for 10 minutes to save API requests)
        const CACHE_KEY = 'ncaa_football_games';
        const CACHE_DURATION = 20 * 60 * 1000; // 10 minutes
        const cachedData = localStorage.getItem(CACHE_KEY);

        if (cachedData) {
          try {
            const { data: cachedGames, timestamp } = JSON.parse(cachedData);
            const isExpired = Date.now() - timestamp > CACHE_DURATION;

            if (!isExpired) {
              // Use cached data
              setGames(cachedGames);
              const gamePredictions = await Promise.all(
                cachedGames.map((game: FootballGame) => calculateFootballPrediction(game)),
              );
              setPredictions(gamePredictions);
              findBestPick(gamePredictions);
              setLoading(false);
              return;
            }
          } catch (e) {
            // Invalid cache, continue to fetch
            localStorage.removeItem(CACHE_KEY);
          }
        }

        // TEST MODE: Skip API calls and use mock data
        if (TEST_MODE) {
          // eslint-disable-next-line no-console
          console.warn('🧪 TEST MODE: Using mock data only (no API requests)');
          setGames(MOCK_FOOTBALL_GAMES);
          const mockPredictions = await Promise.all(
            MOCK_FOOTBALL_GAMES.map((game) => calculateFootballPrediction(game)),
          );
          setPredictions(mockPredictions);
          findBestPick(mockPredictions);
          setError('Test mode enabled - showing demo data.');
          setLoading(false);
          return;
        }

        // Check rate limit before making API calls
        if (!checkRateLimitFootball()) {
          // Rate limit exceeded, use cached data if available or mock data
          if (cachedData) {
            try {
              const { data: rateLimitCachedGames } = JSON.parse(cachedData);
              setGames(rateLimitCachedGames);
              const gamePredictions = await Promise.all(
                rateLimitCachedGames.map((game: FootballGame) => calculateFootballPrediction(game)),
              );
              setPredictions(gamePredictions);
              findBestPick(gamePredictions);
              setError('Rate limit reached. Showing cached data.');
            } catch (e) {
              setGames(MOCK_FOOTBALL_GAMES);
              const mockPredictions = await Promise.all(
                MOCK_FOOTBALL_GAMES.map((game) => calculateFootballPrediction(game)),
              );
              setPredictions(mockPredictions);
              findBestPick(mockPredictions);
              setError('Rate limit reached. Showing demo data.');
            }
          } else {
            setGames(MOCK_FOOTBALL_GAMES);
            const mockPredictions = await Promise.all(
              MOCK_FOOTBALL_GAMES.map((game) => calculateFootballPrediction(game)),
            );
            setPredictions(mockPredictions);
            findBestPick(mockPredictions);
            setError('Rate limit reached. Showing demo data.');
          }
          setLoading(false);
          return;
        }

        // Try primary API (The Odds API - Fresh Key)
        let gamesData: FootballGame[] | null = null;

        // Attempt 1: Primary fresh key
        try {
          // eslint-disable-next-line no-console
          console.log('Football: Attempting The Odds API (Primary - Fresh Key)...');
          const response = await fetch(
            `${ODDS_API_BASE_URL}/sports/americanfootball_ncaaf/odds/?apiKey=${ODDS_API_KEY_PRIMARY}&regions=us&markets=h2h,spreads,totals`,
          );

          if (response.ok) {
            const data = await response.json();
            gamesData = data.map((event: any) => {
              const h2hMarket = event.bookmakers?.[0]?.markets?.find((m: any) => m.key === 'h2h');
              const spreadsMarket = event.bookmakers?.[0]?.markets?.find(
                (m: any) => m.key === 'spreads',
              );
              const totalsMarket = event.bookmakers?.[0]?.markets?.find(
                (m: any) => m.key === 'totals',
              );

              return {
                id: event.id,
                homeTeam: event.home_team,
                awayTeam: event.away_team,
                commenceTime: event.commence_time,
                homeOdds: h2hMarket?.outcomes?.find((o: any) => o.name === event.home_team)?.price,
                awayOdds: h2hMarket?.outcomes?.find((o: any) => o.name === event.away_team)?.price,
                spreadHome: spreadsMarket?.outcomes?.find((o: any) => o.name === event.home_team)
                  ?.point,
                spreadAway: spreadsMarket?.outcomes?.find((o: any) => o.name === event.away_team)
                  ?.point,
                overUnder: totalsMarket?.outcomes?.[0]?.point,
              };
            });
            // eslint-disable-next-line no-console
            console.log(`Football: ✓ Primary key returned ${gamesData?.length || 0} games`);
          } else {
            // eslint-disable-next-line no-console
            console.warn(`Football: Primary key failed (status ${response.status})`);
          }
        } catch (primaryError) {
          // eslint-disable-next-line no-console
          console.warn('Football: Primary key error:', primaryError);
        }

        // Attempt 2: Secondary backup key
        if (!gamesData || gamesData.length === 0) {
          try {
            // eslint-disable-next-line no-console
            console.log('Football: Attempting The Odds API (Secondary Backup Key)...');
            const response = await fetch(
              `${ODDS_API_BASE_URL}/sports/americanfootball_ncaaf/odds/?apiKey=${ODDS_API_KEY_SECONDARY}&regions=us&markets=h2h,spreads,totals`,
            );

            if (response.ok) {
              const data = await response.json();
              gamesData = data.map((event: any) => {
                const h2hMarket = event.bookmakers?.[0]?.markets?.find((m: any) => m.key === 'h2h');
                const spreadsMarket = event.bookmakers?.[0]?.markets?.find(
                  (m: any) => m.key === 'spreads',
                );
                const totalsMarket = event.bookmakers?.[0]?.markets?.find(
                  (m: any) => m.key === 'totals',
                );

                return {
                  id: event.id,
                  homeTeam: event.home_team,
                  awayTeam: event.away_team,
                  commenceTime: event.commence_time,
                  homeOdds: h2hMarket?.outcomes?.find((o: any) => o.name === event.home_team)
                    ?.price,
                  awayOdds: h2hMarket?.outcomes?.find((o: any) => o.name === event.away_team)
                    ?.price,
                  spreadHome: spreadsMarket?.outcomes?.find((o: any) => o.name === event.home_team)
                    ?.point,
                  spreadAway: spreadsMarket?.outcomes?.find((o: any) => o.name === event.away_team)
                    ?.point,
                  overUnder: totalsMarket?.outcomes?.[0]?.point,
                };
              });
              // eslint-disable-next-line no-console
              console.log(`Football: ✓ Secondary key returned ${gamesData?.length || 0} games`);
            } else {
              // eslint-disable-next-line no-console
              console.warn(`Football: Secondary key failed (status ${response.status})`);
            }
          } catch (secondaryError) {
            // eslint-disable-next-line no-console
            console.warn('Football: Secondary key error:', secondaryError);
          }
        }

        // Attempt 3: Sports Game Odds API (final backup)
        if (!gamesData || gamesData.length === 0) {
          try {
            // eslint-disable-next-line no-console
            console.log('Football: Attempting Sports Game Odds API (Backup)...');
            gamesData = await fetchFootballFromSportsGameOdds();
            // eslint-disable-next-line no-console
            console.log(`Football: ✓ Sports Game Odds API returned ${gamesData.length} games`);
          } catch (backupError) {
            // eslint-disable-next-line no-console
            console.error('Football: Sports Game Odds API error:', backupError);
          }
        }

        // Process fetched data or use mock data
        if (gamesData && gamesData.length > 0) {
          // Cache the games data
          localStorage.setItem(
            CACHE_KEY,
            JSON.stringify({
              data: gamesData,
              timestamp: Date.now(),
            }),
          );

          setGames(gamesData);
          const gamePredictions = await Promise.all(
            gamesData.map((game) => calculateFootballPrediction(game)),
          );

          // Show all games with predictions (don't filter by stats availability)
          // This allows users to see all games even if some teams lack full stats
          setPredictions(gamePredictions);
          findBestPick(gamePredictions);
          setError(null);
        } else {
          // Use mock data as final fallback
          // eslint-disable-next-line no-console
          console.warn('Football: Both APIs failed or returned no data. Using mock data.');
          setGames(MOCK_FOOTBALL_GAMES);
          const mockPredictions = await Promise.all(
            MOCK_FOOTBALL_GAMES.map((game) => calculateFootballPrediction(game)),
          );
          setPredictions(mockPredictions);
          findBestPick(mockPredictions);
          setError('Unable to fetch live data. Showing demo data.');
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('Error fetching football games:', err);
        setError('Unable to fetch live data. Showing demo data.');
        // Fallback to mock data
        setGames(MOCK_FOOTBALL_GAMES);
        const fallbackPredictions = await Promise.all(
          MOCK_FOOTBALL_GAMES.map((game) => calculateFootballPrediction(game)),
        );
        setPredictions(fallbackPredictions);
        findBestPick(fallbackPredictions);
      } finally {
        setLoading(false);
      }
    };

    fetchGames();
  }, []);

  return {
    games,
    predictions,
    loading,
    error,
    topPick,
    parlayPicks: [] as Array<{ game: string; pick: string; betType: string; confidence: number }>,
  };
};
