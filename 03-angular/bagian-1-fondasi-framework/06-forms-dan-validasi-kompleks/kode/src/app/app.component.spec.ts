// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import {
  formatRupiahDisplay,
  parseRupiahInteger,
} from './rupiah-cva.component';

describe('Modul 06 — Signal Forms, Typed Reactive Forms & Rupiah CVA', () => {
  it('memvalidasi Signal Form min/max, cross-field Reactive Form, dan CVA Rupiah integer BR-02', async () => {
    expect(parseRupiahInteger('Rp 1.500.000')).toBe(1500000);
    expect(formatRupiahDisplay(1500000)).toContain('1.500.000');

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="signal-valid"]')?.textContent
    ).toContain('YA');

    fixture.componentInstance.limitModel.set({ amount: 500 });
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="signal-valid"]')?.textContent
    ).toContain('TIDAK');

    fixture.componentInstance.transferForm.patchValue({ targetAccount: '101-0001' });
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="reactive-errors"]')?.textContent
    ).toContain('YA');
  });
});
