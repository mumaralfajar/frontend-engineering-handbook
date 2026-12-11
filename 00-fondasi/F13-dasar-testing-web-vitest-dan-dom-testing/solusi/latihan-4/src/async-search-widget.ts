// File: src/async-search-widget.ts
export function mountAsyncSearchWidget(container: HTMLElement) {
  let controller: AbortController | null = null;
  let lastQuery = '';

  container.replaceChildren();

  const label = document.createElement('label');
  label.htmlFor = 'async-search-input';
  label.textContent = 'Kata Kunci';

  const input = document.createElement('input');
  input.id = 'async-search-input';
  input.type = 'search';

  const searchBtn = document.createElement('button');
  searchBtn.type = 'button';
  searchBtn.textContent = 'Cari';

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.textContent = 'Coba Lagi';
  retryBtn.hidden = true;

  const statusEl = document.createElement('p');
  statusEl.setAttribute('role', 'status');

  const alertEl = document.createElement('p');
  alertEl.setAttribute('role', 'alert');
  alertEl.hidden = true;

  const resultList = document.createElement('ul');

  async function runQuery(query: string): Promise<void> {
    if (controller !== null) {
      controller.abort(new DOMException('Digantikan query baru', 'AbortError'));
    }
    const localController = new AbortController();
    controller = localController;
    lastQuery = query;

    alertEl.hidden = true;
    alertEl.textContent = '';
    retryBtn.hidden = true;
    statusEl.textContent = 'Memuat hasil...';

    try {
      const res = await fetch(
        `https://api.nusamarket.test/search?q=${encodeURIComponent(query)}`,
        { signal: localController.signal },
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const raw: unknown = await res.json();
      if (!Array.isArray(raw) || !raw.every((x): x is string => typeof x === 'string')) {
        throw new TypeError('Respons pencarian wajib berupa array string.');
      }
      if (localController.signal.aborted) return;

      resultList.replaceChildren();
      for (const name of raw) {
        const li = document.createElement('li');
        li.textContent = name;
        resultList.append(li);
      }
      statusEl.textContent = `Ditemukan ${raw.length} hasil untuk "${query}".`;
    } catch (err) {
      if (localController.signal.aborted) {
        return;
      }
      statusEl.textContent = '';
      alertEl.hidden = false;
      alertEl.textContent = `Gagal memuat: ${err instanceof Error ? err.message : 'Error'}`;
      retryBtn.hidden = false;
    } finally {
      if (controller === localController) {
        controller = null;
      }
    }
  }

  const onSearchClick = () => {
    void runQuery(input.value.trim());
  };
  const onRetryClick = () => {
    void runQuery(lastQuery);
  };

  searchBtn.addEventListener('click', onSearchClick);
  retryBtn.addEventListener('click', onRetryClick);

  container.append(label, input, searchBtn, retryBtn, statusEl, alertEl, resultList);

  return {
    destroy(): void {
      searchBtn.removeEventListener('click', onSearchClick);
      retryBtn.removeEventListener('click', onRetryClick);
      controller?.abort(new DOMException('Unmount', 'AbortError'));
      controller = null;
      container.replaceChildren();
    },
  };
}
