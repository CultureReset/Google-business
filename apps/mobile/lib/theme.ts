import { useColorScheme } from 'react-native';

/**
 * The same palette as the web app, expressed as plain values. Keeping the two
 * in step by hand is deliberate: React Native has no CSS custom properties, and
 * a build step to share them would be more machinery than the colours are worth.
 */
const light = {
  canvas: '#ffffff',
  surface: '#ffffff',
  surface2: '#f6f8fa',
  surface3: '#eceff2',
  line: '#e3e7eb',
  ink: '#14181d',
  ink2: '#465361',
  ink3: '#6b7885',
  accent: '#1a6dd4',
  accentSoft: '#e8f1fd',
  accentInk: '#0f4c96',
  success: '#1a7f4b',
  successSoft: '#e6f5ed',
  warning: '#9a6300',
  warningSoft: '#fdf3e2',
  danger: '#c0362c',
  dangerSoft: '#fdecea',
  star: '#f0a63a',
  series: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4'],
  // Material specifics: the ripple that Android draws on press, and the
  // snackbar's inverted surface.
  rippleColor: 'rgba(20,24,29,0.10)',
  snackbar: '#2c3540',
  snackbarText: '#ffffff',
  snackbarAction: '#8fc0f5',
};

const dark: typeof light = {
  canvas: '#0e1216',
  surface: '#161b21',
  surface2: '#1c232a',
  surface3: '#242d36',
  line: '#2a333d',
  ink: '#eef2f6',
  ink2: '#a8b4c0',
  ink3: '#7f8c99',
  accent: '#61a0f0',
  accentSoft: '#17273d',
  accentInk: '#a9cdf8',
  success: '#4cc38a',
  successSoft: '#14291f',
  warning: '#e0a552',
  warningSoft: '#2b2114',
  danger: '#f0776c',
  dangerSoft: '#2e1815',
  star: '#f0a63a',
  series: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181'],
  rippleColor: 'rgba(238,242,246,0.12)',
  // In dark mode the snackbar inverts: a light surface needs dark text.
  snackbar: '#e4e9ee',
  snackbarText: '#14181d',
  snackbarAction: '#1a6dd4',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
