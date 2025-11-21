import { createTss } from 'tss-react';

function useContext() {
  const theme = {
    spacing: (factor: number) => `${factor * 8}px`,
    color: {
      surface: '#010c16ff',
      background: '#f11a1aff',
      text: {
        primary: '#6add87ff',
      },
      border: '#ebf2f3f3',
    },
    borderRadius: '4px',
  };

  return { theme };
}

export const { tss } = createTss({ useContext });

export const useStyles = tss.create({});
