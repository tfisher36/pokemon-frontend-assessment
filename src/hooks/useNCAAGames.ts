import { useEffect, useState } from 'react';
import { savePrediction, SavedPrediction } from '../utils/predictionTracking';
import { enhanceWithXGBoost } from '../utils/xgboostApi';

// The Odds API Keys
const ODDS_API_KEY_PRIMARY = '59e86a3865bd16fe93d6ababfe9bd854'; // Fresh key (500 requests)
const ODDS_API_KEY_SECONDARY = '4921c61b9a7d4b1b1e6a1733c41c63c2'; // Backup key
const ODDS_API_BASE_URL = 'https://api.the-odds-api.com/v4';

// Sports Game Odds API (Final Backup)
const SPORTS_GAME_ODDS_API_KEY = '8bde56ffe365b1625669484f28a32b68';
const SPORTS_GAME_ODDS_API_BASE_URL = 'https://api.sportsgameodds.com/v2';

// ESPN API (Free - No key required)
// Use proxy in development to avoid CORS issues
const ESPN_API_BASE_URL = import.meta.env.DEV
  ? '/api/espn/apis/site/v2/sports/basketball/mens-college-basketball'
  : 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball';

// Test Mode - Set to 'true' to use only mock data (no API calls)
const TEST_MODE = import.meta.env.VITE_TEST_MODE === 'true';

// Rate limiting: 10 requests per minute
const RATE_LIMIT_KEY = 'api_rate_limit_basketball';
const MAX_REQUESTS_PER_MINUTE = 10;
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute in milliseconds

export interface Game {
  id: string;
  homeTeam: string;
  awayTeam: string;
  homeTeamId?: string;
  awayTeamId?: string;
  commenceTime: string;
  homeOdds?: number;
  awayOdds?: number;
  spreadHome?: number;
  spreadAway?: number;
  overUnder?: number;
}

export interface TeamStats {
  team: string;
  avgPoints: number;
  avgPointsAllowed: number;
  last5Record: string;
  offensiveRank: number;
  defensiveRank: number;
  // Advanced stats
  fieldGoalPct?: number;
  threePointPct?: number;
  freeThrowPct?: number;
  reboundsPerGame?: number;
  assistsPerGame?: number;
  turnoversPerGame?: number;
  stealsPerGame?: number;
  blocksPerGame?: number;
  // Opponent stats
  oppFieldGoalPct?: number;
  oppThreePointPct?: number;
  oppReboundsPerGame?: number;
  last5Games?: Array<{
    opponent: string;
    points: number;
    pointsAllowed: number;
    result: 'W' | 'L';
  }>;
  // Data quality indicators
  hasRealShootingStats?: boolean;
  hasDefensiveStats?: boolean;
}

