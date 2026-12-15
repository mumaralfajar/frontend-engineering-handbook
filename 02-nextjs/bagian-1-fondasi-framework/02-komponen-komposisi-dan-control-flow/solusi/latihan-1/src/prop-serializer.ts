// File: src/prop-serializer.ts
export function assertSerializableProps(props: Record<string, unknown>): void {
  for (const [key, val] of Object.entries(props)) {
    if (typeof val === 'function' || typeof val === 'symbol') {
      throw new TypeError(`Prop '${key}' tidak dapat diserialisasi melintasi Server -> Client boundary.`);
    }
  }
}
