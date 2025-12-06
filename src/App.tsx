import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PokemonListPage } from './screens/PokemonListPage';
import { BasketballPage } from './screens/BasketballPage';
import { BacktestingPage } from './screens/BacktestingPage';
import { HedgingCalculator } from './screens/HedgingCalculator';
import PredictionTrackingPage from './screens/PredictionTrackingPage';
import BetTrackerPage from './screens/BetTrackerPage';
import { LayoutWrapper } from './LayoutWrapper';
import { ApolloProvider } from '@apollo/client/react';
import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';
import { HomePage } from './screens/HomePage';

// Use the proxy in development, direct URL in production
const graphqlUri = import.meta.env.DEV
  ? '/graphql' // Development: use Vite proxy
  : 'https://graphql.pokeapi.co/v1beta2'; // Production: direct API call

const client = new ApolloClient({
  link: new HttpLink({
    uri: graphqlUri,
    fetchOptions: {
      mode: 'cors',
    },
  }),
  cache: new InMemoryCache(),
});

const App = () => (
  <ApolloProvider client={client}>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LayoutWrapper />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/list" element={<PokemonListPage />} />
          <Route path="/pokemon/:pokemonId" element={<PokemonListPage />} />
          <Route path="/basketball" element={<BasketballPage />} />
          <Route path="/backtest" element={<BacktestingPage />} />
          <Route path="/hedge" element={<HedgingCalculator />} />
          <Route path="/tracking" element={<PredictionTrackingPage />} />
          <Route path="/bets" element={<BetTrackerPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </ApolloProvider>
);

export default App;
