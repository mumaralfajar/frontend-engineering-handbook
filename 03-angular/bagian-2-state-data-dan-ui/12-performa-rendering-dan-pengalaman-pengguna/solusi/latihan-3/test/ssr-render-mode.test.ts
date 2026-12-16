// File: test/ssr-render-mode.test.ts
import { describe, expect, it } from 'vitest';
import { resolveRouteRenderMode } from '../src/ssr-render-mode.js';

describe('Latihan 3 · Hybrid SSR RenderMode Policy', () => {
  it('memilih Prerender untuk statis, Server untuk kurs publik, dan Client untuk rute sensitif', () => {
    expect(resolveRouteRenderMode('/login')).toBe('Prerender');
    expect(resolveRouteRenderMode('/kurs-publik/usd')).toBe('Server');
    expect(resolveRouteRenderMode('/transfer')).toBe('Client');
  });
});
