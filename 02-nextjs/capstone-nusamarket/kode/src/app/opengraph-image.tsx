// File: src/app/opengraph-image.tsx
import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 64,
          backgroundColor: '#0f766e',
          color: '#ffffff',
        }}
      >
        <div style={{ fontSize: 32, opacity: 0.9 }}>nusamarket.test</div>
        <div style={{ fontSize: 60, fontWeight: 700, marginTop: 16 }}>
          NusaMarket Storefront
        </div>
      </div>
    ),
    size
  );
}
