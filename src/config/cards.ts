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
    title: 'Research: Teaching Machines to Learn (1986)',
    description: 'A method that let computers learn from their mistakes. Every AI model today is still trained this way.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Backpropagation (1986)', effect: { engineers: 1, trust: 1 } },
  },
  {
    id: 'c02',
    title: 'Industry: Cheap Computing Power',
    description: 'Gaming chips turned out to be perfect for training AI, which turned a theory into a real product.',
    bonus: { metric: compute, amount: 1 },
    event: { text: 'GPUs and NVIDIA\'s CUDA (2006)', effect: { compute: 3, energy: -1, governance: -1 } },
  },
  {
    id: 'c03',
    title: 'Economics: Big Money Bets on Bigger Models',
    description: 'Researchers found that more data and more computing power reliably make better models, so investors poured in billions.',
    bonus: { metric: governance, amount: 1 },
    event: { text: 'Scaling laws (around 2020)', effect: { compute: 2, governance: -2, energy: -1 } },
  },
  {
    id: 'c04',
    title: 'Open Data: Free Fuel for AI',
    description: 'Huge amounts of free internet data fed AI\'s growth. Copyright and privacy laws are now pushing back.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Free use of web data (Common Crawl, Wikipedia, ImageNet)', effect: { innovation: 2, governance: -2, trust: -1 } },
  },
  {
    id: 'c05',
    title: 'Software: AI Teammates at Work',
    description: 'AI assistants now handle whole tasks inside everyday work software, from writing sales decks to reviewing contracts.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Copilot Cowork: 80% of Fortune 500 adopt (2026)', effect: { engineers: 2, innovation: 1, trust: -1 } },
  },
  {
    id: 'c06',
    title: 'Industry: AI That Stops the Production Line',
    description: 'Cameras powered by AI now spot fabric defects on their own and can stop the line, instead of just watching it.',
    bonus: { metric: compute, amount: 1 },
    event: { text: 'Tianyi Cloud fabric inspection: second-grade output down 80% (2026)', effect: { energy: -1, innovation: 2, governance: 1 } },
  },
  {
    id: 'c07',
    title: 'Cinema: Films Shot in Days, Not Weeks',
    description: 'Studios now film actors against green screens and create every background and effect with AI, cutting costs 5–7x.',
    bonus: { metric: innovation, amount: 1 },
    event: { text: 'CJ ENM "The House": 4-day shoot, 500M KRW budget (2026)', effect: { innovation: 2, engineers: -1, trust: -1 } },
  },
  {
    id: 'c08',
    title: 'Medicine: AI Spots Cancer Earlier',
    description: 'Clinical AI now flags pancreatic cancer on routine scans before tumors are visible to the human eye, so treatment can start sooner.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Mayo Clinic AI detects pre-visible pancreatic cancer (2026)', effect: { trust: 3, governance: 1 } },
  },
  {
    id: 'c09',
    title: 'Making Things Up',
    description: 'AI can state wrong information with full confidence, and it cannot reliably tell facts from errors.',
    bonus: { metric: engineers, amount: 1 },
    event: { text: 'Air Canada chatbot, 2024', effect: { governance: -2, trust: -1 } },
  },
  {
    id: 'c10',
    title: 'Built-In Bias',
    description: 'AI picks up the biases in its training data and can amplify them, leading to unfair decisions.',
    bonus: { metric: engineers, amount: 2 },
    event: { text: 'Amazon recruitment tool, 2018', effect: { trust: -3, governance: -1 } },
  },
  {
    id: 'c11',
    title: 'Fails on the Unfamiliar',
    description: 'AI often struggles when it meets situations or conditions it was not trained on.',
    bonus: { metric: compute, amount: 1 },
    event: { text: 'Epic sepsis prediction model, 2021', effect: { innovation: -1, trust: -1 } },
  },
  {
    id: 'c12',
    title: 'Leaks and Security Risks',
    description: 'Using AI can expose sensitive information and open new ways for data to leak or be attacked.',
    bonus: { metric: energy, amount: 1 },
    event: { text: 'Samsung data exposure, 2023', effect: { engineers: 2, trust: -1 } },
  },
  {
    id: 'c13',
    title: 'Driverless Taxis Go Mainstream',
    description: 'Driverless ride-hailing reached commercial scale, with hundreds of thousands of paid trips per week and safety data published openly.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Waymo 500k weekly paid rides (2026)', effect: { trust: 2, governance: -1, energy: -1 } },
  },
  {
    id: 'c14',
    title: 'Farming: AI Saves Water',
    description: 'Sensors plus AI cut water use and raised crop yields on small farms, showing AI\'s impact well beyond labs and hospitals.',
    bonus: { metric: energy, amount: 1 },
    event: { text: '28.6% water reduction, 21.3% yield gain, India (2026)', effect: { energy: 2, trust: 1 } },
  },
  {
    id: 'c15',
    title: 'Writing: Too Predictable to Enjoy',
    description: 'AI-written fiction is measurably more predictable than human prose, so it reads as cliché and readers tire of it.',
    bonus: { metric: innovation, amount: -1 },
    event: { text: 'Measured "uncertainty gap" across 28 LLMs (2026)', effect: { innovation: -2, trust: -1 } },
  },
  {
    id: 'c16',
    title: 'Math: Proofs Anyone Can Verify',
    description: 'AI-assisted proofs now come as millions of lines of code that independent communities can check, so AI results can be audited.',
    bonus: { metric: compute, amount: 1 },
    event: { text: '17M-line Lean proof of Riemann hypothesis, Claude-assisted (2026)', effect: { compute: -1, trust: 2 } },
  },
  {
    id: 'c17',
    title: 'Rescue Drones: Eyes in the Sky',
    description: 'AI-guided drones now scan disaster zones with thermal cameras and spot victims in real time, reaching places human rescuers cannot safely enter.',
    bonus: { metric: trust, amount: 1 },
    event: { text: 'Fire and Rescue AI drone finds missing hikers within hours (2026)', effect: { trust: 2, innovation: 1 } },
  },
];