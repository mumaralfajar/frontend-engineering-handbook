// File: src/a11y-form.tsx
export function AccessibleBookingForm() {
  return (
    <form aria-label="Form booking cepat">
      <label htmlFor="cust-name">Nama pelanggan</label>
      <input id="cust-name" type="text" />
      <button type="submit">Simpan</button>
    </form>
  );
}

export function BrokenBookingForm() {
  return (
    <form>
      <input type="text" placeholder="Tanpa label" />
      <button type="submit" />
    </form>
  );
}
