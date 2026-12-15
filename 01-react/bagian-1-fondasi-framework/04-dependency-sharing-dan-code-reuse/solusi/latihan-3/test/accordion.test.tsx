// File: test/accordion.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { Accordion } from '../src/accordion.tsx';

afterEach(() => {
  cleanup();
});

test('Accordion Compound Component membuka/menutup panel dengan aria-controls & region valid', async () => {
  const user = userEvent.setup();
  render(
    <Accordion defaultOpenId="syarat">
      <Accordion.Item value="syarat">
        <Accordion.Trigger>Syarat DP</Accordion.Trigger>
        <Accordion.Content>DP minimal Rp 50.000.</Accordion.Content>
      </Accordion.Item>
      <Accordion.Item value="reschedule">
        <Accordion.Trigger>Aturan Reschedule</Accordion.Trigger>
        <Accordion.Content>Maksimal H-1 sebelum jadwal.</Accordion.Content>
      </Accordion.Item>
    </Accordion>,
  );

  const syaratBtn = screen.getByRole('button', { name: 'Syarat DP' });
  const initialRegion = screen.getByRole('region');
  expect(syaratBtn.getAttribute('aria-controls')).toBe(initialRegion.id);
  expect(initialRegion.textContent).toBe('DP minimal Rp 50.000.');

  const rescheduleBtn = screen.getByRole('button', { name: 'Aturan Reschedule' });
  expect(rescheduleBtn.getAttribute('aria-expanded')).toBe('false');

  await user.click(rescheduleBtn);
  expect(rescheduleBtn.getAttribute('aria-expanded')).toBe('true');
  const nextRegion = screen.getByRole('region');
  expect(rescheduleBtn.getAttribute('aria-controls')).toBe(nextRegion.id);
  expect(nextRegion.textContent).toBe('Maksimal H-1 sebelum jadwal.');
  expect(screen.queryByText('DP minimal Rp 50.000.')).toBeNull();

  expect(() => render(<Accordion.Trigger>Orphan</Accordion.Trigger>)).toThrow(/<Accordion>/);
});
