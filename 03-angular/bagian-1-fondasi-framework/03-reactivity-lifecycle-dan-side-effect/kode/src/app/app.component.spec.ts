// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 03 — Reactivity, linkedSignal & effect onCleanup', () => {
  it('mereset activeAccount lewat linkedSignal saat cabang berubah dan menjalankan onCleanup', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    const active = fixture.nativeElement.querySelector('[data-testid="active-account"]');
    expect(active?.textContent).toContain('101-0001-JKT');

    fixture.componentInstance.activeAccount.set('101-0002-JKT');
    await fixture.whenStable();
    expect(active?.textContent).toContain('101-0002-JKT');

    fixture.componentInstance.switchBranch('SBY');
    await fixture.whenStable();
    expect(active?.textContent).toContain('202-0001-SBY');
    expect(fixture.componentInstance.cleanupCount()).toBeGreaterThanOrEqual(2);
  });
});
