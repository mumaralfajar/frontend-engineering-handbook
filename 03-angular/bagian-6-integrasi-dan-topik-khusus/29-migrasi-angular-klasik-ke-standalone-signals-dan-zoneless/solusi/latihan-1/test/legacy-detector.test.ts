// File: test/legacy-detector.test.ts
import { describe, expect, it } from 'vitest';
import { detectLegacyAngularPatterns } from '../src/legacy-detector';

describe('M29 Latihan 1 · Deteksi Pola Angular Klasik', () => {
  it('menemukan NgModule, *ngIf, @Input(), dan NgZone', () => {
    expect(
      detectLegacyAngularPatterns('@NgModule({}) *ngIf @Input() NgZone')
    ).toEqual(['@NgModule', '*ngIf', '@Input()', 'NgZone']);
  });
});
