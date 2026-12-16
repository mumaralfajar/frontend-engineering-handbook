// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 02 — Signal Inputs, Content Projection & Control Flow', () => {
  it('me-render daftar rekening dengan @for track, @switch, ng-content, dan output()', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    const cards = fixture.nativeElement.querySelectorAll('fc-account-card');
    expect(cards.length).toBe(2);
    expect(cards[0]?.textContent).toContain('Audit CIF');
    expect(cards[0]?.textContent).toContain('Aktif');
    expect(cards[1]?.textContent).toContain('Terblokir');

    const firstBtn = cards[0]?.querySelector('button');
    firstBtn?.click();
    await fixture.whenStable();

    const selected = fixture.nativeElement.querySelector('[data-testid="selected-cif"]');
    expect(selected?.textContent).toContain('CIF-1001');

    fixture.componentInstance.accounts.set([]);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="empty-state"]')?.textContent
    ).toContain('Tidak ada rekening');
  });
});
