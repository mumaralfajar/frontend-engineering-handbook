// File: src/bound-service.mjs
export class NotificationService {
  #prefix;

  constructor(prefix = 'INFO') {
    this.#prefix = prefix;
    this.notifyViaBind = this.notifyRegular.bind(this);
  }

  notifyRegular(msg) {
    if (!this) {
      throw new TypeError('Konteks this undefined karena dipanggil terpisah.');
    }
    return `[${this.#prefix}] ${msg}`;
  }

  notifyArrow = (msg) => `[${this.#prefix}] ${msg}`;
}

export function invokeCallback(callbackFn, payload) {
  return callbackFn(payload);
}
