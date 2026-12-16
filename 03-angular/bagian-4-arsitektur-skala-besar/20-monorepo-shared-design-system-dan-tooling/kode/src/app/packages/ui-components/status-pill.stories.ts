// File: src/app/packages/ui-components/status-pill.stories.ts
import type { FinCoreTone } from '../ui-tokens/design-tokens';
import { StatusPillComponent } from './status-pill.component';

export interface StoryDescriptor<T> {
  readonly title: string;
  readonly component: unknown;
  readonly args: T;
}

export const statusPillApprovedStory: StoryDescriptor<{
  readonly label: string;
  readonly tone: FinCoreTone;
}> = {
  title: 'FinCore/UI/StatusPill/Approved',
  component: StatusPillComponent,
  args: {
    label: 'APPROVED',
    tone: 'success',
  },
};
