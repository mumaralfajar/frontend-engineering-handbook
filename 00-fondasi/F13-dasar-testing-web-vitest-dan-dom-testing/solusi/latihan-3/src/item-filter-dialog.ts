// File: src/item-filter-dialog.ts
export interface InventoryItem {
  readonly id: string;
  readonly name: string;
}

export function mountInventoryFilter(
  container: HTMLElement,
  initialItems: readonly InventoryItem[],
) {
  let items = [...initialItems];
  let query = '';
  let pendingDeleteId: string | null = null;
  let lastFocusedTrigger: HTMLElement | null = null;

  container.replaceChildren();

  const searchLabel = document.createElement('label');
  searchLabel.htmlFor = 'inv-search';
  searchLabel.textContent = 'Cari Produk';

  const searchInput = document.createElement('input');
  searchInput.id = 'inv-search';
  searchInput.type = 'search';

  const list = document.createElement('ul');
  const dialogSlot = document.createElement('div');

  function renderDialog(): void {
    dialogSlot.replaceChildren();
    if (pendingDeleteId === null) return;
    const target = items.find((i) => i.id === pendingDeleteId);
    if (!target) return;

    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', 'Konfirmasi Hapus');

    const msg = document.createElement('p');
    msg.textContent = `Hapus ${target.name}?`;

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.textContent = 'Ya, Hapus';
    confirmBtn.addEventListener('click', () => {
      items = items.filter((i) => i.id !== target.id);
      pendingDeleteId = null;
      lastFocusedTrigger = null;
      renderDialog();
      renderList();
      searchInput.focus();
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.textContent = 'Batal';
    cancelBtn.addEventListener('click', () => {
      pendingDeleteId = null;
      const triggerToRestore = lastFocusedTrigger;
      lastFocusedTrigger = null;
      renderDialog();
      if (triggerToRestore?.isConnected) {
        triggerToRestore.focus();
      } else {
        searchInput.focus();
      }
    });

    dialog.append(msg, confirmBtn, cancelBtn);
    dialogSlot.append(dialog);
    confirmBtn.focus();
  }

  function renderList(): void {
    list.replaceChildren();
    const normalized = query.trim().toLowerCase();
    const visible = normalized
      ? items.filter((i) => i.name.toLowerCase().includes(normalized))
      : items;

    for (const item of visible) {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = item.name;
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = `Hapus ${item.name}`;
      delBtn.addEventListener('click', () => {
        lastFocusedTrigger = delBtn;
        pendingDeleteId = item.id;
        renderDialog();
      });
      li.append(span, delBtn);
      list.append(li);
    }
  }

  const onInput = () => {
    query = searchInput.value;
    renderList();
  };

  searchInput.addEventListener('input', onInput);
  container.append(searchLabel, searchInput, list, dialogSlot);
  renderList();

  return {
    destroy(): void {
      searchInput.removeEventListener('input', onInput);
      container.replaceChildren();
    },
  };
}
