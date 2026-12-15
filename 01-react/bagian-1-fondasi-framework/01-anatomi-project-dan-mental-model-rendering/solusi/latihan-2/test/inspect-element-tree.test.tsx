// File: test/inspect-element-tree.test.tsx
import { expect, test } from 'vitest';
import { inspectElementTree } from '../src/inspect-element-tree.ts';

function CustomBadge({ label }: { readonly label: string }) {
  return <span>{label}</span>;
}

test('inspectElementTree mengekstrak type, key, dan anak ReactElement secara akurat', () => {
  const tree = (
    <section key="root-sec">
      <h1>AntreRapi</h1>
      <CustomBadge key="badge-1" label="Aktif" />
    </section>
  );

  const summary = inspectElementTree(tree);
  expect(summary).toEqual([
    {
      typeName: 'section',
      key: 'root-sec',
      children: [
        { typeName: 'h1', key: null, children: [] },
        { typeName: 'CustomBadge', key: 'badge-1', children: [] },
      ],
    },
  ]);
});
