import React, { useState, useEffect } from 'react';
import { tss } from '../tss';
import { useNCAAGames } from '../hooks/useNCAAGames';
import { useNCAAFootball } from '../hooks/useNCAAFootball';
import { Link, useNavigate } from 'react-router-dom';
import { checkAndCollectResults } from '../utils/resultCollection';
import { Navigation } from '../components/Navigation';

type SportType = 'basketball' | 'football';

export const BasketballPage: React.FC = () => {
  const { classes } = useStyles();
  const navigate = useNavigate();
  const [selectedSport, setSelectedSport] = useState<SportType>('basketball');
  const [expandedBetSelector, setExpandedBetSelector] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const basketball = useNCAAGames();
  const football = useNCAAFootball();

  const current = selectedSport === 'basketball' ? basketball : football;
  const { predictions, loading, error, topPick, parlayPicks } = current;

  // Check for completed games every 30 minutes to collect results for ML training
  useEffect(() => {
    // Check immediately on mount
    checkAndCollectResults();

    // Then check every 30 minutes
    const interval = setInterval(
      () => {
        checkAndCollectResults();
      },
      30 * 60 * 1000,
    );

    return () => clearInterval(interval);
  }, []);

  const handleAddBet = (
    gameData: any,
    betType: string,
    pick: string,
    odds: number,
    addToParlay: boolean,
  ) => {
    const gameString = `${gameData.awayTeam} @ ${gameData.homeTeam}`;

    if (addToParlay) {
      // Add to parlay
      const existingData = localStorage.getItem('quickAddParlay');
      const parlayLegs = existingData ? JSON.parse(existingData) : [];

      // Check if this game is already in the parlay
      const alreadyAdded = parlayLegs.some((leg: any) => leg.gameId === gameData.id);

      if (alreadyAdded) {
        // eslint-disable-next-line no-alert
        alert('This game is already in your parlay!');
        return;
      }

      parlayLegs.push({
        gameId: gameData.id,
        game: gameString,
        betType,
        pick,
        odds,
      });

      localStorage.setItem('quickAddParlay', JSON.stringify(parlayLegs));
      // eslint-disable-next-line no-alert
      alert(`Added to parlay! (${parlayLegs.length} legs)`);
    } else {
      // Add as single bet
      const betData = {
        type: 'single',
        game: gameString,
        gameTime: gameData.commenceTime,
        gameId: gameData.id,
        betType,
        pick,
        odds,
      };
      localStorage.setItem('quickAddBet', JSON.stringify(betData));
      navigate('/bets');
    }
  };

  if (loading) {
    return (
      <div className={classes.container}>
        <div className={classes.loading}>Loading today&apos;s games...</div>
      </div>
    );
  }

  return (
    <>
      <Navigation />
      <div className={classes.container}>
        <header className={classes.header}>
          <div className={classes.sportToggle}>
            <button
              className={`${classes.sportButton} ${selectedSport === 'basketball' ? classes.sportButtonActive : ''}`}
              onClick={() => setSelectedSport('basketball')}
            >
              🏀 Basketball
            </button>
            <button
              className={`${classes.sportButton} ${selectedSport === 'football' ? classes.sportButtonActive : ''}`}
              onClick={() => setSelectedSport('football')}
            >
              🏈 Football
            </button>
          </div>
          <h1 className={classes.title}>
            {selectedSport === 'basketball'
              ? '🏀 NCAA Basketball Predictions'
              : '🏈 NCAA Football Predictions'}
          </h1>
          <p className={classes.subtitle}>
            Today&apos;s games with AI-powered predictions based on team statistics
            {' • '}
            <Link to="/tracking" className={classes.backtestLink}>
              Prediction Tracking
            </Link>
            {' • '}
            <Link to="/bets" className={classes.backtestLink}>
              Bet Tracker
            </Link>
            {' • '}
            <Link to="/backtest" className={classes.backtestLink}>
              View Prediction Accuracy
            </Link>
            {' • '}
            <Link to="/hedge" className={classes.backtestLink}>
              Hedge Calculator
            </Link>
          </p>
          {error && <div className={classes.notice}>{error}</div>}

          {/* Search Bar */}
          <div className={classes.searchContainer}>
            <input
              type="text"
              placeholder="🔍 Search teams..."
              className={classes.searchInput}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className={classes.clearButton} onClick={() => setSearchQuery('')}>
                ✕
              </button>
            )}
          </div>
        </header>

        {/* TOP PICK HIGHLIGHT */}
        {topPick && (
          <div className={classes.topPickBanner}>
            <div className={classes.topPickHeader}>
              <span className={classes.topPickBadge}>🎯 BEST BET TODAY</span>
              <span className={classes.topPickConfidence}>
                {topPick.confidence}% PROBABILITY OF SUCCESS
              </span>
            </div>
            <div className={classes.topPickContent}>
              <div className={classes.topPickGame}>
                {topPick.prediction.game.awayTeam} @ {topPick.prediction.game.homeTeam}
              </div>
              <div className={classes.topPickBet}>
                <span className={classes.topPickLabel}>
                  {topPick.betType === 'spread' && 'SPREAD:'}
                  {topPick.betType === 'moneyline' && 'MONEYLINE:'}
                  {topPick.betType === 'overUnder' && 'OVER/UNDER:'}
                </span>
                <span className={classes.topPickValue}>{topPick.prediction.bestBet?.pick}</span>
              </div>
              <div className={classes.topPickReasoning}>
                {topPick.prediction.bestBet?.reasoning}
              </div>
            </div>
          </div>
        )}

        {/* PARLAY PICKS */}
        {parlayPicks && parlayPicks.length >= 2 && (
          <div className={classes.parlayBanner}>
            <div className={classes.parlayHeader}>
              <span className={classes.parlayBadge}>💰 RECOMMENDED PARLAY</span>
              <span className={classes.parlayCount}>{parlayPicks.length}-PICK PARLAY</span>
            </div>
            <div className={classes.parlayDescription}>
              High-confidence picks for a combined parlay bet:
            </div>
            <div className={classes.parlayPicksList}>
              {parlayPicks.map(
                (
                  pick: { game: string; pick: string; betType: string; confidence: number },
                  index: number,
                ) => (
                  <div key={`${pick.game}-${pick.betType}`} className={classes.parlayPickItem}>
                    <div className={classes.parlayPickNumber}>{index + 1}</div>
                    <div className={classes.parlayPickDetails}>
                      <div className={classes.parlayPickGame}>{pick.game}</div>
                      <div className={classes.parlayPickBet}>
                        <span className={classes.parlayPickType}>
                          {pick.betType.toUpperCase()}:
                        </span>{' '}
                        <span className={classes.parlayPickValue}>{pick.pick}</span>
                      </div>
                    </div>
                    <div className={classes.parlayPickConfidence}>{pick.confidence}%</div>
                  </div>
                ),
              )}
            </div>
            <div className={classes.parlayCombinedOdds}>
              Combined Probability:{' '}
              {(
                parlayPicks.reduce(
                  (acc: number, pick: { confidence: number }) => acc * (pick.confidence / 100),
                  1,
                ) * 100
              ).toFixed(1)}
              %
            </div>
          </div>
        )}

        <div className={classes.gamesGrid}>
          {predictions
            .filter((prediction) => {
              // Filter by date - only show today's games
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const tomorrow = new Date(today);
              tomorrow.setDate(tomorrow.getDate() + 1);
              const gameDate = new Date(prediction.game.commenceTime);
              const isToday = gameDate >= today && gameDate < tomorrow;

              if (!isToday) return false;

              // Filter by search query
              if (!searchQuery) return true;
              const query = searchQuery.toLowerCase();
              const { game } = prediction;
              return (
                game.homeTeam.toLowerCase().includes(query) ||
                game.awayTeam.toLowerCase().includes(query)
              );
            })
            .map((prediction) => {
              const { game } = prediction;
              const gameTime = new Date(game.commenceTime);

              return (
                <div key={game.id} className={classes.gameCard}>
                  {/* Game Header */}
                  <div className={classes.gameHeader}>
                    <div className={classes.gameTime}>
                      {gameTime.toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>

                  {/* Teams Matchup */}
                  <div className={classes.matchup}>
                    <div className={classes.team}>
                      <div className={classes.teamName}>{game.awayTeam}</div>
                      <div className={classes.teamStats}>
                        {selectedSport === 'basketball' ? (
                          <>
                            <span>
                              {prediction.awayTeamStats.avgPoints.toFixed(1)} PPG •{' '}
                              {prediction.awayTeamStats.last5Record}
                            </span>
                            <span className={classes.statRank}>
                              Off: #{prediction.awayTeamStats.offensiveRank}
                            </span>
                          </>
                        ) : (
                          <>
                            <span>
                              {(
                                prediction.awayTeamStats.last5AvgPoints ||
                                prediction.awayTeamStats.avgPoints
                              ).toFixed(1)}{' '}
                              PPG • {prediction.awayTeamStats.last5Record}
                            </span>
                            <span className={classes.statRank}>
                              Off: #{prediction.awayTeamStats.offensiveRank} | Def: #
                              {prediction.awayTeamStats.defensiveRank}
                            </span>
                            <span className={classes.statRank}>
                              Pass:{' '}
                              {(
                                prediction.awayTeamStats.last5AvgPassYards ||
                                prediction.awayTeamStats.passingYardsPerGame
                              ).toFixed(0)}{' '}
                              • Rush:{' '}
                              {(
                                prediction.awayTeamStats.last5AvgRushYards ||
                                prediction.awayTeamStats.rushingYardsPerGame
                              ).toFixed(0)}
                            </span>
                            {prediction.awayTeamStats.last5ThirdDownPct &&
                              prediction.awayTeamStats.last5RedZonePct && (
                                <span className={classes.statRank}>
                                  3rd: {prediction.awayTeamStats.last5ThirdDownPct.toFixed(0)}% •
                                  RZ: {prediction.awayTeamStats.last5RedZonePct.toFixed(0)}%
                                </span>
                              )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className={classes.atSymbol}>@</div>

                    <div className={classes.team}>
                      <div className={classes.teamName}>{game.homeTeam}</div>
                      <div className={classes.teamStats}>
                        {selectedSport === 'basketball' ? (
                          <>
                            <span>
                              {prediction.homeTeamStats.avgPoints.toFixed(1)} PPG •{' '}
                              {prediction.homeTeamStats.last5Record}
                            </span>
                            <span className={classes.statRank}>
                              Off: #{prediction.homeTeamStats.offensiveRank}
                            </span>
                          </>
                        ) : (
                          <>
                            <span>
                              {(
                                prediction.homeTeamStats.last5AvgPoints ||
                                prediction.homeTeamStats.avgPoints
                              ).toFixed(1)}{' '}
                              PPG • {prediction.homeTeamStats.last5Record}
                            </span>
                            <span className={classes.statRank}>
                              Off: #{prediction.homeTeamStats.offensiveRank} | Def: #
                              {prediction.homeTeamStats.defensiveRank}
                            </span>
                            <span className={classes.statRank}>
                              Pass:{' '}
                              {(
                                prediction.homeTeamStats.last5AvgPassYards ||
                                prediction.homeTeamStats.passingYardsPerGame
                              ).toFixed(0)}{' '}
                              • Rush:{' '}
                              {(
                                prediction.homeTeamStats.last5AvgRushYards ||
                                prediction.homeTeamStats.rushingYardsPerGame
                              ).toFixed(0)}
                            </span>
                            {prediction.homeTeamStats.last5ThirdDownPct &&
                              prediction.homeTeamStats.last5RedZonePct && (
                                <span className={classes.statRank}>
                                  3rd: {prediction.homeTeamStats.last5ThirdDownPct.toFixed(0)}% •
                                  RZ: {prediction.homeTeamStats.last5RedZonePct.toFixed(0)}%
                                </span>
                              )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Odds Display */}
                  <div className={classes.oddsSection}>
                    <div className={classes.oddsItem}>
                      <span className={classes.oddsLabel}>Spread</span>
                      <span className={classes.oddsValue}>
                        {game.homeTeam} {game.spreadHome}
                      </span>
                    </div>
                    <div className={classes.oddsItem}>
                      <span className={classes.oddsLabel}>ML</span>
                      <span className={classes.oddsValue}>
                        {game.homeOdds && game.homeOdds > 0 ? '+' : ''}
                        {game.homeOdds}
                      </span>
                    </div>
                    <div className={classes.oddsItem}>
                      <span className={classes.oddsLabel}>O/U</span>
                      <span className={classes.oddsValue}>{game.overUnder}</span>
                    </div>
                  </div>

                  {/* Predictions */}
                  <div className={classes.predictions}>
                    <h3 className={classes.predictionsTitle}>AI Predictions</h3>

                    {/* Data Quality Indicators */}
                    {prediction.dataQuality && (
                      <div
                        style={{
                          marginBottom: '12px',
                          padding: '8px 12px',
                          backgroundColor: 'rgba(100, 100, 100, 0.1)',
                          borderRadius: '4px',
                          fontSize: '13px',
                          color: '#aaa',
                        }}
                      >
                        <div style={{ fontWeight: 500, marginBottom: '4px' }}>📊 Data Quality:</div>
                        <div style={{ display: 'flex', gap: '16px', fontSize: '12px' }}>
                          <span>
                            {game.homeTeam}: {prediction.dataQuality.homeHasRealStats ? '✓' : '⚠️'}{' '}
                            {selectedSport === 'basketball' ? 'Shooting' : 'Stats'}{' '}
                            {prediction.dataQuality.homeHasDefensiveStats ? ', ✓ Defense' : ''}
                          </span>
                          <span>
                            {game.awayTeam}: {prediction.dataQuality.awayHasRealStats ? '✓' : '⚠️'}{' '}
                            {selectedSport === 'basketball' ? 'Shooting' : 'Stats'}{' '}
                            {prediction.dataQuality.awayHasDefensiveStats ? ', ✓ Defense' : ''}
                          </span>
                        </div>
                      </div>
                    )}

                    {prediction.bestBet && (
                      <div className={classes.gameBestBet}>
                        ⭐ Best Bet for this game: {prediction.bestBet.type.toUpperCase()} (
                        {prediction.bestBet.confidence}% confidence)
                      </div>
                    )}

                    <div
                      className={`${classes.predictionItem} ${prediction.bestBet?.type === 'spread' ? classes.highlightedBet : ''}`}
                    >
                      <div className={classes.predictionHeader}>
                        <span className={classes.predictionType}>Spread Pick</span>
                        <span
                          className={classes.confidence}
                          style={{
                            backgroundColor: getConfidenceColor(
                              prediction.recommendations.spread.confidence,
                            ),
                          }}
                        >
                          {prediction.recommendations.spread.confidence}% confidence
                        </span>
                      </div>
                      <div className={classes.pick}>{prediction.recommendations.spread.pick}</div>
                      <div className={classes.reasoning}>
                        {prediction.recommendations.spread.reasoning}
                      </div>
                    </div>

                    <div
                      className={`${classes.predictionItem} ${prediction.bestBet?.type === 'moneyline' ? classes.highlightedBet : ''}`}
                    >
                      <div className={classes.predictionHeader}>
                        <span className={classes.predictionType}>Moneyline</span>
                        <span
                          className={classes.confidence}
                          style={{
                            backgroundColor: getConfidenceColor(
                              prediction.recommendations.moneyline.confidence,
                            ),
                          }}
                        >
                          {prediction.recommendations.moneyline.confidence}% confidence
                        </span>
                      </div>
                      <div className={classes.pick}>
                        {prediction.recommendations.moneyline.pick}
                      </div>
                      <div className={classes.reasoning}>
                        {prediction.recommendations.moneyline.reasoning}
                      </div>
                    </div>

                    <div
                      className={`${classes.predictionItem} ${prediction.bestBet?.type === 'overUnder' ? classes.highlightedBet : ''}`}
                    >
                      <div className={classes.predictionHeader}>
                        <span className={classes.predictionType}>Over/Under</span>
                        <span
                          className={classes.confidence}
                          style={{
                            backgroundColor: getConfidenceColor(
                              prediction.recommendations.overUnder.confidence,
                            ),
                          }}
                        >
                          {prediction.recommendations.overUnder.confidence}% confidence
                        </span>
                      </div>
                      <div className={classes.pick}>
                        {prediction.recommendations.overUnder.pick}
                      </div>
                      <div className={classes.reasoning}>
                        {prediction.recommendations.overUnder.reasoning}
                      </div>
                    </div>
                  </div>

                  {/* Quick Add to Bet Tracker */}
                  <div className={classes.quickAddSection}>
                    <button
                      className={classes.quickAddToggle}
                      onClick={() => {
                        if (expandedBetSelector === game.id) {
                          setExpandedBetSelector(null);
                        } else {
                          setExpandedBetSelector(game.id);
                        }
                      }}
                    >
                      {expandedBetSelector === game.id ? '▼' : '▶'} Add to Bet Tracker
                    </button>

                    {expandedBetSelector === game.id && (
                      <div className={classes.betSelector}>
                        <div className={classes.betSelectorTitle}>Choose your bet:</div>

                        {/* Moneyline Options */}
                        <div className={classes.betOptionGroup}>
                          <div className={classes.betOptionLabel}>Moneyline:</div>
                          <div className={classes.betOptionsGrid}>
                            <div className={classes.betOptionRow}>
                              <div className={classes.betOptionTeam}>
                                {game.homeTeam} ({(game.homeOdds || -110) > 0 ? '+' : ''}
                                {game.homeOdds || -110})
                                {prediction.recommendations.moneyline.pick === game.homeTeam &&
                                  ' ⭐'}
                              </div>
                              <div className={classes.betActionButtons}>
                                <button
                                  className={classes.betActionButton}
                                  onClick={() =>
                                    handleAddBet(
                                      game,
                                      'moneyline',
                                      game.homeTeam,
                                      game.homeOdds || -110,
                                      false,
                                    )
                                  }
                                >
                                  Single
                                </button>
                                <button
                                  className={classes.betActionButtonParlay}
                                  onClick={() =>
                                    handleAddBet(
                                      game,
                                      'moneyline',
                                      game.homeTeam,
                                      game.homeOdds || -110,
                                      true,
                                    )
                                  }
                                >
                                  +Parlay
                                </button>
                              </div>
                            </div>
                            <div className={classes.betOptionRow}>
                              <div className={classes.betOptionTeam}>
                                {game.awayTeam} ({(game.awayOdds || -110) > 0 ? '+' : ''}
                                {game.awayOdds || -110})
                                {prediction.recommendations.moneyline.pick === game.awayTeam &&
                                  ' ⭐'}
                              </div>
                              <div className={classes.betActionButtons}>
                                <button
                                  className={classes.betActionButton}
                                  onClick={() =>
                                    handleAddBet(
                                      game,
                                      'moneyline',
                                      game.awayTeam,
                                      game.awayOdds || -110,
                                      false,
                                    )
                                  }
                                >
                                  Single
                                </button>
                                <button
                                  className={classes.betActionButtonParlay}
                                  onClick={() =>
                                    handleAddBet(
                                      game,
                                      'moneyline',
                                      game.awayTeam,
                                      game.awayOdds || -110,
                                      true,
                                    )
                                  }
                                >
                                  +Parlay
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Spread Options */}
                        <div className={classes.betOptionGroup}>
                          <div className={classes.betOptionLabel}>Spread:</div>
                          <div className={classes.betOptionsGrid}>
                            <div className={classes.betOptionRow}>
                              <div className={classes.betOptionTeam}>
                                {game.homeTeam} {(game.spreadHome || 0) > 0 ? '+' : ''}
                                {game.spreadHome || 0} (-110)
                                {prediction.recommendations.spread.pick.includes(game.homeTeam) &&
                                  ' ⭐'}
                              </div>
                              <div className={classes.betActionButtons}>
                                <button
                                  className={classes.betActionButton}
                                  onClick={() => {
                                    const spread = game.spreadHome || 0;
                                    const spreadPick = `${game.homeTeam} ${spread > 0 ? '+' : ''}${spread}`;
                                    handleAddBet(game, 'spread', spreadPick, -110, false);
                                  }}
                                >
                                  Single
                                </button>
                                <button
                                  className={classes.betActionButtonParlay}
                                  onClick={() => {
                                    const spread = game.spreadHome || 0;
                                    const spreadPick = `${game.homeTeam} ${spread > 0 ? '+' : ''}${spread}`;
                                    handleAddBet(game, 'spread', spreadPick, -110, true);
                                  }}
                                >
                                  +Parlay
                                </button>
                              </div>
                            </div>
                            <div className={classes.betOptionRow}>
                              <div className={classes.betOptionTeam}>
                                {game.awayTeam} {-(game.spreadHome || 0) > 0 ? '+' : ''}
                                {-(game.spreadHome || 0)} (-110)
                                {prediction.recommendations.spread.pick.includes(game.awayTeam) &&
                                  ' ⭐'}
                              </div>
                              <div className={classes.betActionButtons}>
                                <button
                                  className={classes.betActionButton}
                                  onClick={() => {
                                    const awaySpread = -(game.spreadHome || 0);
                                    const spreadPick = `${game.awayTeam} ${awaySpread > 0 ? '+' : ''}${awaySpread}`;
                                    handleAddBet(game, 'spread', spreadPick, -110, false);
                                  }}
                                >
                                  Single
                                </button>
                                <button
                                  className={classes.betActionButtonParlay}
                                  onClick={() => {
                                    const awaySpread = -(game.spreadHome || 0);
                                    const spreadPick = `${game.awayTeam} ${awaySpread > 0 ? '+' : ''}${awaySpread}`;
                                    handleAddBet(game, 'spread', spreadPick, -110, true);
                                  }}
                                >
                                  +Parlay
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Over/Under Options */}
                        <div className={classes.betOptionGroup}>
                          <div className={classes.betOptionLabel}>Total:</div>
                          <div className={classes.betOptionsGrid}>
                            <div className={classes.betOptionRow}>
                              <div className={classes.betOptionTeam}>
                                Over {game.overUnder || (selectedSport === 'basketball' ? 150 : 50)}{' '}
                                (-110)
                                {prediction.recommendations.overUnder.pick.includes('Over') &&
                                  ' ⭐'}
                              </div>
                              <div className={classes.betActionButtons}>
                                <button
                                  className={classes.betActionButton}
                                  onClick={() => {
                                    const total =
                                      game.overUnder || (selectedSport === 'basketball' ? 150 : 50);
                                    handleAddBet(game, 'overUnder', `Over ${total}`, -110, false);
                                  }}
                                >
                                  Single
                                </button>
                                <button
                                  className={classes.betActionButtonParlay}
                                  onClick={() => {
                                    const total =
                                      game.overUnder || (selectedSport === 'basketball' ? 150 : 50);
                                    handleAddBet(game, 'overUnder', `Over ${total}`, -110, true);
                                  }}
                                >
                                  +Parlay
                                </button>
                              </div>
                            </div>
                            <div className={classes.betOptionRow}>
                              <div className={classes.betOptionTeam}>
                                Under{' '}
                                {game.overUnder || (selectedSport === 'basketball' ? 150 : 50)}{' '}
                                (-110)
                                {prediction.recommendations.overUnder.pick.includes('Under') &&
                                  ' ⭐'}
                              </div>
                              <div className={classes.betActionButtons}>
                                <button
                                  className={classes.betActionButton}
                                  onClick={() => {
                                    const total =
                                      game.overUnder || (selectedSport === 'basketball' ? 150 : 50);
                                    handleAddBet(game, 'overUnder', `Under ${total}`, -110, false);
                                  }}
                                >
                                  Single
                                </button>
                                <button
                                  className={classes.betActionButtonParlay}
                                  onClick={() => {
                                    const total =
                                      game.overUnder || (selectedSport === 'basketball' ? 150 : 50);
                                    handleAddBet(game, 'overUnder', `Under ${total}`, -110, true);
                                  }}
                                >
                                  +Parlay
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Go to Parlay Button - Shows when parlay has legs */}
                    {(() => {
                      const existingData = localStorage.getItem('quickAddParlay');
                      const parlayCount = existingData ? JSON.parse(existingData).length : 0;
                      if (parlayCount > 0) {
                        return (
                          <button
                            className={classes.goToParlayButton}
                            onClick={() => {
                              localStorage.setItem(
                                'quickAddBet',
                                JSON.stringify({ type: 'parlay' }),
                              );
                              navigate('/bets');
                            }}
                          >
                            🎯 Go to Parlay ({parlayCount} legs)
                          </button>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>
              );
            })}
        </div>

        {predictions.filter((prediction) => {
          if (!searchQuery) return true;
          const query = searchQuery.toLowerCase();
          const { game } = prediction;
          return (
            game.homeTeam.toLowerCase().includes(query) ||
            game.awayTeam.toLowerCase().includes(query)
          );
        }).length === 0 &&
          !loading &&
          searchQuery && (
            <div className={classes.noGames}>No games found for &quot;{searchQuery}&quot;</div>
          )}

        {predictions.length === 0 && !loading && !searchQuery && (
          <div className={classes.noGames}>No games scheduled for today</div>
        )}
      </div>
    </>
  );
};

const getConfidenceColor = (confidence: number): string => {
  if (confidence >= 75) return '#22c55e'; // Green
  if (confidence >= 60) return '#eab308'; // Yellow
  return '#ef4444'; // Red
};

const useStyles = tss.create(({ theme }) => ({
  container: {
    padding: theme.spacing(3),
    maxWidth: '1400px',
    margin: '0 auto',
  },
  header: {
    marginBottom: theme.spacing(4),
    textAlign: 'center',
  },
  sportToggle: {
    display: 'flex',
    justifyContent: 'center',
    gap: theme.spacing(2),
    marginBottom: theme.spacing(3),
  },
  sportButton: {
    padding: '12px 32px',
    fontSize: '1.1rem',
    fontWeight: 'bold',
    border: '2px solid rgba(255, 255, 255, 0.2)',
    borderRadius: '8px',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    color: 'rgba(255, 255, 255, 0.6)',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    '&:hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderColor: 'rgba(255, 255, 255, 0.4)',
      color: 'rgba(255, 255, 255, 0.9)',
      transform: 'translateY(-2px)',
    },
  },
  sportButtonActive: {
    backgroundColor: '#60a5fa',
    borderColor: '#60a5fa',
    color: '#ffffff',
    boxShadow: '0 4px 12px rgba(96, 165, 250, 0.4)',
    '&:hover': {
      backgroundColor: '#60a5fa',
      borderColor: '#60a5fa',
      transform: 'translateY(-2px)',
    },
  },
  title: {
    fontSize: '2.5rem',
    fontWeight: 'bold',
    color: '#ffffff',
    margin: 0,
    marginBottom: theme.spacing(1),
  },
  subtitle: {
    fontSize: '1.1rem',
    color: 'rgba(255, 255, 255, 0.7)',
    margin: 0,
    marginBottom: theme.spacing(3),
  },
  searchContainer: {
    position: 'relative',
    maxWidth: '500px',
    margin: '0 auto',
    marginTop: theme.spacing(3),
  },
  searchInput: {
    width: '100%',
    padding: '12px 40px 12px 16px',
    fontSize: '1rem',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    border: '2px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '8px',
    color: '#ffffff',
    transition: 'all 0.3s ease',
    '&::placeholder': {
      color: 'rgba(255, 255, 255, 0.4)',
    },
    '&:focus': {
      outline: 'none',
      borderColor: '#60a5fa',
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      boxShadow: '0 0 0 3px rgba(96, 165, 250, 0.2)',
    },
  },
  clearButton: {
    position: 'absolute',
    right: '8px',
    top: '50%',
    transform: 'translateY(-50%)',
    backgroundColor: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: '1.2rem',
    cursor: 'pointer',
    padding: '4px 8px',
    borderRadius: '4px',
    transition: 'all 0.2s ease',
    '&:hover': {
      color: '#ffffff',
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
  },
  backtestLink: {
    color: '#60a5fa',
    textDecoration: 'none',
    fontWeight: 600,
    '&:hover': {
      textDecoration: 'underline',
    },
  },
  notice: {
    marginTop: theme.spacing(2),
    padding: theme.spacing(1.5),
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    border: '1px solid rgba(251, 191, 36, 0.3)',
    borderRadius: theme.borderRadius,
    color: '#fbbf24',
    fontSize: '0.9rem',
  },
  loading: {
    textAlign: 'center',
    padding: theme.spacing(8),
    fontSize: '1.2rem',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  topPickBanner: {
    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    borderRadius: '16px',
    padding: theme.spacing(3),
    marginBottom: theme.spacing(4),
    boxShadow: '0 10px 40px rgba(16, 185, 129, 0.3)',
    border: '2px solid #34d399',
    animation: 'pulse 2s ease-in-out infinite',
  },
  topPickHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing(2),
  },
  topPickBadge: {
    fontSize: '1rem',
    fontWeight: 'bold',
    color: '#ffffff',
    textTransform: 'uppercase',
    letterSpacing: '1px',
  },
  topPickConfidence: {
    fontSize: '1.2rem',
    fontWeight: 'bold',
    color: '#ffffff',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    padding: '8px 16px',
    borderRadius: '20px',
  },
  topPickContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
  },
  topPickGame: {
    fontSize: '1.6rem',
    fontWeight: 'bold',
    color: '#ffffff',
  },
  topPickBet: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(2),
    fontSize: '1.8rem',
    fontWeight: 'bold',
    color: '#ffffff',
  },
  topPickLabel: {
    fontSize: '1rem',
    color: 'rgba(255, 255, 255, 0.8)',
    textTransform: 'uppercase',
  },
  topPickValue: {
    fontSize: '2rem',
    textShadow: '2px 2px 4px rgba(0, 0, 0, 0.3)',
  },
  topPickReasoning: {
    fontSize: '1.1rem',
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: '1.6',
  },
  parlayBanner: {
    background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    borderRadius: '16px',
    padding: theme.spacing(3),
    marginBottom: theme.spacing(4),
    boxShadow: '0 10px 40px rgba(245, 158, 11, 0.3)',
    border: '2px solid #fbbf24',
  },
  parlayHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing(2),
  },
  parlayBadge: {
    fontSize: '1rem',
    fontWeight: 'bold',
    color: '#ffffff',
    textTransform: 'uppercase',
    letterSpacing: '1px',
  },
  parlayCount: {
    fontSize: '1rem',
    fontWeight: 'bold',
    color: '#ffffff',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    padding: '6px 12px',
    borderRadius: '12px',
  },
  parlayDescription: {
    fontSize: '0.95rem',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: theme.spacing(2),
  },
  parlayPicksList: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
    marginBottom: theme.spacing(2),
  },
  parlayPickItem: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(2),
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    padding: theme.spacing(1.5),
    borderRadius: '12px',
    border: '1px solid rgba(255, 255, 255, 0.2)',
  },
  parlayPickNumber: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    color: '#d97706',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 'bold',
    fontSize: '1rem',
    flexShrink: 0,
  },
  parlayPickDetails: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
  },
  parlayPickGame: {
    fontSize: '1rem',
    fontWeight: 'bold',
    color: '#ffffff',
  },
  parlayPickBet: {
    fontSize: '0.9rem',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  parlayPickType: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: '0.85rem',
  },
  parlayPickValue: {
    fontWeight: 'bold',
  },
  parlayPickConfidence: {
    fontSize: '1.1rem',
    fontWeight: 'bold',
    color: '#ffffff',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    padding: '6px 12px',
    borderRadius: '12px',
    flexShrink: 0,
  },
  parlayCombinedOdds: {
    textAlign: 'center',
    fontSize: '1.3rem',
    fontWeight: 'bold',
    color: '#ffffff',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    padding: theme.spacing(1.5),
    borderRadius: '12px',
    border: '1px solid rgba(255, 255, 255, 0.3)',
  },
  gamesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(500px, 1fr))',
    gap: theme.spacing(3),
  },
  gameCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '12px',
    padding: theme.spacing(3),
    transition: 'transform 0.2s, box-shadow 0.2s',
    '&:hover': {
      transform: 'translateY(-4px)',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
  },
  gameHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing(2),
    paddingBottom: theme.spacing(2),
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
  },
  gameTime: {
    fontSize: '1.1rem',
    fontWeight: '600',
    color: '#60a5fa',
  },
  matchup: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing(3),
    gap: theme.spacing(2),
  },
  team: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
  },
  teamName: {
    fontSize: '1.3rem',
    fontWeight: 'bold',
    color: '#ffffff',
  },
  teamStats: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    fontSize: '0.85rem',
    color: 'rgba(255, 255, 255, 0.6)',
  },
  statRank: {
    color: 'rgba(255, 255, 255, 0.5)',
  },
  atSymbol: {
    fontSize: '1.5rem',
    color: 'rgba(255, 255, 255, 0.4)',
    fontWeight: 'bold',
  },
  oddsSection: {
    display: 'flex',
    justifyContent: 'space-around',
    padding: theme.spacing(2),
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: theme.borderRadius,
    marginBottom: theme.spacing(3),
  },
  oddsItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
  },
  oddsLabel: {
    fontSize: '0.75rem',
    color: 'rgba(255, 255, 255, 0.5)',
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  oddsValue: {
    fontSize: '1.1rem',
    fontWeight: 'bold',
    color: '#ffffff',
  },
  predictions: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
  },
  predictionsTitle: {
    fontSize: '1.2rem',
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: theme.spacing(1),
  },
  gameBestBet: {
    padding: theme.spacing(1.5),
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    border: '1px solid rgba(34, 197, 94, 0.4)',
    borderRadius: theme.borderRadius,
    color: '#22c55e',
    fontWeight: '600',
    fontSize: '0.95rem',
    textAlign: 'center',
  },
  predictionItem: {
    padding: theme.spacing(2),
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: theme.borderRadius,
    border: '1px solid rgba(255, 255, 255, 0.05)',
    transition: 'all 0.3s ease',
  },
  highlightedBet: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    border: '2px solid #22c55e',
    boxShadow: '0 0 20px rgba(34, 197, 94, 0.2)',
  },
  predictionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing(1),
  },
  predictionType: {
    fontSize: '0.9rem',
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    textTransform: 'uppercase',
  },
  confidence: {
    fontSize: '0.75rem',
    padding: '4px 8px',
    borderRadius: '12px',
    fontWeight: '600',
    color: '#000000',
  },
  pick: {
    fontSize: '1.3rem',
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: theme.spacing(0.5),
  },
  reasoning: {
    fontSize: '0.85rem',
    color: 'rgba(255, 255, 255, 0.6)',
    lineHeight: '1.4',
  },
  quickAddSection: {
    marginTop: theme.spacing(2),
    paddingTop: theme.spacing(2),
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
  },
  quickAddToggle: {
    padding: theme.spacing(1.5),
    backgroundColor: '#1890ff',
    color: '#ffffff',
    border: 'none',
    borderRadius: theme.borderRadius,
    fontSize: '0.95rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    '&:hover': {
      backgroundColor: '#40a9ff',
      transform: 'translateY(-2px)',
      boxShadow: '0 4px 12px rgba(24, 144, 255, 0.4)',
    },
  },
  betSelector: {
    padding: theme.spacing(2),
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: theme.borderRadius,
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
  },
  betSelectorTitle: {
    fontSize: '0.9rem',
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: theme.spacing(1),
  },
  betOptionGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
  },
  betOptionLabel: {
    fontSize: '0.85rem',
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: theme.spacing(0.5),
  },
  betOptionsGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
  },
  betOptionRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing(1),
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: theme.borderRadius,
    border: '1px solid rgba(255, 255, 255, 0.1)',
    transition: 'all 0.2s ease',
    '&:hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
  },
  betOptionTeam: {
    fontSize: '0.9rem',
    fontWeight: '500',
    color: '#ffffff',
    flex: 1,
  },
  betActionButtons: {
    display: 'flex',
    gap: theme.spacing(0.5),
  },
  betActionButton: {
    padding: '6px 12px',
    backgroundColor: '#1890ff',
    color: '#ffffff',
    border: 'none',
    borderRadius: '4px',
    fontSize: '0.8rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    '&:hover': {
      backgroundColor: '#40a9ff',
      transform: 'scale(1.05)',
    },
  },
  betActionButtonParlay: {
    padding: '6px 12px',
    backgroundColor: '#52c41a',
    color: '#ffffff',
    border: 'none',
    borderRadius: '4px',
    fontSize: '0.8rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    '&:hover': {
      backgroundColor: '#73d13d',
      transform: 'scale(1.05)',
    },
  },
  betOptions: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: theme.spacing(1),
  },
  betOption: {
    padding: theme.spacing(1),
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    color: '#ffffff',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: theme.borderRadius,
    fontSize: '0.85rem',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    textAlign: 'left',
    '&:hover': {
      backgroundColor: 'rgba(24, 144, 255, 0.2)',
      borderColor: '#1890ff',
      transform: 'translateY(-1px)',
    },
  },
  parlaySection: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
    marginTop: theme.spacing(1),
  },
  quickAddParlayButton: {
    padding: theme.spacing(1.5),
    backgroundColor: '#52c41a',
    color: '#ffffff',
    border: 'none',
    borderRadius: theme.borderRadius,
    fontSize: '0.9rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    '&:hover': {
      backgroundColor: '#73d13d',
      transform: 'translateY(-2px)',
      boxShadow: '0 4px 12px rgba(82, 196, 26, 0.4)',
    },
  },
  goToParlayButton: {
    width: '100%',
    padding: theme.spacing(1.5),
    backgroundColor: '#722ed1',
    color: '#ffffff',
    border: 'none',
    borderRadius: theme.borderRadius,
    fontSize: '1rem',
    fontWeight: '700',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    '&:hover': {
      backgroundColor: '#9254de',
      transform: 'translateY(-2px)',
      boxShadow: '0 6px 16px rgba(114, 46, 209, 0.5)',
    },
  },
  noGames: {
    textAlign: 'center',
    padding: theme.spacing(8),
    fontSize: '1.2rem',
    color: 'rgba(255, 255, 255, 0.5)',
  },
}));
