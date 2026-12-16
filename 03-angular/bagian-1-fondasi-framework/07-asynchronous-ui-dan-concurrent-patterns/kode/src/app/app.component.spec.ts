// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 07 — switchMap CIF Search & exhaustMap Anti-Double-Submit', () => {
  it('membatalkan query lama dengan switchMap dan mengabaikan klik ganda dengan exhaustMap', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    const cmp = fixture.componentInstance;

    cmp.onSearch('SLOW');
    cmp.onSearch('FAST');
    await new Promise((r) => setTimeout(r, 120));
    await fixture.whenStable();

    expect(cmp.searchResults()).toEqual(['FAST-NASABAH']);

    cmp.triggerSubmit('K1');
    cmp.triggerSubmit('K2');
    await new Promise((r) => setTimeout(r, 80));
    await fixture.whenStable();

    expect(cmp.submittedIds()).toEqual(['TRX-K1']);
  });
});
