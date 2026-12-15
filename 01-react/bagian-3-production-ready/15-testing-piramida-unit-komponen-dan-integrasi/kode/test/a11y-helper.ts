// File: test/a11y-helper.ts
import axe from 'axe-core';

export async function runAxeCheck(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
    },
  });
  return results.violations;
}
