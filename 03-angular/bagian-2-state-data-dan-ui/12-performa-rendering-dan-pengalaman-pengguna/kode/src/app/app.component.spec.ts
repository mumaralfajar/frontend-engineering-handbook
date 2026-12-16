// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import {
  DeferBlockBehavior,
  DeferBlockState,
  TestBed,
} from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

describe('Modul 12 · @defer & CDK Virtual Scrolling', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('menunda render panel analitik via @defer dan hanya me-render subset baris pada virtual scroll', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="audit-placeholder"]')
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="audit-panel"]')
    ).toBeNull();

    const deferBlocks = await fixture.getDeferBlocks();
    expect(deferBlocks.length).toBe(1);
    await deferBlocks[0]!.render(DeferBlockState.Complete);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="audit-panel"]')
        ?.textContent
    ).toContain('5000');

    const renderedRows = fixture.nativeElement.querySelectorAll(
      '[data-testid="virtual-row"]'
    );
    expect(renderedRows.length).toBeLessThan(5000);
  });
});