export interface Prediction {
  game: Game;
  homeTeamStats: TeamStats;
  awayTeamStats: TeamStats;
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

// Cache for ESPN team mappings (loaded once at startup)
let espnTeamsCache: Array<{
  id: string;
  displayName: string;
  name: string;
  location: string;
  abbreviation: string;
  alternateNames: string[];
}> | null = null;

// Manual team name mappings for common mismatches between Odds API and ESPN
const MANUAL_TEAM_MAPPINGS: Record<string, string> = {
  'Cornell Big Red': 'Cornell',
  'George Mason Patriots': 'George Mason',
  'UConn Huskies': 'Connecticut',
  UConn: 'Connecticut',
  'Miami Hurricanes': 'Miami (FL)',
  'Miami (Florida)': 'Miami (FL)',
  'Miami FL': 'Miami (FL)',
  'St. Johns Red Storm': "St. John's (NY)",
  'Saint Johns': "St. John's (NY)",
  'USC Trojans': 'USC',
  'LSU Tigers': 'LSU',
  'Ole Miss Rebels': 'Ole Miss',
  'Mississippi Rebels': 'Ole Miss',
  'UNC Tar Heels': 'North Carolina',
  UNC: 'North Carolina',
  'Pitt Panthers': 'Pittsburgh',
  'VCU Rams': 'VCU',
  'UNLV Rebels': 'UNLV',
  'UCF Knights': 'UCF',
  'SMU Mustangs': 'SMU',
  'TCU Horned Frogs': 'TCU',
  'BYU Cougars': 'BYU',
  'Tennessee Tech Golden Eagles': 'Tennessee Tech',
};

// Function to fetch and cache all ESPN teams
const fetchAllESPNTeams = async (): Promise<void> => {
  if (espnTeamsCache) return; // Already loaded

  try {
    // eslint-disable-next-line no-console
    console.log('Basketball ESPN: Fetching all teams for mapping...');

    // Fetch all teams with pagination to ensure we get everyone
    let allTeams: any[] = [];
    const pageSize = 200;
    let offset = 0;
    let hasMore = true;

    // eslint-disable-next-line no-await-in-loop
    while (hasMore && offset < 1000) {
      // eslint-disable-next-line no-await-in-loop
      const response = await fetch(`${ESPN_API_BASE_URL}/teams?limit=${pageSize}&offset=${offset}`);
      if (!response.ok) {
        throw new Error('Failed to fetch ESPN teams');
      }

      // eslint-disable-next-line no-await-in-loop
      const data = await response.json();
      const teamsList = data.sports?.[0]?.leagues?.[0]?.teams || [];

      if (teamsList.length === 0) {
        hasMore = false;
      } else {
        allTeams = allTeams.concat(teamsList);
        offset += pageSize;

        // If we got less than pageSize, we've reached the end
        if (teamsList.length < pageSize) {
          hasMore = false;
        }
      }
    }

    // eslint-disable-next-line no-console
    console.log(`Basketball ESPN: Fetched ${allTeams.length} teams from API`);

    espnTeamsCache = allTeams.map((t: any) => {
      const { team } = t;
      const displayName = team.displayName || '';
      const location = team.location || '';
      const name = team.name || '';
      const abbreviation = team.abbreviation || '';

      // Create comprehensive alternate name variations for better matching
      const alternateNames = [
        displayName,
        name,
        location,
        abbreviation,
        team.shortDisplayName,
        team.nickname,
        `${location} ${name}`,
        // Without mascot/nickname
        displayName
          .replace(
            /\s+(tigers|bulldogs|wildcats|eagles|bears|lions|huskies|trojans|terrapins|tar heels|blue devils|orange|volunteers|boilermakers|jayhawks|spartans|ducks|gators|crimson tide|razorbacks|aggies|panthers|knights|mustangs|rams|rebels|hurricanes|red storm|big red|patriots)$/i,
            '',
          )
          .trim(),
        // Just the mascot
        name,
        // Common abbreviations
        location
          .split(' ')
          .map((w: string) => w[0])
          .join(''), // e.g., "North Carolina" -> "NC"
      ].filter(Boolean);

      return {
        id: team.id,
        displayName: team.displayName,
        name: team.name,
        location: team.location,
        abbreviation: team.abbreviation,
        alternateNames,
      };
    });

    // eslint-disable-next-line no-console
    console.log(`Basketball ESPN: Cached ${espnTeamsCache?.length || 0} teams for mapping`);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Basketball ESPN: Failed to fetch teams cache:', error);
    espnTeamsCache = [];
  }
};

// Function to find ESPN team by name with improved matching
const findESPNTeamByName = (teamName: string): { id: string; displayName: string } | null => {
  if (!espnTeamsCache || espnTeamsCache.length === 0) return null;

  let searchName = teamName.toLowerCase().trim();

  // Check manual mappings first
  if (MANUAL_TEAM_MAPPINGS[teamName]) {
    searchName = MANUAL_TEAM_MAPPINGS[teamName].toLowerCase();
    // eslint-disable-next-line no-console
    console.log(
      `Basketball ESPN: Using manual mapping "${teamName}" -> "${MANUAL_TEAM_MAPPINGS[teamName]}"`,
    );
  }

  // Try exact match first
  let match = espnTeamsCache.find((t) => t.displayName.toLowerCase() === searchName);
  if (match) return { id: match.id, displayName: match.displayName };

  // Try alternate names
  match = espnTeamsCache.find((t) =>
    t.alternateNames.some((alt) => alt.toLowerCase() === searchName),
  );
  if (match) return { id: match.id, displayName: match.displayName };

  // Try location match
  match = espnTeamsCache.find((t) => t.location.toLowerCase() === searchName);
  if (match) return { id: match.id, displayName: match.displayName };

  // Try matching just the location part (removes mascot from search)
  const commonMascots =
    /(tigers|bulldogs|wildcats|eagles|bears|lions|panthers|cougars|huskies|trojans|terrapins|tar heels|blue devils|orange|volunteers|boilermakers|jayhawks|spartans|ducks|gators|crimson tide|razorbacks|aggies|knights|mustangs|rams|rebels|hurricanes|red storm|big red|patriots|golden eagles|bison|bisons|owls|pirates|retrievers|highlanders|braves|cardinals|bearcats|broncos|falcons|gaels|greyhounds|hawks|jaguars|leopards|midshipmen|minutemen|mountaineers|peacocks|penguins|pioneers|raiders|red raiders|roadrunners|rockets|scarlet knights|seawolves|seminoles|shockers|sooners|spiders|stags|thundering herd|tritons|waves|wolfpack|zips)$/i;

  const cleanSearch = searchName.replace(commonMascots, '').trim();
  if (cleanSearch && cleanSearch !== searchName) {
    match = espnTeamsCache.find((t) => {
      const cleanLocation = t.location.toLowerCase().trim();
      const cleanDisplay = t.displayName.toLowerCase().replace(commonMascots, '').trim();
      return (
        cleanLocation === cleanSearch ||
        cleanDisplay === cleanSearch ||
        cleanLocation.includes(cleanSearch) ||
        cleanSearch.includes(cleanLocation)
      );
    });
    if (match) {
      // eslint-disable-next-line no-console
      console.log(
        `Basketball ESPN: Fuzzy matched "${teamName}" -> "${match.displayName}" (removed mascot)`,
      );
      return { id: match.id, displayName: match.displayName };
    }
  }

  // Try partial matching (contains)
  match = espnTeamsCache.find(
    (t) =>
      t.displayName.toLowerCase().includes(searchName) ||
      searchName.includes(t.displayName.toLowerCase()) ||
      t.location.toLowerCase().includes(searchName) ||
      searchName.includes(t.location.toLowerCase()),
  );
  if (match) {
    // eslint-disable-next-line no-console
    console.log(`Basketball ESPN: Partial matched "${teamName}" -> "${match.displayName}"`);
    return { id: match.id, displayName: match.displayName };
  }

  // Last resort: word-by-word matching
  const searchWords = searchName.split(/\s+/).filter((w) => w.length > 2);
  if (searchWords.length > 0) {
    match = espnTeamsCache.find((t) => {
      const teamWords = t.displayName.toLowerCase().split(/\s+/);
      return searchWords.every((sw) => teamWords.some((tw) => tw.includes(sw) || sw.includes(tw)));
    });
    if (match) {
      // eslint-disable-next-line no-console
      console.log(`Basketball ESPN: Word matched "${teamName}" -> "${match.displayName}"`);
      return { id: match.id, displayName: match.displayName };
    }
  }

  return null;
};

// Mock team statistics (in production, fetch from a stats API)
const MOCK_TEAM_STATS: Record<string, TeamStats> = {
  Duke: {
    team: 'Duke',
    avgPoints: 82.4,
    avgPointsAllowed: 68.2,
    last5Record: '4-1',
    offensiveRank: 5,
    defensiveRank: 12,
    last5Games: [
      { opponent: 'Syracuse', points: 88, pointsAllowed: 72, result: 'W' },
      { opponent: 'Wake Forest', points: 78, pointsAllowed: 75, result: 'W' },
      { opponent: 'UNC', points: 75, pointsAllowed: 82, result: 'L' },
      { opponent: 'Louisville', points: 85, pointsAllowed: 63, result: 'W' },
      { opponent: 'Virginia', points: 86, pointsAllowed: 68, result: 'W' },
    ],
  },
  'North Carolina': {
    team: 'North Carolina',
    avgPoints: 78.6,
    avgPointsAllowed: 72.1,
    last5Record: '3-2',
    offensiveRank: 15,
    defensiveRank: 28,
  },
  Kentucky: {
    team: 'Kentucky',
    avgPoints: 85.2,
    avgPointsAllowed: 70.3,
    last5Record: '5-0',
    offensiveRank: 3,
    defensiveRank: 18,
  },
  Kansas: {
    team: 'Kansas',
    avgPoints: 80.1,
    avgPointsAllowed: 69.5,
    last5Record: '4-1',
    offensiveRank: 8,
    defensiveRank: 15,
  },
  Gonzaga: {
    team: 'Gonzaga',
    avgPoints: 88.3,
    avgPointsAllowed: 74.2,
    last5Record: '5-0',
    offensiveRank: 1,
    defensiveRank: 35,
  },
  UCLA: {
    team: 'UCLA',
    avgPoints: 76.8,
    avgPointsAllowed: 70.8,
    last5Record: '3-2',
    offensiveRank: 22,
    defensiveRank: 20,
  },
};

// Mock games data for demo
const MOCK_GAMES: Game[] = [
  {
    id: '1',
    homeTeam: 'Duke',
    awayTeam: 'North Carolina',
    commenceTime: new Date().toISOString(),
    homeOdds: -150,
    awayOdds: 130,
    spreadHome: -3.5,
    spreadAway: 3.5,
    overUnder: 152.5,
  },
  {
    id: '2',
    homeTeam: 'Kentucky',
    awayTeam: 'Kansas',
    commenceTime: new Date(Date.now() + 3600000 * 2).toISOString(),
    homeOdds: -120,
    awayOdds: 100,
    spreadHome: -2.5,
    spreadAway: 2.5,
    overUnder: 158.5,
  },
  {
    id: '3',
    homeTeam: 'Gonzaga',
    awayTeam: 'UCLA',
    commenceTime: new Date(Date.now() + 3600000 * 4).toISOString(),
    homeOdds: -200,
    awayOdds: 170,
    spreadHome: -5.5,
    spreadAway: 5.5,
    overUnder: 162.5,
  },
];

// Rate limiting helper functions
const checkRateLimit = (): boolean => {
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
    console.warn('Rate limit reached. Please wait before making more requests.');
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
const fetchFromSportsGameOdds = async (): Promise<Game[]> => {
  const response = await fetch(
    `${SPORTS_GAME_ODDS_API_BASE_URL}/events/?leagueID=NCAAB&oddsAvailable=true`,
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

// Fetch today's games from ESPN Scoreboard
const fetchTodaysGamesFromESPN = async (): Promise<Game[]> => {
  try {
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0].replace(/-/g, ''); // Format: YYYYMMDD

    // eslint-disable-next-line no-console
    console.log(`Basketball ESPN: Fetching scoreboard for ${dateStr}...`);

    // Add limit parameter to get more games (ESPN default might be low)
    const response = await fetch(`${ESPN_API_BASE_URL}/scoreboard?dates=${dateStr}&limit=300`);

    if (!response.ok) {
      throw new Error(`ESPN Scoreboard API failed: ${response.status}`);
    }

    const data = await response.json();
    const events = data.events || [];

    // eslint-disable-next-line no-console
    console.log(`Basketball ESPN: ✓ ESPN Scoreboard returned ${events.length} games`);

    return events.map((event: any) => {
      const competition = event.competitions?.[0];
      const competitors = competition?.competitors || [];
      const homeTeam = competitors.find((c: any) => c.homeAway === 'home');
      const awayTeam = competitors.find((c: any) => c.homeAway === 'away');

      // Extract odds if available
      const odds = competition?.odds?.[0];

      return {
        id: event.id,
        homeTeam: homeTeam?.team?.displayName || 'Unknown',
        homeTeamId: homeTeam?.team?.id, // Store team ID for direct lookup
        awayTeam: awayTeam?.team?.displayName || 'Unknown',
        awayTeamId: awayTeam?.team?.id, // Store team ID for direct lookup
        commenceTime: event.date || new Date().toISOString(),
        homeOdds: odds?.homeTeamOdds?.moneyLine,
        awayOdds: odds?.awayTeamOdds?.moneyLine,
        spreadHome: odds?.spread,
        spreadAway: odds?.spread ? -odds.spread : undefined,
        overUnder: odds?.overUnder,
      };
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Basketball ESPN: Failed to fetch scoreboard:', error);
    return [];
  }
};

const getTeamStats = async (
  teamName: string,
  teamId?: string,
): Promise<TeamStats & { found?: boolean }> => {
  // TEST MODE: Skip ESPN API calls
  if (TEST_MODE) {
    return (
      MOCK_TEAM_STATS[teamName] || {
        team: teamName,
        avgPoints: 75.0,
        avgPointsAllowed: 73.0,
        last5Record: '3-2',
        offensiveRank: 50,
        defensiveRank: 50,
        found: false,
      }
    );
  }

  // Try fetching from ESPN API
  try {
    // eslint-disable-next-line no-console
    console.log(
      `Basketball ESPN: Fetching stats for "${teamName}"${teamId ? ` (ID: ${teamId})` : ''}...`,
    );

    let teamIdToUse = teamId;
    let teamDisplayName = teamName;

    // If we don't have a team ID, try to find it using the cache
    if (!teamIdToUse) {
      const matchedTeam = findESPNTeamByName(teamName);
      if (matchedTeam) {
        teamIdToUse = matchedTeam.id;
        teamDisplayName = matchedTeam.displayName;
        // eslint-disable-next-line no-console
        console.log(
          `Basketball ESPN: Matched "${teamName}" to "${matchedTeam.displayName}" (ID: ${matchedTeam.id})`,
        );
      } else {
        // Try searching ESPN directly as a fallback
        // eslint-disable-next-line no-console
        console.warn(
          `Basketball ESPN: Team "${teamName}" not found in cache, searching ESPN directly...`,
        );
        try {
          const searchResponse = await fetch(
            `${ESPN_API_BASE_URL}/teams?search=${encodeURIComponent(teamName)}`,
          );
          if (searchResponse.ok) {
            const searchData = await searchResponse.json();
            const teams = searchData.sports?.[0]?.leagues?.[0]?.teams || [];
            if (teams.length > 0) {
              const firstTeam = teams[0].team;
              teamIdToUse = firstTeam.id;
              teamDisplayName = firstTeam.displayName;
              // eslint-disable-next-line no-console
              console.log(
                `Basketball ESPN: Direct search found "${teamDisplayName}" (ID: ${teamIdToUse})`,
              );
            }
          }
        } catch (searchError) {
          // eslint-disable-next-line no-console
          console.warn('Basketball ESPN: Direct search failed:', searchError);
        }

        // If still no team ID found, return mock data
        if (!teamIdToUse) {
          // eslint-disable-next-line no-console
          console.warn(
            `Basketball ESPN: Could not find team "${teamName}" anywhere, using fallback data`,
          );
          return {
            team: teamName,
            avgPoints: 75.0,
            avgPointsAllowed: 73.0,
            last5Record: '3-2',
            offensiveRank: 50,
            defensiveRank: 50,
            found: false,
          };
        }
      }
    }

    // Fetch detailed team data with statistics
    const teamResponse = await fetch(`${ESPN_API_BASE_URL}/teams/${teamIdToUse}`);
    if (!teamResponse.ok) {
      throw new Error(`Failed to fetch team details for ${teamIdToUse}`);
    }

    const teamData = await teamResponse.json();
    const { team } = teamData;

    // Extract statistics from multiple sources for better data quality
    const record = team.record?.items?.[0] || {};
    const stats = record.stats || [];

    // Fetch detailed statistics from ESPN's statistics endpoint
    let detailedStats: any[] = [];
    try {
      const statsResponse = await fetch(
        `http://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams/${teamIdToUse}/statistics`,
      );
      if (statsResponse.ok) {
        const statsData = await statsResponse.json();
        // ESPN returns statistics in results.stats.categories format
        detailedStats = statsData.results?.stats?.categories || [];
        // eslint-disable-next-line no-console
        console.log(
          `✓ Fetched detailed stats for ${teamDisplayName}: ${detailedStats.length} categories`,
        );
        if (detailedStats.length > 0) {
          // eslint-disable-next-line no-console
          console.log(`  Categories:`, detailedStats.map((c: any) => c.name).join(', '));
        }
      } else {
        // eslint-disable-next-line no-console
        console.log(`⚠️ Stats API returned ${statsResponse.status} for ${teamDisplayName}`);
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.log(`Could not fetch detailed stats for ${teamDisplayName}:`, error);
    }

    // Also check team.statistics if available
    const teamStats = team.statistics || [];

    // Helper to find stat by name from multiple sources including detailed stats
    const findStatValue = (name: string): number => {
      // Try detailed stats categories first (most comprehensive)
      // eslint-disable-next-line no-restricted-syntax
      for (const category of detailedStats) {
        const stat = category.stats?.find(
          (s: any) =>
            s.name === name ||
            s.displayName === name ||
            s.abbreviation === name ||
            s.shortDisplayName === name,
        );
        if (stat?.value !== undefined) {
          const value = parseFloat(stat.value);
          if (!Number.isNaN(value)) {
            // eslint-disable-next-line no-console
            console.log(`  Found ${name} in detailed stats (${category.name}): ${value}`);
            return value;
          }
        }
      }

      // Try record stats
      let stat = stats.find((s: any) => s.name === name || s.displayName === name);
      if (stat?.value) {
        const value = parseFloat(stat.value);
        // eslint-disable-next-line no-console
        console.log(`  Found ${name} in record stats: ${value}`);
        return value;
      }

      // Try team statistics
      stat = teamStats.find((s: any) => s.name === name || s.displayName === name);
      if (stat?.value) {
        const value = parseFloat(stat.value);
        // eslint-disable-next-line no-console
        console.log(`  Found ${name} in team stats: ${value}`);
        return value;
      }

      return 0;
    };

    // Log all available stat names for debugging
    if (detailedStats.length > 0) {
      // eslint-disable-next-line no-console
      console.log(`Detailed stats categories for ${teamDisplayName}:`, detailedStats.length);
      detailedStats.forEach((category: any) => {
        // eslint-disable-next-line no-console
        console.log(
          `  ${category.name}:`,
          category.stats?.map((s: any) => s.name || s.abbreviation) || [],
        );
      });
    }

    // Try multiple stat name variations for points
    const avgPoints =
      findStatValue('avgPointsFor') ||
      findStatValue('pointsFor') ||
      findStatValue('avgPoints') ||
      findStatValue('pointsPerGame') ||
      findStatValue('ppg') ||
      (team.record?.items?.[0]?.summary?.split('-')?.[0]
        ? parseFloat(team.record.items[0].summary.split('-')[0]) * 70
        : 75.0);

    const avgPointsAllowed =
      findStatValue('avgPointsAgainst') ||
      findStatValue('pointsAgainst') ||
      findStatValue('oppPointsPerGame') ||
      findStatValue('avgPointsAllowed') ||
      73.0;

    // Advanced statistics for better predictions - try multiple naming variations
    let fieldGoalPct =
      findStatValue('fieldGoalPct') ||
      findStatValue('fieldGoalPercentage') ||
      findStatValue('fgPct') ||
      findStatValue('FG%') ||
      findStatValue('fieldGoalPctg') ||
      findStatValue('shootingPct') ||
      findStatValue('fieldGoals') ||
      0;

    // Convert to percentage if it's in decimal format (0.455 -> 45.5)
    if (fieldGoalPct > 0 && fieldGoalPct < 1) {
      fieldGoalPct *= 100;
    }

    // Track if we got real shooting stats or using defaults
    const hasRealFGPct = fieldGoalPct > 0;

    // Use league average if not available (45% is typical for college basketball)
    if (fieldGoalPct === 0) {
      fieldGoalPct = 45.0;
      // eslint-disable-next-line no-console
      console.log(`  ⚠️ Using default FG% (45.0) for ${teamDisplayName}`);
    } else {
      // eslint-disable-next-line no-console
      console.log(
        `  ℹ️ ${teamDisplayName} FG%: ${fieldGoalPct.toFixed(1)}% (hasRealFGPct: ${hasRealFGPct})`,
      );
    }

    let threePointPct =
      findStatValue('threePointPct') ||
      findStatValue('threePointPercentage') ||
      findStatValue('threePtPct') ||
      findStatValue('3ptPct') ||
      findStatValue('3P%') ||
      findStatValue('threePointPctg') ||
      findStatValue('threePointFieldGoalPct') ||
      0;

    // Convert to percentage if it's in decimal format
    if (threePointPct > 0 && threePointPct < 1) {
      threePointPct *= 100;
    }

    const hasReal3PPct = threePointPct > 0;

    // Use league average if not available (35% is typical for college basketball)
    if (threePointPct === 0) {
      threePointPct = 35.0;
      // eslint-disable-next-line no-console
      console.log(`  ⚠️ Using default 3P% (35.0) for ${teamDisplayName}`);
    } else {
      // eslint-disable-next-line no-console
      console.log(
        `  ℹ️ ${teamDisplayName} 3P%: ${threePointPct.toFixed(1)}% (hasReal3PPct: ${hasReal3PPct})`,
      );
    }

    const hasRealShootingStats = hasRealFGPct && hasReal3PPct;
    // eslint-disable-next-line no-console
    console.log(
      `  📊 ${teamDisplayName} hasRealShootingStats: ${hasRealShootingStats} (FG: ${hasRealFGPct}, 3P: ${hasReal3PPct})`,
    );

    if (hasRealShootingStats) {
      // eslint-disable-next-line no-console
      console.log(
        `  ✓ Real shooting stats for ${teamDisplayName}: FG% ${fieldGoalPct.toFixed(1)}%, 3P% ${threePointPct.toFixed(1)}%`,
      );
    }

    const freeThrowPct =
      findStatValue('freeThrowPct') ||
      findStatValue('freeThrowPercentage') ||
      findStatValue('ftPct') ||
      0;

    const reboundsPerGame =
      findStatValue('reboundsPerGame') ||
      findStatValue('avgRebounds') ||
      findStatValue('rebounds') ||
      findStatValue('rpg') ||
      0;

    const assistsPerGame =
      findStatValue('assistsPerGame') ||
      findStatValue('avgAssists') ||
      findStatValue('assists') ||
      findStatValue('apg') ||
      0;

    const turnoversPerGame =
      findStatValue('turnoversPerGame') ||
      findStatValue('avgTurnovers') ||
      findStatValue('turnovers') ||
      findStatValue('tpg') ||
      0;

    const stealsPerGame =
      findStatValue('stealsPerGame') ||
      findStatValue('avgSteals') ||
      findStatValue('steals') ||
      findStatValue('spg') ||
      0;

    const blocksPerGame =
      findStatValue('blocksPerGame') ||
      findStatValue('avgBlocks') ||
      findStatValue('blocks') ||
      findStatValue('bpg') ||
      0;

    // Opponent stats (defensive metrics) - these show how well the team's defense performs
    let oppFieldGoalPct =
      findStatValue('oppFieldGoalPct') ||
      findStatValue('opposingFieldGoalPct') ||
      findStatValue('defFieldGoalPct') ||
      findStatValue('opponentFieldGoalPct') ||
      0;

    let oppThreePointPct =
      findStatValue('oppThreePointPct') ||
      findStatValue('opposingThreePointPct') ||
      findStatValue('defThreePtPct') ||
      findStatValue('opponentThreePointPct') ||
      0;

    const oppReboundsPerGame =
      findStatValue('oppReboundsPerGame') ||
      findStatValue('opposingRebounds') ||
      findStatValue('defRebounds') ||
      0;

    const hasDefensiveStats = oppFieldGoalPct > 0 || oppThreePointPct > 0;
    if (hasDefensiveStats) {
      // eslint-disable-next-line no-console
      console.log(
        `  ✓ Defensive stats for ${teamDisplayName}: Opp FG% ${oppFieldGoalPct.toFixed(1)}%, Opp 3P% ${oppThreePointPct.toFixed(1)}%`,
      );
    } else {
      // eslint-disable-next-line no-console
      console.log(`  ⚠️ No opponent shooting percentages available for ${teamDisplayName}`);
    }

    // eslint-disable-next-line no-console
    console.log(
      `Basketball ESPN: ${teamDisplayName} - PPG: ${avgPoints.toFixed(1)}, Allowed: ${avgPointsAllowed.toFixed(1)}, FG%: ${fieldGoalPct > 0 ? fieldGoalPct.toFixed(1) : 'N/A'}, 3P%: ${threePointPct > 0 ? threePointPct.toFixed(1) : 'N/A'}`,
    );

    // Fetch last 5 games for detailed analysis from schedule endpoint
    let last5Record = '0-0';
    let last5Games: Array<{
      opponent: string;
      points: number;
      pointsAllowed: number;
      result: 'W' | 'L';
    }> = [];

    try {
      // Fetch the team's schedule for actual game results
      const scheduleResponse = await fetch(`${ESPN_API_BASE_URL}/teams/${teamId}/schedule`);

      if (scheduleResponse.ok) {
        const scheduleData = await scheduleResponse.json();
        const events = scheduleData.events || [];

        // Filter to completed games only
        const completedGames = events
          .filter((e: any) => e.competitions?.[0]?.status?.type?.completed === true)
          .slice(-5); // Get last 5

        // eslint-disable-next-line no-console
        console.log(
          `Basketball ESPN: Found ${completedGames.length} completed games for ${teamDisplayName}`,
        );

        if (completedGames.length > 0) {
          let wins = 0;
          let losses = 0;
          let oppFGMTotal = 0;
          let oppFGATotal = 0;
          let opp3PMTotal = 0;
          let opp3PATotal = 0;
          let gamesWithShootingStats = 0;

          last5Games = completedGames.map((event: any) => {
            const competition = event.competitions[0];
            const competitors = competition.competitors || [];
            const homeTeam = competitors.find((c: any) => c.homeAway === 'home');
            const awayTeam = competitors.find((c: any) => c.homeAway === 'away');

            const isHome = homeTeam?.team?.id === teamId;
            const myTeam = isHome ? homeTeam : awayTeam;
            const oppTeam = isHome ? awayTeam : homeTeam;

            const myScore = parseInt(myTeam?.score || '0', 10);
            const oppScore = parseInt(oppTeam?.score || '0', 10);
            const won = myScore > oppScore;

            if (won) {
              wins += 1;
            } else {
              losses += 1;
            }

            // Extract opponent shooting stats from the competition statistics
            const oppStats = oppTeam?.statistics || [];
            const oppFGM = oppStats.find((s: any) => s.name === 'fieldGoalsMade')?.displayValue;
            const oppFGA = oppStats.find(
              (s: any) => s.name === 'fieldGoalsAttempted',
            )?.displayValue;
            const opp3PM = oppStats.find(
              (s: any) => s.name === 'threePointFieldGoalsMade',
            )?.displayValue;
            const opp3PA = oppStats.find(
              (s: any) => s.name === 'threePointFieldGoalsAttempted',
            )?.displayValue;

            if (oppFGM && oppFGA) {
              oppFGMTotal += parseInt(oppFGM, 10);
              oppFGATotal += parseInt(oppFGA, 10);
              if (opp3PM && opp3PA) {
                opp3PMTotal += parseInt(opp3PM, 10);
                opp3PATotal += parseInt(opp3PA, 10);
              }
              gamesWithShootingStats += 1;
            }

            return {
              opponent: oppTeam?.team?.displayName || 'Unknown',
              points: myScore,
              pointsAllowed: oppScore,
              result: won ? ('W' as const) : ('L' as const),
            };
          });

          last5Record = `${wins}-${losses}`;

          // Calculate opponent shooting percentages from game data
          if (gamesWithShootingStats > 0 && oppFGATotal > 0) {
            oppFieldGoalPct = (oppFGMTotal / oppFGATotal) * 100;
            if (opp3PATotal > 0) {
              oppThreePointPct = (opp3PMTotal / opp3PATotal) * 100;
            }
            // eslint-disable-next-line no-console
            console.log(
              `Basketball ESPN: Calculated opponent shooting from ${gamesWithShootingStats} games - FG%: ${oppFieldGoalPct.toFixed(1)}%, 3P%: ${oppThreePointPct.toFixed(1)}%`,
            );
          }

          // eslint-disable-next-line no-console
          console.log(`Basketball ESPN: ${teamDisplayName} last 5 record: ${last5Record}`);
        }
      }
    } catch (scheduleError) {
      // eslint-disable-next-line no-console
      console.warn(`Could not fetch schedule for ${teamDisplayName}:`, scheduleError);
    }

    // Fallback: Try to get from record items if schedule fetch failed
    if (last5Games.length === 0 && team.record?.items && team.record.items.length > 0) {
      const recentGames = team.record.items.slice(-5);
      let wins = 0;
      let losses = 0;

      last5Games = recentGames.map((game: any) => {
        const isWin = game.summary?.includes('W') || false;
        if (isWin) {
          wins += 1;
        } else {
          losses += 1;
        }

        return {
          opponent: game.opponent || 'Unknown',
          points: parseFloat(game.stats?.find((s: any) => s.name === 'points')?.value || '0'),
          pointsAllowed: parseFloat(
            game.stats?.find((s: any) => s.name === 'pointsAllowed')?.value || '0',
          ),
          result: isWin ? ('W' as const) : ('L' as const),
        };
      });

      last5Record = `${wins}-${losses}`;
    } else {
      // Use overall record as fallback and create estimated last5Games
      const wins = findStatValue('wins') || 0;
      const losses = findStatValue('losses') || 0;
      const gamesPlayed = wins + losses;

      if (gamesPlayed > 0) {
        const last5Wins = Math.min(wins, Math.min(gamesPlayed, 5));
        const last5Losses = Math.min(losses, Math.min(gamesPlayed, 5) - last5Wins);
        last5Record = `${last5Wins}-${last5Losses}`;

        // Create estimated last5Games based on overall record
        // This gives us a win rate to work with even without detailed game data
        const estimatedLast5Count = Math.min(gamesPlayed, 5);
        const estimatedWins = Math.round((wins / gamesPlayed) * estimatedLast5Count);

        for (let i = 0; i < estimatedLast5Count; i += 1) {
          const isWin = i < estimatedWins;
          last5Games.push({
            opponent: 'Unknown',
            points: isWin ? avgPoints + 3 : avgPoints - 3,
            pointsAllowed: isWin ? avgPointsAllowed - 3 : avgPointsAllowed + 3,
            result: isWin ? 'W' : 'L',
          });
        }

        // eslint-disable-next-line no-console
        console.log(
          `Basketball ESPN: Using estimated last 5 record for ${teamDisplayName}: ${last5Record} (from overall ${wins}-${losses})`,
        );
      } else {
        last5Record = '0-0';
      }
    }

    // Rankings (use random placeholders for now)
    const offensiveRank = Math.floor(Math.random() * 100) + 1;
    const defensiveRank = Math.floor(Math.random() * 100) + 1;

    // eslint-disable-next-line no-console
    console.log(`Basketball ESPN: ✓ Fetched stats for ${teamDisplayName}`);

    return {
      team: teamDisplayName,
      avgPoints,
      avgPointsAllowed,
      last5Record,
      offensiveRank,
      defensiveRank,
      fieldGoalPct: fieldGoalPct > 0 ? fieldGoalPct : undefined,
      threePointPct: threePointPct > 0 ? threePointPct : undefined,
      freeThrowPct: freeThrowPct > 0 ? freeThrowPct : undefined,
      reboundsPerGame: reboundsPerGame > 0 ? reboundsPerGame : undefined,
      assistsPerGame: assistsPerGame > 0 ? assistsPerGame : undefined,
      turnoversPerGame: turnoversPerGame > 0 ? turnoversPerGame : undefined,
      stealsPerGame: stealsPerGame > 0 ? stealsPerGame : undefined,
      blocksPerGame: blocksPerGame > 0 ? blocksPerGame : undefined,
      oppFieldGoalPct: oppFieldGoalPct > 0 ? oppFieldGoalPct : undefined,
      oppThreePointPct: oppThreePointPct > 0 ? oppThreePointPct : undefined,
      oppReboundsPerGame: oppReboundsPerGame > 0 ? oppReboundsPerGame : undefined,
      last5Games: last5Games.length > 0 ? last5Games : undefined,
      hasRealShootingStats,
      hasDefensiveStats,
      found: true,
    };
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn(`Basketball ESPN: Could not fetch stats for ${teamName}:`, error);

    // Fallback to mock data
    return (
      MOCK_TEAM_STATS[teamName] || {
        team: teamName,
        avgPoints: 75.0,
        avgPointsAllowed: 73.0,
        last5Record: '3-2',
        offensiveRank: 50,
        defensiveRank: 50,
        found: false,
      }
    );
  }
};

const calculatePrediction = async (game: Game): Promise<Prediction> => {
  const homeStats = await getTeamStats(game.homeTeam, game.homeTeamId);
  const awayStats = await getTeamStats(game.awayTeam, game.awayTeamId);

  // Keep track of original team names from Odds API for display
  const homeTeamDisplay = game.homeTeam;
  const awayTeamDisplay = game.awayTeam;

  // Track shooting stat quality
  const homeHasRealShootingStats = homeStats.hasRealShootingStats ?? false;
  const awayHasRealShootingStats = awayStats.hasRealShootingStats ?? false;
  const homeHasDefensiveStats = homeStats.hasDefensiveStats ?? false;
  const awayHasDefensiveStats = awayStats.hasDefensiveStats ?? false;

  // Log data quality for this matchup
  // eslint-disable-next-line no-console
  console.log(`\n📊 Data Quality for ${homeTeamDisplay} vs ${awayTeamDisplay}:`);
  // eslint-disable-next-line no-console
  console.log(
    `  ${homeTeamDisplay}: ${homeHasRealShootingStats ? '✓' : '⚠️'} Shooting stats, ${homeHasDefensiveStats ? '✓' : '⚠️'} Defensive stats`,
  );
  // eslint-disable-next-line no-console
  console.log(
    `  ${awayTeamDisplay}: ${awayHasRealShootingStats ? '✓' : '⚠️'} Shooting stats, ${awayHasDefensiveStats ? '✓' : '⚠️'} Defensive stats\n`,
  );

  // Analyze last 5 games for recent form
  const analyzeLast5 = (stats: TeamStats) => {
    if (!stats.last5Games || stats.last5Games.length === 0) {
      return {
        avgPoints: stats.avgPoints,
        avgPointsAllowed: stats.avgPointsAllowed,
        winRate: 0.6, // default
        momentum: 0, // neutral
        offensiveForm: 0,
        defensiveForm: 0,
      };
    }

    const games = stats.last5Games;
    const avgPoints = games.reduce((sum, g) => sum + g.points, 0) / games.length;
    const avgPointsAllowed = games.reduce((sum, g) => sum + g.pointsAllowed, 0) / games.length;
    const wins = games.filter((g) => g.result === 'W').length;
    const winRate = wins / games.length;

    // Calculate momentum (recent games weighted more)
    let momentum = 0;
    games.forEach((g, idx) => {
      const weight = (idx + 1) / games.length; // More recent = higher weight
      momentum += (g.result === 'W' ? 1 : -1) * weight;
    });
    momentum /= games.length; // Normalize to -1 to 1

    // Compare recent form to season average
    const offensiveForm = avgPoints - stats.avgPoints; // Positive = scoring more lately
    const defensiveForm = stats.avgPointsAllowed - avgPointsAllowed; // Positive = defending better lately

    return {
      avgPoints,
      avgPointsAllowed,
      winRate,
      momentum,
      offensiveForm,
      defensiveForm,
    };
  };

  const homeForm = analyzeLast5(homeStats);
  const awayForm = analyzeLast5(awayStats);

  // Log defensive stats impact
  if (homeHasDefensiveStats || awayHasDefensiveStats) {
    // eslint-disable-next-line no-console
    console.log(`🛡️ Applying defensive stats to prediction:`);
    if (homeHasDefensiveStats) {
      // eslint-disable-next-line no-console
      console.log(
        `  ${homeTeamDisplay} defense: Opp FG% ${homeStats.oppFieldGoalPct?.toFixed(1)}%, Opp 3P% ${homeStats.oppThreePointPct?.toFixed(1)}%`,
      );
    }
    if (awayHasDefensiveStats) {
      // eslint-disable-next-line no-console
      console.log(
        `  ${awayTeamDisplay} defense: Opp FG% ${awayStats.oppFieldGoalPct?.toFixed(1)}%, Opp 3P% ${awayStats.oppThreePointPct?.toFixed(1)}%`,
      );
    }
  }

  // Calculate shooting efficiency advantages considering opponent defense
  // When opponent has strong defense (high oppFG%), it's harder to score
  const homeShootingAdvantage = (homeStats.fieldGoalPct || 45) - (awayStats.oppFieldGoalPct || 42);
  const awayShootingAdvantage = (awayStats.fieldGoalPct || 45) - (homeStats.oppFieldGoalPct || 42);

  // Three-point shooting advantage considering opponent perimeter defense
  const homeThreePointAdvantage =
    (homeStats.threePointPct || 35) - (awayStats.oppThreePointPct || 33);
  const awayThreePointAdvantage =
    (awayStats.threePointPct || 35) - (homeStats.oppThreePointPct || 33);

  // Rebounding advantage (possession control)
  const homeReboundAdvantage =
    (homeStats.reboundsPerGame || 35) -
    (awayStats.oppReboundsPerGame || awayStats.reboundsPerGame || 35);
  const awayReboundAdvantage =
    (awayStats.reboundsPerGame || 35) -
    (homeStats.oppReboundsPerGame || homeStats.reboundsPerGame || 35);

  // Turnover differential (lower is better for offense)
  const homeTurnoverAdvantage =
    (awayStats.turnoversPerGame || 12) - (homeStats.turnoversPerGame || 12);
  const awayTurnoverAdvantage =
    (homeStats.turnoversPerGame || 12) - (awayStats.turnoversPerGame || 12);

  // Defensive pressure metrics - how well each team's defense affects opponents
  // If team has low oppFG% allowed, they're a strong defense (reduces opponent scoring)
  const homeDefensivePressure = homeStats.oppFieldGoalPct
    ? (45 - homeStats.oppFieldGoalPct) * 0.4 // Strong defense = negative impact on opponent
    : 0;
  const awayDefensivePressure = awayStats.oppFieldGoalPct
    ? (45 - awayStats.oppFieldGoalPct) * 0.4
    : 0;

  const homePerimeterDefense = homeStats.oppThreePointPct
    ? (35 - homeStats.oppThreePointPct) * 0.3
    : 0;
  const awayPerimeterDefense = awayStats.oppThreePointPct
    ? (35 - awayStats.oppThreePointPct) * 0.3
    : 0;

  // Enhanced prediction using last 5 games analysis + advanced stats
  const homeAdvantage = 3; // Standard home court advantage

  // Weight recent form (60%) vs season average (40%)
  const homeRecentWeight = 0.6;
  const homeSeasonWeight = 0.4;
  const awayRecentWeight = 0.6;
  const awaySeasonWeight = 0.4;

  let predictedHomePts =
    homeForm.avgPoints * homeRecentWeight + homeStats.avgPoints * homeSeasonWeight + homeAdvantage;
  let predictedAwayPts =
    awayForm.avgPoints * awayRecentWeight + awayStats.avgPoints * awaySeasonWeight;

  // Adjust for team ranking - higher ranked teams (lower number) get a boost
  // Top 10 teams get +2 to +4 points, Top 25 get +1 to +2 points
  let homeRankBoost = 0;
  if (homeStats.offensiveRank <= 10) {
    homeRankBoost = (11 - homeStats.offensiveRank) * 0.4; // +0.4 to +4.0 pts
  } else if (homeStats.offensiveRank <= 25) {
    homeRankBoost = (26 - homeStats.offensiveRank) * 0.13; // +0.13 to +2.0 pts
  }

  let awayRankBoost = 0;
  if (awayStats.offensiveRank <= 10) {
    awayRankBoost = (11 - awayStats.offensiveRank) * 0.4;
  } else if (awayStats.offensiveRank <= 25) {
    awayRankBoost = (26 - awayStats.offensiveRank) * 0.13;
  }

  // Adjust for defensive ranking - better defense (lower number) reduces opponent scoring
  let homeDefRankBoost = 0;
  if (homeStats.defensiveRank <= 10) {
    homeDefRankBoost = (11 - homeStats.defensiveRank) * 0.3; // +0.3 to +3.0 pts defensive advantage
  } else if (homeStats.defensiveRank <= 25) {
    homeDefRankBoost = (26 - homeStats.defensiveRank) * 0.1;
  }

  let awayDefRankBoost = 0;
  if (awayStats.defensiveRank <= 10) {
    awayDefRankBoost = (11 - awayStats.defensiveRank) * 0.3;
  } else if (awayStats.defensiveRank <= 25) {
    awayDefRankBoost = (26 - awayStats.defensiveRank) * 0.1;
  }

  predictedHomePts += homeRankBoost;
  predictedAwayPts += awayRankBoost;

  // Adjust for shooting efficiency (FG% advantage adds points)
  predictedHomePts += homeShootingAdvantage * 0.5;
  predictedAwayPts += awayShootingAdvantage * 0.5;

  // Adjust for three-point shooting (3P% advantage adds points)
  predictedHomePts += homeThreePointAdvantage * 0.3;
  predictedAwayPts += awayThreePointAdvantage * 0.3;

  // Adjust for rebounding (more rebounds = more possessions = more points)
  predictedHomePts += homeReboundAdvantage * 0.3;
  predictedAwayPts += awayReboundAdvantage * 0.3;

  // Adjust for turnovers (fewer turnovers = more scoring opportunities)
  predictedHomePts += homeTurnoverAdvantage * 0.4;
  predictedAwayPts += awayTurnoverAdvantage * 0.4;

  // Apply defensive pressure - strong defense reduces opponent scoring
  predictedHomePts -= awayDefensivePressure + awayPerimeterDefense + awayDefRankBoost;
  predictedAwayPts -= homeDefensivePressure + homePerimeterDefense + homeDefRankBoost;

  const predictedHomeDef =
    homeForm.avgPointsAllowed * homeRecentWeight + homeStats.avgPointsAllowed * homeSeasonWeight;
  const predictedAwayDef =
    awayForm.avgPointsAllowed * awayRecentWeight + awayStats.avgPointsAllowed * awaySeasonWeight;

  // Enhanced matchup adjustments using defensive stats
  // Factor in how well each defense performs against opponents
  // Better defense (lower points allowed) should reduce opponent's expected scoring
  let homeOffVsAwayDef = predictedHomePts - (75 - predictedAwayDef); // Normalized to average
  let awayOffVsHomeDef = predictedAwayPts - (75 - predictedHomeDef);

  // Additional defensive adjustment based on opponent shooting percentages
  if (awayStats.oppFieldGoalPct && awayStats.oppFieldGoalPct < 43) {
    // Away team has strong defense (holds opponents to low FG%)
    homeOffVsAwayDef -= 2; // Reduce home team's expected scoring
  } else if (awayStats.oppFieldGoalPct && awayStats.oppFieldGoalPct > 47) {
    // Away team has weak defense
    homeOffVsAwayDef += 2; // Increase home team's expected scoring
  }

  if (homeStats.oppFieldGoalPct && homeStats.oppFieldGoalPct < 43) {
    // Home team has strong defense
    awayOffVsHomeDef -= 2;
  } else if (homeStats.oppFieldGoalPct && homeStats.oppFieldGoalPct > 47) {
    // Home team has weak defense
    awayOffVsHomeDef += 2;
  }

  const predictedDiff = homeOffVsAwayDef - awayOffVsHomeDef;

  // Factor in momentum
  const momentumAdjustment = (homeForm.momentum - awayForm.momentum) * 2;
  const adjustedDiff = predictedDiff + momentumAdjustment;

  // Spread prediction with enhanced confidence
  const spreadPickIsHome = game.spreadHome && adjustedDiff > Math.abs(game.spreadHome);
  const spreadPick = spreadPickIsHome ? game.homeTeam : game.awayTeam;

  // Confidence based on: point differential, form consistency, momentum, and data quality
  const formConsistency =
    Math.abs(homeForm.offensiveForm + homeForm.defensiveForm) +
    Math.abs(awayForm.offensiveForm + awayForm.defensiveForm);
  const spreadMargin = Math.abs(adjustedDiff - Math.abs(game.spreadHome || 0));
  let spreadConfidence = Math.min(spreadMargin * 8 + formConsistency * 2, 95);

  // Adjust confidence based on data quality
  const homeHasRealStats = (homeStats as any).found === true;
  const awayHasRealStats = (awayStats as any).found === true;

  // Reduce confidence if missing shooting stats
  if (!homeHasRealShootingStats || !awayHasRealShootingStats) {
    spreadConfidence *= 0.85; // 15% penalty for missing shooting stats
  }

  // Boost confidence if we have defensive stats (more accurate predictions)
  if (homeHasDefensiveStats && awayHasDefensiveStats) {
    spreadConfidence = Math.min(spreadConfidence * 1.08, 95); // 8% boost for defensive data
  } else if (homeHasDefensiveStats || awayHasDefensiveStats) {
    spreadConfidence = Math.min(spreadConfidence * 1.04, 95); // 4% boost for partial defensive data
  }

  // Reduce confidence if using completely estimated stats
  if (!homeHasRealStats || !awayHasRealStats) {
    spreadConfidence *= 0.7; // Additional 30% penalty for fully estimated stats
  }

  // Boost confidence if momentum strongly favors the pick
  if (
    (spreadPickIsHome && homeForm.momentum > 0.3) ||
    (!spreadPickIsHome && awayForm.momentum > 0.3)
  ) {
    spreadConfidence = Math.min(spreadConfidence + 10, 95);
  }

  // Additional boost for large win rate differential
  const winRateDiff = Math.abs(homeForm.winRate - awayForm.winRate);
  if (winRateDiff > 0.6) {
    spreadConfidence = Math.min(spreadConfidence + 8, 95);
  }

  // Moneyline prediction
  const moneylinePickIsHome = adjustedDiff > 0;
  const moneylinePick = moneylinePickIsHome ? game.homeTeam : game.awayTeam;
  let moneylineConfidence = Math.min(Math.abs(adjustedDiff) * 6, 90);

  // Apply same data quality adjustments
  if (!homeHasRealShootingStats || !awayHasRealShootingStats) {
    moneylineConfidence *= 0.85;
  }
  if (homeHasDefensiveStats && awayHasDefensiveStats) {
    moneylineConfidence = Math.min(moneylineConfidence * 1.08, 95);
  } else if (homeHasDefensiveStats || awayHasDefensiveStats) {
    moneylineConfidence = Math.min(moneylineConfidence * 1.04, 95);
  }
  if (!homeHasRealStats || !awayHasRealStats) {
    moneylineConfidence *= 0.7;
  }

  // Strong recent form increases confidence
  const favoriteForm = moneylinePickIsHome ? homeForm : awayForm;
  const underdogForm = moneylinePickIsHome ? awayForm : homeForm;

  if (favoriteForm.winRate >= 0.8 && favoriteForm.momentum > 0.4) {
    moneylineConfidence = Math.min(moneylineConfidence + 15, 95);
  }

  // Consider underdog form - if underdog has strong recent form, reduce confidence
  if (underdogForm.winRate >= 0.6 && underdogForm.momentum > 0.3) {
    moneylineConfidence = Math.max(moneylineConfidence - 10, 50);
  }

  // Over/Under prediction using recent scoring trends
  // Use the matchup-adjusted scores for total (these account for defensive matchups)
  const predictedTotal = homeOffVsAwayDef + awayOffVsHomeDef;
  const ouPick = game.overUnder && predictedTotal > game.overUnder ? 'Over' : 'Under';

  // Consider recent offensive trends for both teams
  const combinedOffensiveTrend = homeForm.offensiveForm + awayForm.offensiveForm;
  const combinedDefensiveTrend = homeForm.defensiveForm + awayForm.defensiveForm;
  let ouConfidence = Math.min(Math.abs(predictedTotal - (game.overUnder || 0)) * 4, 85);

  // Apply data quality adjustments
  if (!homeHasRealShootingStats || !awayHasRealShootingStats) {
    ouConfidence *= 0.85;
  }
  if (homeHasDefensiveStats && awayHasDefensiveStats) {
    ouConfidence = Math.min(ouConfidence * 1.08, 95); // Defensive stats crucial for totals
  } else if (homeHasDefensiveStats || awayHasDefensiveStats) {
    ouConfidence = Math.min(ouConfidence * 1.04, 95);
  }
  if (!homeHasRealStats || !awayHasRealStats) {
    ouConfidence *= 0.7;
  }

  // Boost confidence if both teams trending same direction
  if (ouPick === 'Over' && combinedOffensiveTrend > 5) {
    ouConfidence = Math.min(ouConfidence + 12, 90);
  } else if (ouPick === 'Under' && combinedOffensiveTrend < -5) {
    ouConfidence = Math.min(ouConfidence + 12, 90);
  }

  // Additional boost if defensive trends align with prediction
  if (ouPick === 'Under' && combinedDefensiveTrend > 3) {
    ouConfidence = Math.min(ouConfidence + 8, 90);
  } else if (ouPick === 'Over' && combinedDefensiveTrend < -3) {
    ouConfidence = Math.min(ouConfidence + 8, 90);
  }

  // Extra confidence boost when we have defensive stats and they align with the pick
  if (homeHasDefensiveStats && awayHasDefensiveStats) {
    const avgOppFG = ((homeStats.oppFieldGoalPct || 45) + (awayStats.oppFieldGoalPct || 45)) / 2;
    if (ouPick === 'Under' && avgOppFG < 43) {
      ouConfidence = Math.min(ouConfidence + 6, 95); // Both defenses are strong
    } else if (ouPick === 'Over' && avgOppFG > 47) {
      ouConfidence = Math.min(ouConfidence + 6, 95); // Both defenses are weak
    }
  }

  // Boost confidence if both teams trending same direction
  if (ouPick === 'Over' && combinedOffensiveTrend > 5) {
    ouConfidence = Math.min(ouConfidence + 12, 90);
  } else if (ouPick === 'Under' && combinedOffensiveTrend < -5) {
    ouConfidence = Math.min(ouConfidence + 12, 90);
  }

  // Determine spread pick display value
  let spreadPickDisplay = spreadPick;
  if (game.spreadHome) {
    spreadPickDisplay = spreadPickIsHome
      ? `${spreadPick} ${game.spreadHome}`
      : `${spreadPick} ${game.spreadAway}`;
  }

  // Enhanced reasoning with last 5 games analysis
  const homeFormSummary = homeStats.last5Games
    ? `${(homeForm.winRate * 100).toFixed(0)}% win rate, ${homeForm.offensiveForm > 0 ? '+' : ''}${Number.isFinite(homeForm.offensiveForm) ? homeForm.offensiveForm.toFixed(1) : '0.0'} ppg trend`
    : 'season avg';
  const awayFormSummary = awayStats.last5Games
    ? `${(awayForm.winRate * 100).toFixed(0)}% win rate, ${awayForm.offensiveForm > 0 ? '+' : ''}${Number.isFinite(awayForm.offensiveForm) ? awayForm.offensiveForm.toFixed(1) : '0.0'} ppg trend`
    : 'season avg';

  // Determine predicted winner and margin for spread reasoning
  const predictedWinner = adjustedDiff > 0 ? homeTeamDisplay : awayTeamDisplay;
  const predictedMargin = Math.abs(adjustedDiff);
  const spreadValue = game.spreadHome ? Math.abs(game.spreadHome) : 0;

  // Explain why the spread pick covers
  let spreadCoverageExplanation = '';
  if (game.spreadHome) {
    if (spreadPickIsHome) {
      // Picked home team with spread
      if (adjustedDiff > 0) {
        // Home team favored and picked
        spreadCoverageExplanation =
          predictedMargin > spreadValue
            ? `${homeTeamDisplay} predicted to win by ${predictedMargin.toFixed(1)} pts, easily covering the -${spreadValue} point spread.`
            : `${homeTeamDisplay} predicted to win by ${predictedMargin.toFixed(1)} pts, narrowly covering the -${spreadValue} point spread.`;
      } else {
        // Home team underdog but picked to cover
        spreadCoverageExplanation =
          predictedMargin < spreadValue
            ? `${homeTeamDisplay} predicted to lose by only ${predictedMargin.toFixed(1)} pts, covering the +${spreadValue} point spread.`
            : `${homeTeamDisplay} close game predicted, expected to cover the +${spreadValue} point spread.`;
      }
    } else if (adjustedDiff < 0) {
      // Away team favored and picked
      spreadCoverageExplanation =
        predictedMargin > spreadValue
          ? `${awayTeamDisplay} predicted to win by ${predictedMargin.toFixed(1)} pts, easily covering the -${spreadValue} point spread.`
          : `${awayTeamDisplay} predicted to win by ${predictedMargin.toFixed(1)} pts, narrowly covering the -${spreadValue} point spread.`;
    } else {
      // Away team underdog but picked to cover
      spreadCoverageExplanation =
        predictedMargin < spreadValue
          ? `${awayTeamDisplay} predicted to lose by only ${predictedMargin.toFixed(1)} pts, covering the +${spreadValue} point spread.`
          : `${awayTeamDisplay} close game predicted, expected to cover the +${spreadValue} point spread.`;
    }
  } else {
    spreadCoverageExplanation = `${predictedWinner} predicted to win by ${predictedMargin.toFixed(1)} pts.`;
  }

  const recommendations = {
    spread: {
      pick: spreadPickDisplay,
      confidence: Number.isFinite(spreadConfidence) ? Math.round(spreadConfidence) : 50,
      reasoning: `${spreadCoverageExplanation} (${spreadPickIsHome ? homeTeamDisplay : awayTeamDisplay} form: ${spreadPickIsHome ? homeFormSummary : awayFormSummary}) (Enhanced with statistical analysis)`,
    },
    moneyline: {
      pick: moneylinePick,
      confidence: Number.isFinite(moneylineConfidence) ? Math.round(moneylineConfidence) : 50,
      reasoning: `${moneylinePickIsHome ? homeTeamDisplay : awayTeamDisplay} last 5: ${moneylinePickIsHome ? homeStats.last5Record : awayStats.last5Record}. ${moneylinePickIsHome ? homeFormSummary : awayFormSummary}. ${(() => {
        if (favoriteForm.momentum > 0.3) return 'Strong momentum.';
        if (favoriteForm.momentum < -0.3) return 'Losing momentum.';
        return 'Neutral form.';
      })()}`,
    },
    overUnder: {
      pick: `${ouPick} ${game.overUnder}`,
      confidence: Number.isFinite(ouConfidence) ? Math.round(ouConfidence) : 50,
      reasoning: `Projected total: ${Number.isFinite(predictedTotal) ? predictedTotal.toFixed(1) : '150.0'} pts. ${homeTeamDisplay} recent: ${Number.isFinite(homeForm.offensiveForm) ? (homeForm.offensiveForm > 0 ? '+' : '') + homeForm.offensiveForm.toFixed(1) : '0.0'} ppg, ${awayTeamDisplay}: ${Number.isFinite(awayForm.offensiveForm) ? (awayForm.offensiveForm > 0 ? '+' : '') + awayForm.offensiveForm.toFixed(1) : '0.0'} ppg. ${Math.abs(combinedOffensiveTrend) > 5 ? `Both teams ${combinedOffensiveTrend > 0 ? 'scoring hot' : 'struggling offensively'} lately.` : 'Normal pace.'}`,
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
      homeTeam: homeTeamDisplay,
      awayTeam: awayTeamDisplay,
      sport: 'basketball',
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
      console.error('Failed to save prediction:', err);
    }
  }

  // Enhance with XGBoost if backend available
  const enhancedPrediction = await enhanceWithXGBoost(
    game,
    homeStats,
    awayStats,
    {
      game,
      homeTeamStats: homeStats,
      awayTeamStats: awayStats,
      recommendations,
      bestBet,
      dataQuality: {
        homeHasRealStats: homeHasRealShootingStats,
        awayHasRealStats: awayHasRealShootingStats,
        homeHasDefensiveStats,
        awayHasDefensiveStats,
      },
    },
    'basketball',
  );

  return enhancedPrediction;
};

export const useNCAAGames = () => {
  const [games, setGames] = useState<Game[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [topPick, setTopPick] = useState<{
    prediction: Prediction;
    betType: string;
    confidence: number;
  } | null>(null);
  const [parlayPicks, setParlayPicks] = useState<
    Array<{
      game: string;
      pick: string;
      betType: string;
      confidence: number;
    }>
  >([]);

  const findBestPick = (gamePredictions: Prediction[]) => {
    let bestOverall: {
      prediction: Prediction;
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

  const generateParlayPicks = (gamePredictions: Prediction[]) => {
    // Filter games to only include today's games
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todaysGames = gamePredictions.filter((prediction) => {
      const gameDate = new Date(prediction.game.commenceTime);
      return gameDate >= today && gameDate < tomorrow;
    });

    // Collect all bets with their confidence levels
    const allBets: Array<{
      game: string;
      pick: string;
      betType: string;
      confidence: number;
      prediction: Prediction;
    }> = [];

    todaysGames.forEach((prediction) => {
      // Add spread bet
      if (prediction.recommendations.spread.confidence >= 70) {
        allBets.push({
          game: `${prediction.game.awayTeam} @ ${prediction.game.homeTeam}`,
          pick: prediction.recommendations.spread.pick,
          betType: 'spread',
          confidence: prediction.recommendations.spread.confidence,
          prediction,
        });
      }

      // Add moneyline bet
      if (prediction.recommendations.moneyline.confidence >= 70) {
        allBets.push({
          game: `${prediction.game.awayTeam} @ ${prediction.game.homeTeam}`,
          pick: prediction.recommendations.moneyline.pick,
          betType: 'moneyline',
          confidence: prediction.recommendations.moneyline.confidence,
          prediction,
        });
      }

      // Add over/under bet
      if (prediction.recommendations.overUnder.confidence >= 70) {
        allBets.push({
          game: `${prediction.game.awayTeam} @ ${prediction.game.homeTeam}`,
          pick: prediction.recommendations.overUnder.pick,
          betType: 'over/under',
          confidence: prediction.recommendations.overUnder.confidence,
          prediction,
        });
      }
    });

    // Sort by confidence (highest first)
    allBets.sort((a, b) => b.confidence - a.confidence);

    // Prioritize bets with verified stats and defensive data
    const verifiedBets = allBets.filter((bet) => {
      const homeFound = (bet.prediction.homeTeamStats as any).found === true;
      const awayFound = (bet.prediction.awayTeamStats as any).found === true;
      const hasDefensive =
        bet.prediction.homeTeamStats.hasDefensiveStats ||
        bet.prediction.awayTeamStats.hasDefensiveStats;
      return homeFound && awayFound && hasDefensive;
    });

    // Use verified bets if available, otherwise use all high-confidence bets
    const betsToUse = verifiedBets.length >= 2 ? verifiedBets : allBets;

    if (betsToUse.length < 2) {
      setParlayPicks([]);
      return;
    }

    // Find optimal parlay size (2-5 legs) that maximizes combined probability
    // Convert confidence to probability: confidence% means that's the implied win probability
    const calculateParlayProbability = (bets: typeof betsToUse) =>
      bets.reduce((prob, bet) => prob * (bet.confidence / 100), 1) * 100;

    let bestParlay: typeof betsToUse = [];
    let bestProbability = 0;

    // Try different parlay sizes from 2 to 5 legs
    for (let size = 2; size <= Math.min(5, betsToUse.length); size += 1) {
      const candidateBets = betsToUse.slice(0, size);
      const probability = calculateParlayProbability(candidateBets);

      // We want the highest combined probability
      // A 2-leg parlay with 90% + 85% = 76.5% is better than 5-leg with 80% each = 32.8%
      if (probability > bestProbability) {
        bestProbability = probability;
        bestParlay = candidateBets;
      }
    }

    const selectedPicks = bestParlay.map((bet) => ({
      game: bet.game,
      pick: bet.pick,
      betType: bet.betType,
      confidence: bet.confidence,
    }));

    setParlayPicks(selectedPicks);
  };

  useEffect(() => {
    const fetchGames = async () => {
      try {
        setLoading(true);

        // Load ESPN teams cache first (if not already loaded)
        await fetchAllESPNTeams();

        // Check cache first (cache for 10 minutes to save API requests)
        const CACHE_KEY = 'ncaa_basketball_games';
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
                cachedGames.map((game: Game) => calculatePrediction(game)),
              );
              setPredictions(gamePredictions);
              findBestPick(gamePredictions);
              generateParlayPicks(gamePredictions);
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
          setGames(MOCK_GAMES);
          const mockPredictions = await Promise.all(MOCK_GAMES.map(calculatePrediction));
          setPredictions(mockPredictions);
          findBestPick(mockPredictions);
          generateParlayPicks(mockPredictions);
          setError('Test mode enabled - showing demo data.');
          setLoading(false);
          return;
        }

        // Check rate limit before making API calls
        if (!checkRateLimit()) {
          // Rate limit exceeded, use cached data if available or mock data
          if (cachedData) {
            try {
              const { data: rateLimitCachedGames } = JSON.parse(cachedData);
              setGames(rateLimitCachedGames);
              const gamePredictions = await Promise.all(
                rateLimitCachedGames.map((game: Game) => calculatePrediction(game)),
              );
              setPredictions(gamePredictions);
              findBestPick(gamePredictions);
              generateParlayPicks(gamePredictions);
              setError('Rate limit reached. Showing cached data.');
            } catch (e) {
              setGames(MOCK_GAMES);
              const mockPredictions = await Promise.all(MOCK_GAMES.map(calculatePrediction));
              setPredictions(mockPredictions);
              findBestPick(mockPredictions);
              generateParlayPicks(mockPredictions);
              setError('Rate limit reached. Showing demo data.');
            }
          } else {
            setGames(MOCK_GAMES);
            const mockPredictions = await Promise.all(MOCK_GAMES.map(calculatePrediction));
            setPredictions(mockPredictions);
            findBestPick(mockPredictions);
            generateParlayPicks(mockPredictions);
            setError('Rate limit reached. Showing demo data.');
          }
          setLoading(false);
          return;
        }

        // Try fetching today's games - prioritize The Odds API for complete coverage
        let gamesData: Game[] | null = null;

        // Attempt 1: The Odds API Primary key (most complete game list)
        try {
          // eslint-disable-next-line no-console
          console.log('Basketball: Attempting The Odds API (Primary - Fresh Key)...');
          const response = await fetch(
            `${ODDS_API_BASE_URL}/sports/basketball_ncaab/odds/?apiKey=${ODDS_API_KEY_PRIMARY}&regions=us&markets=h2h,spreads,totals`,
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
            console.log(`Basketball: ✓ Primary key returned ${gamesData?.length || 0} games`);
          } else {
            // eslint-disable-next-line no-console
            console.warn(`Basketball: Primary key failed (status ${response.status})`);
          }
        } catch (primaryError) {
          // eslint-disable-next-line no-console
          console.warn('Basketball: Primary key error:', primaryError);
        }

        // Attempt 0: ESPN Scoreboard as fallback (if Odds API didn't work)
        if (!gamesData || gamesData.length === 0) {
          try {
            // eslint-disable-next-line no-console
            console.log("Basketball: Attempting ESPN Scoreboard for today's games...");
            gamesData = await fetchTodaysGamesFromESPN();
            if (gamesData && gamesData.length > 0) {
              // eslint-disable-next-line no-console
              console.log(`Basketball: ✓ ESPN Scoreboard returned ${gamesData.length} games`);
            } else {
              // eslint-disable-next-line no-console
              console.log('Basketball: ESPN Scoreboard returned no games, trying backup APIs...');
              gamesData = null;
            }
          } catch (espnError) {
            // eslint-disable-next-line no-console
            console.warn('Basketball: ESPN Scoreboard error:', espnError);
          }
        }

        // Attempt 2: Secondary backup key
        if (!gamesData || gamesData.length === 0) {
          try {
            // eslint-disable-next-line no-console
            console.log('Basketball: Attempting The Odds API (Secondary Backup Key)...');
            const response = await fetch(
              `${ODDS_API_BASE_URL}/sports/basketball_ncaab/odds/?apiKey=${ODDS_API_KEY_SECONDARY}&regions=us&markets=h2h,spreads,totals`,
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
              console.log(`Basketball: ✓ Secondary key returned ${gamesData?.length || 0} games`);
            } else {
              // eslint-disable-next-line no-console
              console.warn(`Basketball: Secondary key failed (status ${response.status})`);
            }
          } catch (secondaryError) {
            // eslint-disable-next-line no-console
            console.warn('Basketball: Secondary key error:', secondaryError);
          }
        }

        // Attempt 3: Sports Game Odds API (final backup)
        if (!gamesData || gamesData.length === 0) {
          try {
            // eslint-disable-next-line no-console
            console.log('Basketball: Attempting Sports Game Odds API (Backup)...');
            gamesData = await fetchFromSportsGameOdds();
            // eslint-disable-next-line no-console
            console.log(`Basketball: ✓ Sports Game Odds API returned ${gamesData.length} games`);
          } catch (backupError) {
            // eslint-disable-next-line no-console
            console.error('Basketball: Sports Game Odds API error:', backupError);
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
          const gamePredictions = await Promise.all(gamesData.map(calculatePrediction));

          // Filter to only show games where BOTH teams have real stats
          const validPredictions = gamePredictions.filter((prediction) => {
            const homeFound = (prediction.homeTeamStats as any).found === true;
            const awayFound = (prediction.awayTeamStats as any).found === true;

            if (!homeFound || !awayFound) {
              // eslint-disable-next-line no-console
              console.log(
                `🚫 Filtering out ${prediction.game.homeTeam} vs ${prediction.game.awayTeam} - Home found: ${homeFound}, Away found: ${awayFound}`,
              );
            }

            return homeFound && awayFound;
          });

          // eslint-disable-next-line no-console
          console.log(
            `📊 Showing ${validPredictions.length} of ${gamePredictions.length} games with verified stats`,
          );

          setPredictions(validPredictions);
          findBestPick(validPredictions);
          generateParlayPicks(validPredictions);
          setError(null);
        } else {
          // Use mock data as final fallback
          // eslint-disable-next-line no-console
          console.warn('Basketball: Both APIs failed or returned no data. Using mock data.');
          setGames(MOCK_GAMES);
          const mockPredictions = await Promise.all(MOCK_GAMES.map(calculatePrediction));
          setPredictions(mockPredictions);
          findBestPick(mockPredictions);
          generateParlayPicks(mockPredictions);
          setError('Unable to fetch live data. Showing demo data.');
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error('Error fetching games:', err);
        setError('Unable to fetch live data. Showing demo data.');
        // Fallback to mock data
        setGames(MOCK_GAMES);
        const fallbackPredictions = await Promise.all(MOCK_GAMES.map(calculatePrediction));
        setPredictions(fallbackPredictions);
        findBestPick(fallbackPredictions);
        generateParlayPicks(fallbackPredictions);
      } finally {
        setLoading(false);
      }
    };

    fetchGames();
  }, []);

  return { games, predictions, loading, error, topPick, parlayPicks };
};
