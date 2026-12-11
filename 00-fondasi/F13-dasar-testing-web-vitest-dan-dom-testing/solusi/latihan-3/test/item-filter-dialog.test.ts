// File: test/item-filter-dialog.test.ts
import {
  fireEvent,
  getAllByRole,
  getByLabelText,
  getByRole,
  queryByRole,
} from '@testing-library/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { mountInventoryFilter } from '../src/item-filter-dialog.ts';

describe('mountInventoryFilter', () => {
  let root: HTMLDivElement;

  afterEach(() => {
    root?.remove();
  });

  it('menyaring daftar dan menghapus item lewat dialog konfirmasi semantik', () => {
    root = document.createElement('div');
    document.body.append(root);

    const widget = mountInventoryFilter(root, [
      { id: '1', name: 'Kopi Gayo' },
      { id: '2', name: 'Teh Tubruk' },
    ]);

    expect(getAllByRole(root, 'listitem')).toHaveLength(2);
    const search = getByLabelText(root, 'Cari Produk') as HTMLInputElement;
    fireEvent.input(search, { target: { value: 'kopi' } });
    expect(getAllByRole(root, 'listitem')).toHaveLength(1);

    fireEvent.click(getByRole(root, 'button', { name: 'Hapus Kopi Gayo' }));
    const dialog = getByRole(root, 'dialog', { name: 'Konfirmasi Hapus' });
    expect(dialog.textContent).toContain('Hapus Kopi Gayo?');

    fireEvent.click(getByRole(dialog, 'button', { name: 'Ya, Hapus' }));
    expect(queryByRole(root, 'dialog')).toBeNull();
    expect(queryByRole(root, 'listitem')).toBeNull();

    // Kosongkan filter untuk memastikan item lain ('Teh Tubruk') tidak ikut terhapus
    fireEvent.input(search, { target: { value: '' } });
    const remaining = getAllByRole(root, 'listitem');
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.textContent).toContain('Teh Tubruk');

    widget.destroy();
  });
});
