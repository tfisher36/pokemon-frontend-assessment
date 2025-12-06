import React, { useState } from 'react';
import { tss } from '../tss';
import { useNCAAGames } from '../hooks/useNCAAGames';
import { Navigation } from '../components/Navigation';
import {
  findHedgeOpportunities,
  calculateArbitrage,
  type HedgeOpportunity,
} from '../utils/hedging';

export const HedgingCalculator: React.FC = () => {
  const { classes } = useStyles();
  const { games, loading } = useNCAAGames();

  const [selectedGame, setSelectedGame] = useState<string>('');
  const [betType, setBetType] = useState<'spread' | 'moneyline' | 'overUnder'>('moneyline');
  const [betPick, setBetPick] = useState<string>('');
  const [betOdds, setBetOdds] = useState<string>('-110');
  const [betStake, setBetStake] = useState<string>('100');
  const [hedgeResult, setHedgeResult] = useState<HedgeOpportunity | null>(null);

  const selectedGameData = games.find((g) => g.id === selectedGame);

  const calculateHedge = () => {
    if (!selectedGameData || !betPick || !betOdds || !betStake) {
      return;
    }

    const result = findHedgeOpportunities(selectedGameData, {
      type: betType,
      pick: betPick,
      odds: parseInt(betOdds, 10),
      stake: parseFloat(betStake),
    });

    setHedgeResult(result);
  };

  const calculateArb = () => {
    if (!selectedGameData || !selectedGameData.homeOdds || !selectedGameData.awayOdds) {
      return;
    }

    const result = calculateArbitrage(selectedGameData, parseFloat(betStake));
    if (result?.isArbitrage) {
      // eslint-disable-next-line no-alert
      alert(
        `🎰 ARBITRAGE FOUND!\n\nBet $${result.homeStake.toFixed(2)} on ${selectedGameData.homeTeam}\nBet $${result.awayStake.toFixed(2)} on ${selectedGameData.awayTeam}\n\nGuaranteed Profit: $${result.guaranteedProfit.toFixed(2)} (${result.roi.toFixed(2)}% ROI)`,
      );
    } else {
      // eslint-disable-next-line no-alert
      alert('No arbitrage opportunity found for this game.');
    }
  };

  if (loading) {
    return (
      <>
        <Navigation />
        <div className={classes.container}>
          <div className={classes.loading}>Loading games...</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navigation />
      <div className={classes.container}>
        <header className={classes.header}>
          <h1 className={classes.title}>💰 Bet Hedging Calculator</h1>
          <p className={classes.subtitle}>
            Calculate optimal hedge bets to lock in profit or reduce risk
          </p>
        </header>

        <div className={classes.calculator}>
          <div className={classes.section}>
            <h3 className={classes.sectionTitle}>1. Select Game</h3>
            <select
              value={selectedGame}
              onChange={(e) => {
                setSelectedGame(e.target.value);
                setBetPick('');
              }}
              className={classes.select}
            >
              <option value="">-- Choose a game --</option>
              {games.map((game) => (
                <option key={game.id} value={game.id}>
                  {game.awayTeam} @ {game.homeTeam}
                </option>
              ))}
            </select>
          </div>

          {selectedGameData && (
            <>
              <div className={classes.section}>
                <h3 className={classes.sectionTitle}>2. Original Bet Details</h3>

                <div className={classes.formGroup}>
                  {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
                  <label htmlFor="bet-type" className={classes.label}>
                    Bet Type
                  </label>
                  <select
                    id="bet-type"
                    value={betType}
                    onChange={(e) => {
                      setBetType(e.target.value as 'spread' | 'moneyline' | 'overUnder');
                      setBetPick('');
                    }}
                    className={classes.select}
                  >
                    <option value="moneyline">Moneyline</option>
                    <option value="spread">Spread</option>
                    <option value="overUnder">Over/Under</option>
                  </select>
                </div>

                <div className={classes.formGroup}>
                  {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
                  <label htmlFor="bet-pick" className={classes.label}>
                    Your Pick
                  </label>
                  <select
                    id="bet-pick"
                    value={betPick}
                    onChange={(e) => setBetPick(e.target.value)}
                    className={classes.select}
                  >
                    <option value="">-- Select pick --</option>
                    {betType === 'moneyline' && (
                      <>
                        <option value={selectedGameData.homeTeam}>
                          {selectedGameData.homeTeam}{' '}
                          {selectedGameData.homeOdds
                            ? `(${selectedGameData.homeOdds > 0 ? '+' : ''}${selectedGameData.homeOdds})`
                            : ''}
                        </option>
                        <option value={selectedGameData.awayTeam}>
                          {selectedGameData.awayTeam}{' '}
                          {selectedGameData.awayOdds
                            ? `(${selectedGameData.awayOdds > 0 ? '+' : ''}${selectedGameData.awayOdds})`
                            : ''}
                        </option>
                      </>
                    )}
                    {betType === 'spread' && (
                      <>
                        <option value={`${selectedGameData.homeTeam} spread`}>
                          {selectedGameData.homeTeam}{' '}
                          {selectedGameData.spreadHome !== undefined
                            ? `(${selectedGameData.spreadHome > 0 ? '+' : ''}${selectedGameData.spreadHome})`
                            : ''}
                        </option>
                        <option value={`${selectedGameData.awayTeam} spread`}>
                          {selectedGameData.awayTeam}{' '}
                          {selectedGameData.spreadAway !== undefined
                            ? `(${selectedGameData.spreadAway > 0 ? '+' : ''}${selectedGameData.spreadAway})`
                            : ''}
                        </option>
                      </>
                    )}
                    {betType === 'overUnder' && (
                      <>
                        <option value={`Over ${selectedGameData.overUnder}`}>
                          Over {selectedGameData.overUnder}
                        </option>
                        <option value={`Under ${selectedGameData.overUnder}`}>
                          Under {selectedGameData.overUnder}
                        </option>
                      </>
                    )}
                  </select>
                </div>

                <div className={classes.inputRow}>
                  <div className={classes.formGroup}>
                    {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
                    <label htmlFor="bet-stake" className={classes.label}>
                      Stake ($)
                    </label>
                    <input
                      id="bet-stake"
                      type="number"
                      value={betStake}
                      onChange={(e) => setBetStake(e.target.value)}
                      className={classes.input}
                      placeholder="100"
                    />
                  </div>

                  <div className={classes.formGroup}>
                    {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
                    <label htmlFor="bet-odds" className={classes.label}>
                      Odds (American)
                    </label>
                    <input
                      id="bet-odds"
                      type="number"
                      value={betOdds}
                      onChange={(e) => setBetOdds(e.target.value)}
                      className={classes.input}
                      placeholder="-110"
                    />
                  </div>
                </div>

                <div className={classes.buttonRow}>
                  <button onClick={calculateHedge} className={classes.calculateButton}>
                    Calculate Hedge
                  </button>
                  <button onClick={calculateArb} className={classes.arbButton}>
                    Check Arbitrage
                  </button>
                </div>
              </div>

              {hedgeResult && (
                <div className={classes.results}>
                  <h3 className={classes.sectionTitle}>Hedge Recommendation</h3>

                  <div className={classes.recommendation}>{hedgeResult.recommendation}</div>

                  <div className={classes.detailsGrid}>
                    <div className={classes.betCard}>
                      <div className={classes.betCardTitle}>Original Bet</div>
                      <div className={classes.betCardContent}>
                        <div className={classes.betDetail}>
                          <span className={classes.betLabel}>Pick:</span>
                          <span className={classes.betValue}>{hedgeResult.originalBet.pick}</span>
                        </div>
                        <div className={classes.betDetail}>
                          <span className={classes.betLabel}>Stake:</span>
                          <span className={classes.betValue}>
                            ${hedgeResult.originalBet.stake.toFixed(2)}
                          </span>
                        </div>
                        <div className={classes.betDetail}>
                          <span className={classes.betLabel}>Odds:</span>
                          <span className={classes.betValue}>
                            {hedgeResult.originalBet.odds > 0 ? '+' : ''}
                            {hedgeResult.originalBet.odds}
                          </span>
                        </div>
                        <div className={classes.betDetail}>
                          <span className={classes.betLabel}>To Win:</span>
                          <span className={classes.betValue}>
                            $
                            {(
                              hedgeResult.originalBet.potentialPayout -
                              hedgeResult.originalBet.stake
                            ).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className={classes.betCard}>
                      <div className={classes.betCardTitle}>Hedge Bet</div>
                      <div className={classes.betCardContent}>
                        <div className={classes.betDetail}>
                          <span className={classes.betLabel}>Pick:</span>
                          <span className={classes.betValue}>{hedgeResult.hedgeBet.pick}</span>
                        </div>
                        <div className={classes.betDetail}>
                          <span className={classes.betLabel}>Stake:</span>
                          <span className={classes.betValue}>
                            ${hedgeResult.hedgeBet.recommendedStake.toFixed(2)}
                          </span>
                        </div>
                        <div className={classes.betDetail}>
                          <span className={classes.betLabel}>Odds:</span>
                          <span className={classes.betValue}>
                            {hedgeResult.hedgeBet.odds > 0 ? '+' : ''}
                            {hedgeResult.hedgeBet.odds}
                          </span>
                        </div>
                        <div className={classes.betDetail}>
                          <span className={classes.betLabel}>To Win:</span>
                          <span className={classes.betValue}>
                            $
                            {(
                              hedgeResult.hedgeBet.potentialPayout -
                              hedgeResult.hedgeBet.recommendedStake
                            ).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className={classes.outcomeCard}>
                    <h4 className={classes.outcomeTitle}>Profit Scenarios</h4>
                    <div className={classes.outcomeContent}>
                      {hedgeResult.outcome.guaranteedProfit !== undefined && (
                        <div className={classes.outcomeRow}>
                          <span className={classes.outcomeLabel}>✅ Guaranteed Profit:</span>
                          <span className={classes.outcomeValueGood}>
                            ${hedgeResult.outcome.guaranteedProfit.toFixed(2)}
                          </span>
                        </div>
                      )}
                      <div className={classes.outcomeRow}>
                        <span className={classes.outcomeLabel}>Minimum Profit:</span>
                        <span
                          className={
                            hedgeResult.outcome.minimumProfit >= 0
                              ? classes.outcomeValueGood
                              : classes.outcomeValueBad
                          }
                        >
                          ${hedgeResult.outcome.minimumProfit.toFixed(2)}
                        </span>
                      </div>
                      <div className={classes.outcomeRow}>
                        <span className={classes.outcomeLabel}>Maximum Profit:</span>
                        <span className={classes.outcomeValueGood}>
                          ${hedgeResult.outcome.maximumProfit.toFixed(2)}
                        </span>
                      </div>
                      <div className={classes.outcomeRow}>
                        <span className={classes.outcomeLabel}>Total Risk:</span>
                        <span className={classes.outcomeValue}>
                          $
                          {(
                            hedgeResult.originalBet.stake + hedgeResult.hedgeBet.recommendedStake
                          ).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {!selectedGameData && (
            <div className={classes.emptyState}>
              <p>Select a game to get started with hedging calculations</p>
            </div>
          )}
        </div>

        <div className={classes.infoSection}>
          <h3 className={classes.infoTitle}>About Bet Hedging</h3>
          <div className={classes.infoContent}>
            <p>
              <strong>Hedging</strong> involves placing a bet on the opposite outcome of your
              original bet to:
            </p>
            <ul>
              <li>Lock in guaranteed profit (if odds have shifted favorably)</li>
              <li>Reduce potential loss (risk management)</li>
              <li>Secure partial profit before game completion</li>
            </ul>
            <p>
              <strong>Arbitrage</strong> exploits odds differences between sportsbooks to guarantee
              profit regardless of outcome.
            </p>
            <p>
              <strong>Middle</strong> opportunities occur when you can bet both sides of a spread
              and win both if the final margin falls in the middle.
            </p>
          </div>
        </div>
      </div>
    </>
  );
};

const useStyles = tss.create(({ theme }) => ({
  container: {
    maxWidth: '1200px',
    margin: '0 auto',
    padding: theme.spacing(4),
    minHeight: '100vh',
  },
  header: {
    textAlign: 'center',
    marginBottom: theme.spacing(4),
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
  },
  loading: {
    textAlign: 'center',
    padding: theme.spacing(8),
    fontSize: '1.2rem',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  calculator: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: theme.spacing(4),
    border: '1px solid rgba(255, 255, 255, 0.1)',
    marginBottom: theme.spacing(4),
  },
  section: {
    marginBottom: theme.spacing(4),
    '&:last-child': {
      marginBottom: 0,
    },
  },
  sectionTitle: {
    fontSize: '1.3rem',
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 0,
    marginBottom: theme.spacing(2),
  },
  select: {
    width: '100%',
    padding: theme.spacing(1.5),
    fontSize: '1rem',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: '8px',
    color: '#ffffff',
    cursor: 'pointer',
    '&:focus': {
      outline: 'none',
      borderColor: '#60a5fa',
    },
  },
  formGroup: {
    marginBottom: theme.spacing(2),
  },
  label: {
    display: 'block',
    fontSize: '0.9rem',
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: theme.spacing(0.5),
  },
  inputRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: theme.spacing(2),
  },
  input: {
    width: '100%',
    padding: theme.spacing(1.5),
    fontSize: '1rem',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: '8px',
    color: '#ffffff',
    '&:focus': {
      outline: 'none',
      borderColor: '#60a5fa',
    },
  },
  buttonRow: {
    display: 'flex',
    gap: theme.spacing(2),
    marginTop: theme.spacing(3),
  },
  calculateButton: {
    flex: 1,
    padding: theme.spacing(1.5),
    fontSize: '1.1rem',
    fontWeight: 'bold',
    backgroundColor: '#10b981',
    color: '#ffffff',
    border: 'none',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    '&:hover': {
      backgroundColor: '#059669',
      transform: 'translateY(-2px)',
    },
  },
  arbButton: {
    flex: 1,
    padding: theme.spacing(1.5),
    fontSize: '1.1rem',
    fontWeight: 'bold',
    backgroundColor: '#f59e0b',
    color: '#ffffff',
    border: 'none',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    '&:hover': {
      backgroundColor: '#d97706',
      transform: 'translateY(-2px)',
    },
  },
  results: {
    marginTop: theme.spacing(4),
    paddingTop: theme.spacing(4),
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
  },
  recommendation: {
    padding: theme.spacing(2),
    backgroundColor: 'rgba(96, 165, 250, 0.1)',
    border: '2px solid #60a5fa',
    borderRadius: '12px',
    fontSize: '1.1rem',
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: theme.spacing(3),
  },
  detailsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: theme.spacing(2),
    marginBottom: theme.spacing(3),
  },
  betCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '12px',
    padding: theme.spacing(2),
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  betCardTitle: {
    fontSize: '1rem',
    fontWeight: 'bold',
    color: '#60a5fa',
    marginBottom: theme.spacing(1.5),
    textTransform: 'uppercase',
  },
  betCardContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
  },
  betDetail: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  betLabel: {
    fontSize: '0.9rem',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  betValue: {
    fontSize: '1rem',
    fontWeight: 600,
    color: '#ffffff',
  },
  outcomeCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: '12px',
    padding: theme.spacing(2),
    border: '1px solid rgba(16, 185, 129, 0.3)',
  },
  outcomeTitle: {
    fontSize: '1.1rem',
    fontWeight: 'bold',
    color: '#10b981',
    margin: 0,
    marginBottom: theme.spacing(1.5),
  },
  outcomeContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
  },
  outcomeRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing(1),
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: '8px',
  },
  outcomeLabel: {
    fontSize: '0.95rem',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  outcomeValue: {
    fontSize: '1.1rem',
    fontWeight: 'bold',
    color: '#ffffff',
  },
  outcomeValueGood: {
    fontSize: '1.1rem',
    fontWeight: 'bold',
    color: '#10b981',
  },
  outcomeValueBad: {
    fontSize: '1.1rem',
    fontWeight: 'bold',
    color: '#ef4444',
  },
  emptyState: {
    textAlign: 'center',
    padding: theme.spacing(8),
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: '1.1rem',
  },
  infoSection: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: theme.spacing(3),
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  infoTitle: {
    fontSize: '1.3rem',
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 0,
    marginBottom: theme.spacing(2),
  },
  infoContent: {
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: '1.6',
    '& p': {
      marginBottom: theme.spacing(1.5),
    },
    '& ul': {
      marginLeft: theme.spacing(3),
      marginBottom: theme.spacing(1.5),
    },
    '& li': {
      marginBottom: theme.spacing(0.5),
    },
    '& strong': {
      color: '#60a5fa',
      fontWeight: 600,
    },
  },
}));
