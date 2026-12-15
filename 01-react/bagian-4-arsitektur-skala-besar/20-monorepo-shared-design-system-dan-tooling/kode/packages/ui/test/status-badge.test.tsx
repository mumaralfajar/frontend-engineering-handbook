// File: packages/ui/test/status-badge.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StatusBadge } from '../src/status-badge.tsx';
import { WaitingStory } from '../src/status-badge.stories.ts';

afterEach(() => cleanup());

describe('@antrerapi/ui · StatusBadge', () => {
  it('me-render varian status dan argumen story CSF 3', () => {
    render(<StatusBadge status={WaitingStory.args.status} />);
    expect(screen.getByText('MENUNGGU')).toBeTruthy();
  });
});
