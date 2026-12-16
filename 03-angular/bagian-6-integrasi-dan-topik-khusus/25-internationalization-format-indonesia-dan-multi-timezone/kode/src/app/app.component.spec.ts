// File: src/app/app.component.spec.ts
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { IndonesiaLocaleService } from './core/indonesia-locale.service';

describe('Modul 25 · i18n, Format Indonesia & Multi-Timezone', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('mendaftarkan LOCALE_ID id-ID dan memformat IDR serta WIB/WITA/WIT dengan benar', () => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers],
    });

    expect(TestBed.inject(LOCALE_ID)).toBe('id-ID');
    const locale = TestBed.inject(IndonesiaLocaleService);
    expect(locale.formatIdr(2500000)).toMatch(/Rp\s*2\.500\.000/);
    expect(() => locale.formatIdr(12.5)).toThrow(/BR-02/);

    const wib = locale.formatTimezone('2026-08-17T16:30:00Z', 'WIB');
    const wita = locale.formatTimezone('2026-08-17T16:30:00Z', 'WITA');
    const wit = locale.formatTimezone('2026-08-17T16:30:00Z', 'WIT');
    expect(wib).toContain('WIB');
    expect(wib).toContain('23');
    expect(wita).toContain('WITA');
    expect(wita).toContain('00');
    expect(wit).toContain('WIT');
    expect(wit).toContain('01');
  });

  it('menjaga nilai FormControl integer BR-02 saat input rupiah diformat', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [...appConfig.providers],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('1.500.000');

    input.value = 'Rp 3.250.000';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.componentInstance.transferControl.value).toBe(3250000);
    expect(input.value).toBe('3.250.000');
  });
});
