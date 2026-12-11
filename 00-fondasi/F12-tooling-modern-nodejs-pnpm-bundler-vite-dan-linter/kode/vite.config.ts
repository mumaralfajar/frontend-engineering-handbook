// File: vite.config.ts
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'baseline-widely-available',
    rolldownOptions: {
      output: {
        minify: {
          compress: {
            dropConsole: false,
          },
        },
      },
    },
  },
});
