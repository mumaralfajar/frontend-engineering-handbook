// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { formatRupiahBr02 } from './libs/shared/util/rupiah.util';

describe('Modul 18 · Arsitektur Modular & Boundary Layer', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('me-render fitur modular transfer -> data-access/ui -> util sesuai batas layer', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="amount-badge"]')
        ?.textContent
    ).toContain('Rp');
    expect(() => formatRupiahBr02(100.5)).toThrow(/BR-02/);
  });
});
