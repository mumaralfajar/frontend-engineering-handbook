// File: src/mfe/web-component-bridge.ts
export function registerAntreRapiCheckinElement(tagName = 'antrerapi-checkin-widget'): void {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) {
    return;
  }

  class AntreRapiCheckinElement extends HTMLElement {
    connectedCallback() {
      const bookingId = this.getAttribute('booking-id') ?? 'AR-101';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `Check-in Bridge ${bookingId}`;
      btn.addEventListener('click', () => {
        this.dispatchEvent(
          new CustomEvent('antrerapi:checkin', {
            detail: { bookingId },
            bubbles: true,
          }),
        );
      });
      this.replaceChildren(btn);
    }
  }

  customElements.define(tagName, AntreRapiCheckinElement);
}
