import type { Card } from '../types';
import { shuffle, type Rng } from './random';

export function newDeck(cards: Card[], rng: Rng): Card[] {
  return shuffle(cards, rng);
}

/**
 * Draws the top card. When the deck is empty, the discard pile is shuffled into a new deck first.
 * The drawn card goes straight to the discard pile.
 */
export function drawCard(
  deck: Card[],
  discard: Card[],
  rng: Rng,
): { card: Card; deck: Card[]; discard: Card[]; reshuffled: boolean } {
  let d = deck;
  let disc = discard;
  let reshuffled = false;
  if (d.length === 0) {
    if (disc.length === 0) throw new Error('No cards left to draw');
    d = shuffle(disc, rng);
    disc = [];
    reshuffled = true;
  }
  const [card, ...rest] = d;
  return { card, deck: rest, discard: [...disc, card], reshuffled };
}
