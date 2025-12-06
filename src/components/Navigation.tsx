import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { tss } from '../tss';

export const Navigation: React.FC = () => {
  const { classes } = useStyles();
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className={classes.nav}>
      <div className={classes.navContainer}>
        <Link to="/" className={`${classes.navLink} ${isActive('/') ? classes.navLinkActive : ''}`}>
          🏠 Home
        </Link>
        <Link
          to="/basketball"
          className={`${classes.navLink} ${isActive('/basketball') ? classes.navLinkActive : ''}`}
        >
          🏀 Predictions
        </Link>
        <Link
          to="/tracking"
          className={`${classes.navLink} ${isActive('/tracking') ? classes.navLinkActive : ''}`}
        >
          📊 Tracking
        </Link>
        <Link
          to="/bets"
          className={`${classes.navLink} ${isActive('/bets') ? classes.navLinkActive : ''}`}
        >
          💰 Bets
        </Link>
        <Link
          to="/backtest"
          className={`${classes.navLink} ${isActive('/backtest') ? classes.navLinkActive : ''}`}
        >
          📈 Backtest
        </Link>
        <Link
          to="/hedge"
          className={`${classes.navLink} ${isActive('/hedge') ? classes.navLinkActive : ''}`}
        >
          🔄 Hedge
        </Link>
      </div>
    </nav>
  );
};

const useStyles = tss.create(() => ({
  nav: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    padding: '0',
    position: 'sticky',
    top: 0,
    zIndex: 1000,
    backdropFilter: 'blur(10px)',
  },
  navContainer: {
    maxWidth: '1400px',
    margin: '0 auto',
    display: 'flex',
    gap: '4px',
    padding: '8px 16px',
    overflowX: 'auto',
    '&::-webkit-scrollbar': {
      height: '4px',
    },
    '&::-webkit-scrollbar-track': {
      background: 'transparent',
    },
    '&::-webkit-scrollbar-thumb': {
      background: 'rgba(255, 255, 255, 0.2)',
      borderRadius: '4px',
    },
  },
  navLink: {
    padding: '10px 20px',
    borderRadius: '8px',
    color: 'rgba(255, 255, 255, 0.7)',
    textDecoration: 'none',
    fontSize: '0.95rem',
    fontWeight: 500,
    transition: 'all 0.2s',
    whiteSpace: 'nowrap',
    '&:hover': {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      color: '#ffffff',
    },
  },
  navLinkActive: {
    backgroundColor: 'rgba(96, 165, 250, 0.2)',
    color: '#60a5fa',
    '&:hover': {
      backgroundColor: 'rgba(96, 165, 250, 0.3)',
      color: '#60a5fa',
    },
  },
}));
