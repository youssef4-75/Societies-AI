import type { Card } from '../types';

const innovation = "innovation";
const compute = "compute";
const engineers = "engineers";
const energy = "energy";
const trust = "trust";
const governance = "governance";


/** Applied once to every society at the start of the game. */
export const START_CARD: Card = {
  id: 'start',
  title: 'Attention Is All You Need',
  year: 2017,
  description:
    'Researchers publish the Transformer architecture. It becomes the foundation of modern language models and marks the birth of modern AI in every society.',
  bonus: { metric: innovation, amount: 0 },
  event: {
    text: 'Every society gains its first AI capabilities.',
    effect: { compute: 1, engineers: 1, innovation: 1 },
  },
};

/**
 * The shared deck. Placeholder educational content: replace freely.
 * bonus = metric boosted by the dice roll (scaled by the power level).
 * event = immediate effect when the card is drawn.
 */
export const DECK: Card[] = [
  {
    id: 'c01',
    title: 'Research: Learning Algorithms, Backpropagation (1986)',
    description: 'Taught neural networks to learn from their errors. Every modern AI model is still trained this way.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Backpropagation (1986)', effect: { compute: 2, trust: 1 } },
  },
  {
    id: 'c02',
    title: 'Industry: Computing Power',
    description: 'Gaming chips turned out to be perfect for training AI, which turned deep learning from theory into reality.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'GPUs and NVIDIA\'s CUDA (2006)', effect: { governance: -2, energy: 1 } },
  },
  {
    id: 'c03',
    title: 'Economics: Massive Investment',
    description: 'Showed that more data and compute reliably give better models, which brought billions in investment.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Scaling laws (around 2020)', effect: { governance: -2, energy: 1 } },
  },
  {
    id: 'c04',
    title: 'Data Governance: Open Data Access',
    description: 'Huge amounts of free internet data fed AI\'s growth. Copyright and privacy laws are now challenging it.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Free use of web data (Common Crawl, Wikipedia, ImageNet)', effect: { governance: -2, energy: 1 } },
  },
  {
    id: 'c09',
    title: 'Hallucinations & Reliability',
    description: 'AI can generate convincing but incorrect information, without reliably distinguishing facts from errors.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Air Canada chatbot, 2024', effect: { governance: -2, energy: 1 } },
  },
  {
    id: 'c10',
    title: 'Bias & Fairness',
    description: 'AI can inherit and amplify biases present in its training data, leading to unfair decisions.',
    bonus: { metric: engineers, amount: 2 },
    event: { text: 'Amazon recruitment tool, 2018', effect: { trust: -3 } },
  },
  {
    id: 'c11',
    title: 'Limited Generalization',
    description: 'AI systems may struggle when confronted with unfamiliar situations or conditions outside their training environment.',
    bonus: { metric: compute, amount: 1 },
    event: { text: 'Epic sepsis prediction model, 2021', effect: { innovation: -1 } },
  },
  {
    id: 'c12',
    title: 'Privacy & Security',
    description: 'Using AI systems can expose sensitive information and introduce new security risks.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Samsung data exposure, 2023', effect: { engineers: 2, trust: -1 } },
  },
];
