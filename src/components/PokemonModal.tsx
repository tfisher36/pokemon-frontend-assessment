import React from 'react';
import { useNavigate } from 'react-router-dom';
import { tss } from '../tss';
import { useGetPokemonDetails } from '../hooks/useGetPokemonDetails';

interface PokemonModalProps {
  pokemonId: string;
  isOpen: boolean;
}

export const PokemonModal: React.FC<PokemonModalProps> = ({ pokemonId, isOpen }) => {
  const { classes } = useStyles();
  const navigate = useNavigate();
  const { data: pokemon, loading, error } = useGetPokemonDetails(pokemonId);

  const handleClose = () => {
    navigate('/list');
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      handleClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className={classes.backdrop}
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      role="button"
      aria-label="Close modal"
      tabIndex={0}
    >
      <div className={classes.modal} role="dialog" aria-modal="true">
        <button onClick={handleClose} className={classes.closeButton}>
          ✕
        </button>

        {loading && <div className={classes.loading}>Loading Pokemon details...</div>}

        {error && !pokemon && (
          <div className={classes.error}>Failed to load Pokemon details. Please try again.</div>
        )}

        {pokemon && (
          <div className={classes.content}>
            <div className={classes.header}>
              {pokemon.sprite && (
                <img src={pokemon.sprite} alt={pokemon.name} className={classes.image} />
              )}
              <div className={classes.basicInfo}>
                <h1 className={classes.name}>{pokemon.name}</h1>
                <p className={classes.id}>#{pokemon.id}</p>
                <div className={classes.types}>
                  {pokemon.types.map((type) => (
                    <span key={type} className={classes.type}>
                      {type}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className={classes.details}>
              <div className={classes.physicalStats}>
                <h3 className={classes.sectionTitle}>Physical Stats</h3>
                <p className={classes.stat}>Height: {pokemon.height / 10} m</p>
                <p className={classes.stat}>Weight: {pokemon.weight / 10} kg</p>
                {pokemon.captureRate && (
                  <p className={classes.stat}>Capture Rate: {pokemon.captureRate}</p>
                )}
              </div>

              {pokemon.stats.length > 0 && (
                <div className={classes.battleStats}>
                  <h3 className={classes.sectionTitle}>Base Stats</h3>
                  {pokemon.stats.map((stat) => (
                    <div key={stat.name} className={classes.statRow}>
                      <span className={classes.statName}>{stat.name}</span>
                      <span className={classes.statValue}>{stat.baseStat}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const useStyles = tss.create(({ theme }) => ({
  backdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modal: {
    backgroundColor: theme.color.surface,
    borderRadius: theme.borderRadius,
    border: `1px solid ${theme.color.border}`,
    maxWidth: '600px',
    width: '90%',
    maxHeight: '80vh',
    overflow: 'auto',
    position: 'relative',
    padding: theme.spacing(3),
  },
  closeButton: {
    position: 'absolute',
    top: theme.spacing(1),
    right: theme.spacing(1),
    background: 'transparent',
    border: 'none',
    fontSize: '1.5rem',
    cursor: 'pointer',
    color: theme.color.text.primary,
    padding: theme.spacing(1),
    '&:hover': {
      backgroundColor: theme.color.border,
      borderRadius: '4px',
    },
  },
  loading: {
    textAlign: 'center',
    padding: theme.spacing(4),
    color: theme.color.text.primary,
  },
  error: {
    textAlign: 'center',
    padding: theme.spacing(4),
    color: theme.color.text.primary,
  },
  content: {
    paddingTop: theme.spacing(2),
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: theme.spacing(3),
    marginBottom: theme.spacing(3),
  },
  image: {
    width: '150px',
    height: '150px',
    objectFit: 'contain',
  },
  basicInfo: {
    flex: 1,
  },
  name: {
    margin: 0,
    fontSize: '2rem',
    fontWeight: 'bold',
    color: theme.color.text.primary,
    marginBottom: theme.spacing(1),
  },
  id: {
    margin: 0,
    fontSize: '1.2rem',
    color: theme.color.text.primary,
    marginBottom: theme.spacing(2),
  },
  types: {
    display: 'flex',
    gap: theme.spacing(1),
    flexWrap: 'wrap',
  },
  type: {
    padding: `${theme.spacing(0.5)} ${theme.spacing(1)}`,
    backgroundColor: theme.color.border,
    color: theme.color.text.primary,
    borderRadius: '20px',
    fontSize: '0.9rem',
  },
  details: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: theme.spacing(3),
  },
  physicalStats: {},
  battleStats: {},
  sectionTitle: {
    margin: 0,
    marginBottom: theme.spacing(2),
    fontSize: '1.3rem',
    fontWeight: 'bold',
    color: theme.color.text.primary,
  },
  stat: {
    margin: 0,
    marginBottom: theme.spacing(1),
    color: theme.color.text.primary,
  },
  statRow: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: theme.spacing(1),
  },
  statName: {
    color: theme.color.text.primary,
    textTransform: 'capitalize',
  },
  statValue: {
    color: theme.color.text.primary,
    fontWeight: 'bold',
  },
}));
