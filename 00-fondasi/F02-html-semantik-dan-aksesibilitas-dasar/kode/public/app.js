// File: public/app.js
const form = document.getElementById('booking-form');
const statusBox = document.getElementById('form-status');

function setFieldError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const errEl = document.getElementById(errorId);
  if (message) {
    input.setAttribute('aria-invalid', 'true');
    errEl.textContent = message;
    errEl.hidden = false;
  } else {
    input.removeAttribute('aria-invalid');
    errEl.textContent = '';
    errEl.hidden = true;
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const nameInput = document.getElementById('customer-name');
  const emailInput = document.getElementById('customer-email');

  let firstInvalid = null;

  if (!nameInput.value.trim()) {
    setFieldError('customer-name', 'customer-name-error', 'Nama lengkap wajib diisi.');
    firstInvalid = firstInvalid ?? nameInput;
  } else {
    setFieldError('customer-name', 'customer-name-error', '');
  }

  if (!emailInput.value.includes('@')) {
    setFieldError('customer-email', 'customer-email-error', 'Masukkan alamat email yang valid.');
    firstInvalid = firstInvalid ?? emailInput;
  } else {
    setFieldError('customer-email', 'customer-email-error', '');
  }

  if (firstInvalid) {
    statusBox.textContent = 'Form memiliki isian yang perlu diperbaiki.';
    firstInvalid.focus();
    return;
  }

  statusBox.textContent = `Reservasi untuk ${nameInput.value.trim()} siap diproses.`;
});

form.addEventListener('reset', () => {
  setFieldError('customer-name', 'customer-name-error', '');
  setFieldError('customer-email', 'customer-email-error', '');
  statusBox.textContent = '';
});
