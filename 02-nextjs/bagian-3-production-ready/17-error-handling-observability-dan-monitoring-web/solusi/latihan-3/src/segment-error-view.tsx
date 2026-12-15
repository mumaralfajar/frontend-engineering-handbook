// File: src/segment-error-view.tsx
export function SegmentErrorView({
  digest,
  onReset,
}: {
  digest: string;
  onReset: () => void;
}) {
  return (
    <div role="alert">
      <p>Kode error: {digest}</p>
      <button type="button" onClick={onReset}>
        Muat Ulang Segmen
      </button>
    </div>
  );
}
