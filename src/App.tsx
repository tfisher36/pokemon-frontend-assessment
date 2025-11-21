import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PokemonListPage } from './screens/PokemonListPage';
import { LayoutWrapper } from './LayoutWrapper';
import { ApolloProvider } from '@apollo/client/react';
import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';
import { HomePage } from './screens/HomePage';

const client = new ApolloClient({
  link: new HttpLink({
    // Use a relative path that the Vite dev-server proxies to the external API.
    uri: '/graphql',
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
        </Route>
      </Routes>
    </BrowserRouter>
  </ApolloProvider>
);

export default App;
