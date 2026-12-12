import type { CellType } from '../../types';
import type { IconName } from '../../components/Icon';

/** Look of each cell type: `ink` is the stamp colour, `paper` the tile colour. */
export const CELL_TYPES: Record<CellType, { label: string; icon: IconName; ink: string; paper: string }> = {
  start: { label: 'Start', icon: 'flag', ink: '#22201B', paper: '#F7F0DF' },
  neutral: { label: 'Neutral', icon: 'dot', ink: '#6A6152', paper: '#F3EBD9' },
  boom: { label: 'Boom', icon: 'rise', ink: '#2E6B3A', paper: '#E3EBCF' },
  crisis: { label: 'Crisis', icon: 'warning', ink: '#A33522', paper: '#F2D9C8' },
  policy: { label: 'Policy', icon: 'pillar', ink: '#2D4A78', paper: '#DCE3EA' },
  milestone: { label: 'Milestone', icon: 'star', ink: '#8A5A00', paper: '#F3E2B3' },
  utopia: { label: 'Utopia', icon: 'sun', ink: '#6B4300', paper: '#F6D98C' },
};
