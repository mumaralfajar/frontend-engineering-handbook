// File: packages/ui/src/status-badge.stories.ts
import { StatusBadge } from './status-badge';

/**
 * Spesifikasi Storybook CSF 3 untuk katalog komponen @antrerapi/ui.
 */
export const StatusBadgeMeta = {
  title: 'AntreRapi UI/StatusBadge',
  component: StatusBadge,
};

export const WaitingStory = {
  args: {
    status: 'MENUNGGU' as const,
  },
};
