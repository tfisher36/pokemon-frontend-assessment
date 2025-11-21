import React from 'react';
import { act, fireEvent, render } from 'src/test-utils';
import { PokemonListPage } from './PokemonListPage';
import { useNavigate } from 'react-router-dom';

jest.mock('src/hooks/useGetPokemons', () => ({
  useGetPokemons: jest.fn().mockReturnValue({
    data: [
      { id: '1', name: 'Bulbasaur' },
      { id: '2', name: 'Charmander' },
    ],
  }),
}));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: jest.fn(),
}));

describe('PokemonListPage', () => {
  test('it renders', () => {
    const { getByText } = render(<PokemonListPage />);
    getByText('Bulbasaur');
    getByText('Charmander');
  });

  test('clicking on a pokemon calls navigate', async () => {
    const mockNavigate = jest.fn();
    (useNavigate as jest.Mock).mockReturnValue(mockNavigate);
    const { getByText, user } = render(<PokemonListPage />);

    await act(async () => {
      await user.click(getByText('Bulbasaur'));
    });

    expect(mockNavigate).toHaveBeenCalledWith('/pokemon/1');
  });

  test('typing in the search bar filters the results', async () => {
    const { getByPlaceholderText, queryByText } = render(<PokemonListPage />);
    const searchInput = getByPlaceholderText('Search Pokémon');

    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Charmander' } });
    });

    expect(queryByText('Bulbasaur')).toBeNull();
    expect(queryByText('Charmander')).toBeInTheDocument();
  });
});
