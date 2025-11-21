import React, { useState } from 'react';
import { tss } from '../tss';
import { useGetPokemons } from 'src/hooks/useGetPokemons';
import { useNavigate, useParams } from 'react-router-dom';
import { PokemonModal } from '../components/PokemonModal';

export const PokemonListPage: React.FC = () => {
  const { classes } = useStyles();
  const { data, loading, error } = useGetPokemons(); // Add loading and error states
  const navigate = useNavigate();
  const { pokemonId } = useParams<{ pokemonId?: string }>();
  const [search, setSearch] = useState<string>('');

  // Filter Pokémon based on the search input
  const filteredPokemons = data?.filter((pokemon) =>
    pokemon.name.toLowerCase().includes(search.toLowerCase()),
  );

  const handlePokemonClick = (id: string) => {
    navigate(`/pokemon/${id}`);
  };

  // Handle loading state
  if (loading) {
    return <div className={classes.loading}>Loading Pokémon...</div>;
  }

  // Handle error state
  if (error) {
    return <div className={classes.error}>Failed to load Pokémon. Please try again later.</div>;
  }

  // Handle empty state
  if (!filteredPokemons || filteredPokemons.length === 0) {
    if (search.trim()) {
      return (
        <div className={classes.root}>
          <input
            className={classes.search}
            type="text"
            placeholder="Search Pokémon"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className={classes.empty}>No Pokémon found matching &quot;{search}&quot;.</div>
        </div>
      );
    }
    return <div className={classes.empty}>No Pokémon found.</div>;
  }

  return (
    <div className={classes.root}>
      <input
        className={classes.search}
        type="text"
        placeholder="Search Pokémon"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <ul className={classes.list}>
        {filteredPokemons.map((pokemon) => (
          <li key={pokemon.id} className={classes.listItem}>
            <button
              type="button"
              className={classes.itemButton}
              onClick={() => handlePokemonClick(pokemon.id)}
            >
              {pokemon.sprite ? (
                <img src={pokemon.sprite} alt={pokemon.name} className={classes.pokemonImage} />
              ) : (
                <div className={classes.imagePlaceholder}>?</div>
              )}
              <div className={classes.pokemonDetails}>
                <h3 className={classes.pokemonName}>{pokemon.name}</h3>
                <p className={classes.pokemonNumber}>#{pokemon.id}</p>
                <p className={classes.pokemonTypes}>{pokemon.types?.join(', ')}</p>
              </div>
            </button>
          </li>
        ))}
      </ul>

      {pokemonId && <PokemonModal pokemonId={pokemonId} isOpen />}
    </div>
  );
};

const useStyles = tss.create(({ theme }) => ({
  root: {
    padding: theme.spacing(2),
  },
  search: {
    marginBottom: theme.spacing(2),
    padding: theme.spacing(1),
    width: '100%',
    border: `1px solid ${theme.color.border}`,
    borderRadius: theme.borderRadius,
  },
  list: {
    listStyle: 'none',
    padding: 0,
  },
  listItem: {
    marginBottom: theme.spacing(1),
  },
  itemButton: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    padding: theme.spacing(2),
    border: `1px solid ${theme.color.border}`,
    borderRadius: theme.borderRadius,
    background: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'background-color 0.3s',
    '&:hover': {
      backgroundColor: theme.color.surface,
    },
  },
  imagePlaceholder: {
    width: 50,
    height: 50,
    marginRight: theme.spacing(2),
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.border,
    color: theme.color.text.primary,
    borderRadius: 4,
    fontSize: '1.2rem',
  },
  pokemonImage: {
    width: 50,
    height: 50,
    marginRight: theme.spacing(2),
  },
  pokemonDetails: {
    display: 'flex',
    flexDirection: 'column',
  },
  pokemonName: {
    margin: 0,
    fontSize: '1.2rem',
    fontWeight: 'bold',
    color: theme.color.text.primary,
  },
  pokemonNumber: {
    margin: 0,
    fontSize: '0.9rem',
    color: theme.color.text.primary,
  },
  pokemonTypes: {
    margin: 0,
    fontSize: '0.9rem',
    color: theme.color.text.primary,
  },
  loading: {
    textAlign: 'center',
    fontSize: '1.5rem',
    color: theme.color.text.primary,
  },
  error: {
    textAlign: 'center',
    fontSize: '1.5rem',
    color: theme.color.text.primary,
  },
  empty: {
    textAlign: 'center',
    fontSize: '1.5rem',
    color: theme.color.text.primary,
  },
}));
