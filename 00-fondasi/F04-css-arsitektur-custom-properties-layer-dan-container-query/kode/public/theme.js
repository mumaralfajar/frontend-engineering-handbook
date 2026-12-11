// File: public/theme.js
const root = document.documentElement;
const toggleBtn = document.querySelector('#theme-toggle');
const slider = document.querySelector('#slot-width');
const slot = document.querySelector('#adaptive-slot');
const widthLabel = document.querySelector('#slot-width-label');

if (toggleBtn) {
  toggleBtn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    toggleBtn.textContent = next === 'dark' ? 'Ganti ke Tema Terang' : 'Ganti ke Tema Gelap';
  });
}

if (slider && slot && widthLabel) {
  slider.addEventListener('input', () => {
    slot.style.maxWidth = `${slider.value}px`;
    widthLabel.textContent = slider.value;
  });
}
