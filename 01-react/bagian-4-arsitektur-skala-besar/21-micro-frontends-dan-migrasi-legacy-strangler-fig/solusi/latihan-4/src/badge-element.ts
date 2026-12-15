// File: src/badge-element.ts
export function registerAntreRapiBadgeElement(tagName = 'antrerapi-badge'): void {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return;

  class AntreRapiBadgeElement extends HTMLElement {
    connectedCallback() {
      const code = this.getAttribute('code') ?? 'AR-101';
      this.innerHTML = `<button type="button">${code}</button>`;
      this.querySelector('button')?.addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('badge:select', { detail: { code }, bubbles: true }));
      });
    }
  }

  customElements.define(tagName, AntreRapiBadgeElement);
}
