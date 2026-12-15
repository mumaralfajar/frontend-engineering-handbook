// File: src/mfe/web-component-bridge.ts
export function registerAntreRapiCheckinElement(tagName = 'antrerapi-checkin-widget'): void {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) {
    return;
  }

  class AntreRapiCheckinElement extends HTMLElement {
    connectedCallback() {
      const bookingId = this.getAttribute('booking-id') ?? 'AR-101';
      this.innerHTML = `<button type="button">Check-in Bridge ${bookingId}</button>`;
      const btn = this.querySelector('button');
      btn?.addEventListener('click', () => {
        this.dispatchEvent(
          new CustomEvent('antrerapi:checkin', {
            detail: { bookingId },
            bubbles: true,
          }),
        );
      });
    }
  }

  customElements.define(tagName, AntreRapiCheckinElement);
}
