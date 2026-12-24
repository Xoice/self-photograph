import { createTheme } from '@mui/material/styles';

const xoiceTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#E0A458',
    },
    background: {
      default: '#060606',
      paper: '#101010',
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
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          borderRadius: 0,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          cursor: 'auto',
          backgroundImage: 'none',
          bgcolor: '#101010',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 0,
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
          fontSize: '0.875rem',
          padding: '0.625rem 1.5rem',
          transition: 'background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease',
        },
        contained: {
          border: '1px solid transparent',
          bgcolor: 'primary.main',
          color: '#0A0A0A',
          '&:hover': {
            bgcolor: '#E8B269',
            boxShadow: 'none',
          },
          '&.Mui-disabled': {
            bgcolor: 'rgba(224,164,88,0.25)',
            color: 'rgba(255,255,255,0.5)',
            border: '1px solid transparent',
          },
        },
        outlined: {
          border: '1px solid rgba(234,234,234,0.24)',
          color: '#EAEAEA',
          bgcolor: 'transparent',
          '&:hover': {
            borderColor: 'primary.main',
            bgcolor: 'rgba(224,164,88,0.06)',
            color: 'primary.main',
          },
        },
        text: {
          border: 'none',
          bgcolor: 'transparent',
          color: 'text.secondary',
          padding: '0.5rem 0.75rem',
          '&:hover': {
            bgcolor: 'rgba(255,255,255,0.05)',
            color: 'primary.main',
            border: 'none',
          },
          '&.MuiButton-colorError, &.MuiButton-colorError:hover': {
            color: '#E08E86',
            bgcolor: 'transparent',
          },
        },
      },
    },
  },
});

export default xoiceTheme;
