/**
 * Theme/brand text that appears in the chrome around the game (home screen,
 * board stamp, deck). Change these when switching the game's context.
 */
export const BRAND = {
  /** Browser tab / PWA name (also update index.html <title>). */
  appName: 'Societies & AI',

  /** Home screen. */
  homeKicker: 'An educational board game for 4 teams',
  homeTitle: ['Societies', 'AI'] as const,
  homeTitleAmp: '&',
  homeTimelineAriaLabel: 'A short history of AI',
  /** A few real milestones that lead up to the game's start. */
  homeTimeline: [
    { year: 1950, text: 'Turing asks: can machines think?' },
    { year: 1956, text: 'The Dartmouth workshop names "Artificial Intelligence"' },
    { year: 1997, text: 'Deep Blue beats the world chess champion' },
    { year: 2012, text: 'Deep neural networks win at image recognition' },
    { year: 2016, text: 'A Go program defeats a top professional' },
    { year: 2017, text: 'Attention Is All You Need — your societies begin here' },
  ],

  /** Printed on the board background. */
  boardStamp: {
    line1: 'Societies',
    line2: 'AI',
    subtitle: 'A journey through the age of artificial intelligence',
  },

  /** Short mark printed on the card deck / card back. */
  deckMark: 'S&AI',
} as const;
