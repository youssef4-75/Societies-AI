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
    title: 'Open-source model release',
    description: 'A powerful model is released with open weights. Anyone can study, adapt, or misuse it.',
    bonus: { metric: innovation, amount: 1 },
    event: { text: 'Developers flock to it, but critics worry about misuse.', effect: { trust: -1, engineers: 1 } },
  },
  {
    id: 'c02',
    title: 'Data-center boom',
    description: 'Giant data centers are built to train ever-larger models. They consume huge amounts of electricity and water.',
    bonus: { metric: compute, amount: 1 },
    event: { text: 'The grid strains under the new demand.', effect: { energy: -2 } },
  },
  {
    id: 'c03',
    title: 'National AI strategy',
    description: 'The government publishes a long-term plan for research funding, skills and adoption of AI.',
    bonus: { metric: governance, amount: 1 },
    event: { text: 'Public funding flows to research labs.', effect: { innovation: 1 } },
  },
  {
    id: 'c04',
    title: 'Deepfake scandal',
    description: 'A realistic fake video of a public figure goes viral days before an election.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Trust collapses; lawmakers react quickly.', effect: { trust: -2, governance: 1 } },
  },
  {
    id: 'c05',
    title: 'AI in schools program',
    description: 'Students learn how AI works, its limits and how to use it responsibly.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Families see the benefits first-hand.', effect: { trust: 1 } },
  },
  {
    id: 'c06',
    title: 'Energy grid crisis',
    description: 'A heatwave and rising demand cause rolling blackouts across the country.',
    bonus: { metric: energy, amount: 1 },
    event: { text: 'Servers shut down and hospitals struggle.', effect: { compute: -1, population: -1 } },
  },
  {
    id: 'c07',
    title: 'Automation of jobs',
    description: 'AI systems take over many routine office and factory tasks.',
    bonus: { metric: innovation, amount: 1 },
    event: { text: 'Some workers leave; others retrain as AI specialists.', effect: { population: -1, engineers: 1 } },
  },
  {
    id: 'c08',
    title: 'AI-assisted medical breakthrough',
    description: 'Protein-structure prediction and AI diagnostics speed up the discovery of new treatments.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Lives are saved; life expectancy rises.', effect: { population: 2 } },
  },
  {
    id: 'c09',
    title: 'Regulation overreach',
    description: 'A strict, rushed law makes it hard for small companies to build AI products.',
    bonus: { metric: governance, amount: 1 },
    event: { text: 'Startups move abroad, but citizens feel protected.', effect: { innovation: -2, trust: 1 } },
  },
  {
    id: 'c10',
    title: 'Renewable energy partnership',
    description: 'AI companies sign long-term contracts to finance solar, wind and storage.',
    bonus: { metric: energy, amount: 1 },
    event: { text: 'Clean power comes online.', effect: { energy: 2 } },
  },
  {
    id: 'c11',
    title: 'Chip export restrictions',
    description: 'Access to advanced AI chips becomes a matter of geopolitics.',
    bonus: { metric: compute, amount: 1 },
    event: { text: 'Hardware becomes scarce and expensive.', effect: { compute: -2, governance: 1 } },
  },
  {
    id: 'c12',
    title: 'Brain drain',
    description: 'Top AI researchers are recruited by foreign companies offering higher salaries.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Your best talent leaves the country.', effect: { engineers: -2 } },
  },
  {
    id: 'c13',
    title: 'Chatbot goes mainstream',
    description: 'A conversational assistant reaches hundreds of millions of users in a few months.',
    bonus: { metric: innovation, amount: 1 },
    event: { text: 'Everyone is talking about AI.', effect: { innovation: 1, trust: 1, compute: -1 } },
  },
  {
    id: 'c14',
    title: 'Algorithmic bias exposed',
    description: 'An audit shows that a hiring algorithm discriminated against some groups of people.',
    bonus: { metric: governance, amount: 1 },
    event: { text: 'Citizens demand fairness audits.', effect: { trust: -2, governance: 1 } },
  },
  {
    id: 'c15',
    title: 'Public AI safety institute',
    description: 'An independent institute is created to test frontier models before release.',
    bonus: { metric: governance, amount: 1 },
    event: { text: 'Safety testing becomes the norm.', effect: { trust: 1, governance: 1 } },
  },
  {
    id: 'c16',
    title: 'Cyberattack with AI tools',
    description: 'Criminals use AI to write convincing phishing messages and find software flaws.',
    bonus: { metric: compute, amount: 1 },
    event: { text: 'Critical services are disrupted.', effect: { trust: -1, compute: -1 } },
  },
  {
    id: 'c17',
    title: 'AI for climate modelling',
    description: 'Machine learning improves weather forecasts and optimises the power grid.',
    bonus: { metric: energy, amount: 1 },
    event: { text: 'Energy is used more efficiently.', effect: { energy: 1, trust: 1 } },
  },
  {
    id: 'c18',
    title: 'Coding assistants',
    description: 'AI tools help programmers write and review code much faster.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Productivity soars in the tech sector.', effect: { innovation: 1, engineers: 1 } },
  },
  {
    id: 'c19',
    title: 'Misinformation flood',
    description: 'Generated articles and fake accounts flood social networks.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Nobody knows what to believe anymore.', effect: { trust: -2 } },
  },
  {
    id: 'c20',
    title: 'Universities open AI degrees',
    description: 'New bachelor and master programs train thousands of AI specialists.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'A new generation of engineers graduates.', effect: { engineers: 2 } },
  },
  {
    id: 'c21',
    title: 'Pandemic early warning',
    description: 'AI systems detect an unusual disease outbreak weeks before traditional methods.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'A pandemic is contained early.', effect: { population: 1, trust: 1 } },
  },
  {
    id: 'c22',
    title: 'Pandemic',
    description: 'A new virus spreads worldwide. Researchers use AI to speed up vaccine development.',
    bonus: { metric: innovation, amount: 1 },
    event: { text: 'The society is hit hard.', effect: { population: -2, innovation: 1 } },
  },
  {
    id: 'c23',
    title: 'Supercomputer inaugurated',
    description: 'A public supercomputer gives researchers and startups access to large-scale compute.',
    bonus: { metric: compute, amount: 1 },
    event: { text: 'Researchers finally get the machines they need.', effect: { compute: 2, energy: -1 } },
  },
  {
    id: 'c24',
    title: 'Privacy law',
    description: 'A data-protection law limits how personal data can be collected to train models.',
    bonus: { metric: governance, amount: 1 },
    event: { text: 'Citizens regain control over their data.', effect: { trust: 1, innovation: -1 } },
  },
  {
    id: 'c25',
    title: 'Autonomous vehicle accident',
    description: 'A self-driving car is involved in a fatal accident. Who is responsible?',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Public opinion turns against autonomy.', effect: { trust: -1, governance: 1 } },
  },
  {
    id: 'c26',
    title: 'AI startup unicorn',
    description: 'A local startup reaches a valuation of one billion dollars.',
    bonus: { metric: innovation, amount: 1 },
    event: { text: 'Investors rush in.', effect: { innovation: 2 } },
  },
  {
    id: 'c27',
    title: 'Nuclear power for AI',
    description: 'Tech companies invest in small nuclear reactors to power their data centers.',
    bonus: { metric: energy, amount: 1 },
    event: { text: 'Plenty of power, but some protest.', effect: { energy: 2, trust: -1 } },
  },
  {
    id: 'c28',
    title: 'AI tutors for everyone',
    description: 'Every student gets a personal AI tutor adapting to their level.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Learning gaps start to close.', effect: { engineers: 1, trust: 1 } },
  },
  {
    id: 'c29',
    title: 'International AI treaty',
    description: 'Countries agree on shared rules for the most powerful AI systems.',
    bonus: { metric: governance, amount: 1 },
    event: { text: 'Cooperation replaces the race.', effect: { governance: 2 } },
  },
  {
    id: 'c30',
    title: 'Hardware shortage',
    description: 'A factory fire and supply-chain problems cut the production of AI chips.',
    bonus: { metric: compute, amount: 1 },
    event: { text: 'Projects are delayed.', effect: { compute: -1, innovation: -1 } },
  },
  {
    id: 'c31',
    title: 'AI in agriculture',
    description: 'Drones and models optimise irrigation, fertilisers and harvests.',
    bonus: { metric: innovation, amount: 1 },
    event: { text: 'Food production increases.', effect: { population: 1 } },
  },
  {
    id: 'c32',
    title: 'Whistleblower revelations',
    description: 'An insider reveals that a company hid known risks of its AI product.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Calls for transparency grow louder.', effect: { trust: -1, governance: 1 } },
  },
  {
    id: 'c33',
    title: 'Smart grid deployment',
    description: 'AI balances supply and demand on the electricity network in real time.',
    bonus: { metric: energy, amount: 1 },
    event: { text: 'Waste drops across the grid.', effect: { energy: 1, compute: 1 } },
  },
  {
    id: 'c34',
    title: 'Social media addiction',
    description: 'Recommendation algorithms are blamed for harming young people\'s mental health.',
    bonus: { metric: governance, amount: 1 },
    event: { text: 'Parents and teachers sound the alarm.', effect: { trust: -1, population: -1 } },
  },
  {
    id: 'c35',
    title: 'Open data initiative',
    description: 'Public institutions release high-quality datasets for researchers.',
    bonus: { metric: innovation, amount: 1 },
    event: { text: 'New research projects spring up.', effect: { innovation: 1, governance: 1 } },
  },
  {
    id: 'c36',
    title: 'Robotics in elderly care',
    description: 'Assistive robots help an ageing population live independently longer.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Care improves, but costs are high.', effect: { population: 1, energy: -1 } },
  },
];
