import React, { useState } from 'react';
import { tss } from '../tss';
import { runBacktest, generateBacktestReport, type BacktestResult } from '../utils/backtesting';
import { Navigation } from '../components/Navigation';

export const BacktestingPage: React.FC = () => {
  const { classes } = useStyles();
  const [startDate, setStartDate] = useState('2024-11-25');
  const [endDate, setEndDate] = useState('2024-12-01');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<BacktestResult[]>([]);
  const [metrics, setMetrics] = useState<any>(null);

  const handleRunBacktest = async () => {
    setLoading(true);
    setResults([]);
    setMetrics(null);

    try {
      const backtestResults = await runBacktest(startDate, endDate);
      setResults(backtestResults);
      const overallMetrics = generateBacktestReport(backtestResults);
      setMetrics(overallMetrics);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Backtest error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navigation />
      <div className={classes.container}>
        <header className={classes.header}>
          <h1 className={classes.title}>📊 Prediction Backtesting</h1>
          <p className={classes.subtitle}>
            Test prediction accuracy against historical game results
          </p>
        </header>

        <div className={classes.controls}>
          <div className={classes.dateInputs}>
            <div className={classes.inputGroup}>
              {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
              <label htmlFor="start-date" className={classes.label}>
                Start Date
              </label>
              <input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={classes.dateInput}
                max={new Date().toISOString().split('T')[0]}
              />
            </div>
            <div className={classes.inputGroup}>
              {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
              <label htmlFor="end-date" className={classes.label}>
                End Date
              </label>
              <input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={classes.dateInput}
                max={new Date().toISOString().split('T')[0]}
              />
            </div>
          </div>
          <button onClick={handleRunBacktest} disabled={loading} className={classes.runButton}>
            {loading ? 'Running Backtest...' : 'Run Backtest'}
          </button>
        </div>

        {loading && (
          <div className={classes.loadingSection}>
            <div className={classes.spinner} />
            <p>Analyzing historical games...</p>
          </div>
        )}

        {metrics && !loading && (
          <div className={classes.resultsSection}>
            <div className={classes.metricsGrid}>
              <div className={classes.metricCard}>
                <div className={classes.metricLabel}>Total Games</div>
                <div className={classes.metricValue}>{metrics.totalGames}</div>
              </div>
              <div className={classes.metricCard}>
                <div className={classes.metricLabel}>Moneyline Accuracy</div>
                <div className={classes.metricValue}>
                  {metrics.avgMoneylineAccuracy.toFixed(1)}%
                </div>
              </div>
              <div className={classes.metricCard}>
                <div className={classes.metricLabel}>Spread Accuracy</div>
                <div className={classes.metricValue}>{metrics.avgSpreadAccuracy.toFixed(1)}%</div>
              </div>
              <div className={classes.metricCard}>
                <div className={classes.metricLabel}>Over/Under Accuracy</div>
                <div className={classes.metricValue}>
                  {metrics.avgOverUnderAccuracy.toFixed(1)}%
                </div>
              </div>
            </div>

            <div className={classes.confidenceSection}>
              <h3 className={classes.sectionTitle}>Confidence Calibration</h3>
              <div className={classes.confidenceGrid}>
                <div className={classes.confidenceCard}>
                  <div className={classes.confidenceLabel}>When Correct</div>
                  <div className={classes.confidenceValue}>
                    {metrics.avgConfidenceWhenCorrect.toFixed(1)}%
                  </div>
                </div>
                <div className={classes.confidenceCard}>
                  <div className={classes.confidenceLabel}>When Incorrect</div>
                  <div className={classes.confidenceValue}>
                    {metrics.avgConfidenceWhenIncorrect.toFixed(1)}%
                  </div>
                </div>
                <div className={classes.confidenceCard}>
                  <div className={classes.confidenceLabel}>Calibration</div>
                  <div className={classes.confidenceValue}>
                    {(metrics.avgConfidenceWhenCorrect - metrics.avgMoneylineAccuracy).toFixed(1)}%{' '}
                    {metrics.avgConfidenceWhenCorrect > metrics.avgMoneylineAccuracy
                      ? 'over'
                      : 'under'}
                  </div>
                </div>
              </div>
            </div>

            <div className={classes.dailyResults}>
              <h3 className={classes.sectionTitle}>Daily Results</h3>
              {results.map((result) => (
                <div key={result.date} className={classes.dayCard}>
                  <div className={classes.dayHeader}>
                    <span className={classes.dayDate}>{result.date}</span>
                    <span className={classes.dayStats}>
                      {result.totalGames} games • {result.moneylineAccuracy.toFixed(1)}% accuracy
                    </span>
                  </div>
                  <div className={classes.gamesList}>
                    {result.results.map((game) => (
                      <div
                        key={`${result.date}-${game.game}`}
                        className={`${classes.gameResult} ${game.correct ? classes.correct : classes.incorrect}`}
                      >
                        <div className={classes.gameInfo}>
                          <div className={classes.gameName}>{game.game}</div>
                          <div className={classes.gameDetails}>
                            <span className={classes.prediction}>Predicted: {game.prediction}</span>
                            <span className={classes.actual}>Actual: {game.actual}</span>
                          </div>
                        </div>
                        <div className={classes.gameConfidence}>{game.confidence}% confidence</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && !metrics && (
          <div className={classes.emptyState}>
            <p>Select a date range and run a backtest to see results</p>
          </div>
        )}
      </div>
    </>
  );
};

const useStyles = tss.create(({ theme }) => ({
  container: {
    maxWidth: '1400px',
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
  controls: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: theme.spacing(3),
    marginBottom: theme.spacing(4),
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  dateInputs: {
    display: 'flex',
    gap: theme.spacing(3),
    marginBottom: theme.spacing(2),
  },
  inputGroup: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
  },
  label: {
    fontSize: '0.9rem',
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  dateInput: {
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
  runButton: {
    width: '100%',
    padding: theme.spacing(1.5),
    fontSize: '1.1rem',
    fontWeight: 'bold',
    backgroundColor: '#10b981',
    color: '#ffffff',
    border: 'none',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    '&:hover:not(:disabled)': {
      backgroundColor: '#059669',
      transform: 'translateY(-2px)',
    },
    '&:disabled': {
      opacity: 0.5,
      cursor: 'not-allowed',
    },
  },
  loadingSection: {
    textAlign: 'center',
    padding: theme.spacing(8),
    color: 'rgba(255, 255, 255, 0.7)',
  },
  spinner: {
    width: '50px',
    height: '50px',
    margin: '0 auto 20px',
    border: '4px solid rgba(255, 255, 255, 0.1)',
    borderTop: '4px solid #60a5fa',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  resultsSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(4),
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: theme.spacing(2),
  },
  metricCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '12px',
    padding: theme.spacing(3),
    border: '1px solid rgba(255, 255, 255, 0.1)',
    textAlign: 'center',
  },
  metricLabel: {
    fontSize: '0.9rem',
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: theme.spacing(1),
  },
  metricValue: {
    fontSize: '2rem',
    fontWeight: 'bold',
    color: '#10b981',
  },
  confidenceSection: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: theme.spacing(3),
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  sectionTitle: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 0,
    marginBottom: theme.spacing(2),
  },
  confidenceGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: theme.spacing(2),
  },
  confidenceCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '8px',
    padding: theme.spacing(2),
    textAlign: 'center',
  },
  confidenceLabel: {
    fontSize: '0.85rem',
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: theme.spacing(0.5),
  },
  confidenceValue: {
    fontSize: '1.5rem',
    fontWeight: 'bold',
    color: '#60a5fa',
  },
  dailyResults: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    padding: theme.spacing(3),
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  dayCard: {
    marginBottom: theme.spacing(3),
    '&:last-child': {
      marginBottom: 0,
    },
  },
  dayHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing(1.5),
    paddingBottom: theme.spacing(1),
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
  },
  dayDate: {
    fontSize: '1.2rem',
    fontWeight: 'bold',
    color: '#ffffff',
  },
  dayStats: {
    fontSize: '0.9rem',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  gamesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
  },
  gameResult: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing(1.5),
    borderRadius: '8px',
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  correct: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  incorrect: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  gameInfo: {
    flex: 1,
  },
  gameName: {
    fontSize: '1rem',
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: theme.spacing(0.5),
  },
  gameDetails: {
    display: 'flex',
    gap: theme.spacing(2),
    fontSize: '0.85rem',
  },
  prediction: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  actual: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  gameConfidence: {
    fontSize: '0.9rem',
    fontWeight: 'bold',
    color: '#60a5fa',
  },
  emptyState: {
    textAlign: 'center',
    padding: theme.spacing(8),
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: '1.1rem',
  },
}));
