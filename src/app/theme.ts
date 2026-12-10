'use client';

import { createTheme } from '@mui/material/styles';

// Spotify's design guidelines ask for the platform's default sans-serif with
// Helvetica Neue / Helvetica / Arial fallbacks, and a dark #191414-ish palette.
export const SPOTIFY_GREEN = '#1ED760';

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#FFFFFF', contrastText: '#121212' },
    secondary: { main: SPOTIFY_GREEN, contrastText: '#121212' },
    background: { default: '#121212', paper: '#191414' },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif',
    button: { textTransform: 'none', fontWeight: 700 },
  },
  components: {
    MuiButton: { styleOverrides: { root: { borderRadius: 500 } } },
    MuiCard: { styleOverrides: { root: { backgroundImage: 'none' } } },
  },
});

export default theme;
