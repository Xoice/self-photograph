import { createTheme } from '@mui/material/styles';

const xoiceTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#E0A458',
    },
    background: {
      default: '#050505',
      paper: '#080808',
    },
    text: {
      primary: '#EAEAEA',
      secondary: '#9E9E9E',
    },
  },
  typography: {
    fontFamily: "'Space Grotesk', 'Noto Sans SC', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif",
    h1: {
      fontWeight: 600,
      textTransform: 'none',
      letterSpacing: '0',
    },
    h2: {
      fontWeight: 600,
      textTransform: 'none',
      letterSpacing: '0.01em',
    },
    button: {
      fontFamily: "'Space Grotesk', 'Noto Sans SC', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif",
    },
  },
  transitions: {
    easing: {
      easeInOut: 'cubic-bezier(0.165, 0.84, 0.44, 1)',
      easeOut: 'cubic-bezier(0.165, 0.84, 0.44, 1)',
      easeIn: 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
      sharp: 'cubic-bezier(0.165, 0.84, 0.44, 1)',
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          '@media (hover: hover) and (pointer: fine)': {
            cursor: 'none',
          },
          overflowX: 'hidden',
        },
        '@media (hover: hover) and (pointer: fine)': {
          'body a, body button, body [role="button"], body .MuiButtonBase-root, body .MuiChip-root': {
            cursor: 'none',
          },
        },
        '*:focus-visible': {
          outline: '2px solid #E0A458',
          outlineOffset: '2px',
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          cursor: 'auto',
        },
      },
    },
    MuiButtonBase: {
      styleOverrides: {
        root: {
          '&.Mui-focusVisible, &:focus-visible': {
            outline: '2px solid #E0A458',
            outlineOffset: '2px',
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          '&.Mui-focusVisible, &:focus-visible': {
            outline: '2px solid #E0A458',
            outlineOffset: '2px',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          '&.Mui-focusVisible, &:focus-visible': {
            outline: '2px solid #E0A458',
            outlineOffset: '2px',
          },
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          '&.Mui-focusVisible, &:focus-visible': {
            outline: '2px solid #E0A458',
            outlineOffset: '2px',
          },
          borderRadius: 0,
          textTransform: 'none',
          fontWeight: 500,
          letterSpacing: '0.04em',
          padding: '0.75rem 1.75rem',
          border: '1px solid #EAEAEA',
          color: '#EAEAEA',
          fontSize: '0.85rem',
          transition: 'all 0.25s cubic-bezier(0.165, 0.84, 0.44, 1)',
          '&:hover': {
            backgroundColor: '#EAEAEA',
            color: '#050505',
            borderColor: '#EAEAEA',
          },
        },
        contained: {
          border: 'none',
          bgcolor: 'primary.main',
          color: '#050505',
          '&:hover': {
            bgcolor: 'primary.main',
            filter: 'brightness(1.1)',
            boxShadow: '0 0 20px rgba(224,164,88,0.3)',
          },
          '&.Mui-disabled': {
            bgcolor: 'rgba(224,164,88,0.3)',
            color: 'rgba(0,0,0,0.5)',
          },
        },
        outlined: {
          borderColor: 'rgba(234,234,234,0.2)',
          '&:hover': {
            borderColor: 'primary.main',
            bgcolor: 'rgba(224,164,88,0.08)',
            color: 'primary.main',
          },
        },
      },
    },
  },
});

export default xoiceTheme;
