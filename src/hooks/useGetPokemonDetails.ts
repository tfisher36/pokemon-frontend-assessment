import { useQuery } from '@apollo/client/react';
import { GET_POKEMON_DETAILS } from './useGetPokemons';

export interface PokemonDetailData {
  id: string;
  name: string;
  sprite?: string;
  types: string[];
  weight: number;
  height: number;
  captureRate?: number;
  stats: Array<{
    name: string;
    baseStat: number;
  }>;
}

export const useGetPokemonDetails = (id: string) => {
  const { data, loading, error } = useQuery<{ pokemon: any[] }>(GET_POKEMON_DETAILS, {
    variables: { id: parseInt(id, 10) },
    skip: !id || Number.isNaN(parseInt(id, 10)),
  });

  // Log error for debugging
  if (error) {
    // eslint-disable-next-line no-console
    console.error('useGetPokemonDetails error:', error);
  }

  const pokemon = data?.pokemon?.[0];

  const mapped: PokemonDetailData | null = pokemon
    ? {
        id: pokemon.id,
        name: pokemon.pokemonspecy?.pokemonspeciesnames?.[0]?.name || '',
        sprite: pokemon.pokemonsprites?.[0]?.sprites || null,
        types:
          pokemon.pokemontypes?.map((t: any) => t.type?.typenames?.[0]?.name).filter(Boolean) || [],
        weight: pokemon.weight || 0,
        height: pokemon.height || 0,
        captureRate: pokemon.pokemonspecy?.capture_rate || undefined,
        stats:
          pokemon.pokemonstats?.map((stat: any) => ({
            name: stat.stat?.name || '',
            baseStat: stat.base_stat || 0,
          })) || [],
      }
    : null;

  // Development fallback: when upstream returns server errors during local dev
  if (error && process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.warn('useGetPokemonDetails: using development mock fallback due to error', error);

    const MOCK_POKEMON_DETAIL: PokemonDetailData = {
      id,
      name: `Mock Pokemon ${id}`,
      sprite: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
      types: ['Unknown'],
      weight: 65,
      height: 7,
      captureRate: 45,
      stats: [
        { name: 'hp', baseStat: 45 },
        { name: 'attack', baseStat: 49 },
        { name: 'defense', baseStat: 49 },
        { name: 'special-attack', baseStat: 65 },
        { name: 'special-defense', baseStat: 65 },
        { name: 'speed', baseStat: 45 },
      ],
    };

    return {
      data: MOCK_POKEMON_DETAIL,
      loading: false,
      error,
    };
  }

  return {
    data: mapped,
    loading,
    error,
  };
};
