// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 01 — Anatomi Angular 22 & Zoneless Signals', () => {
  it('me-render portal FinCore dan memperbarui computed signal secara zoneless', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    const summary = fixture.nativeElement.querySelector('[data-testid="branch-summary"]');
    expect(summary?.textContent).toContain('JKT-01');
    expect(summary?.textContent).toContain('Normal');

    fixture.componentInstance.addTicket();
    fixture.componentInstance.addTicket();
    await fixture.whenStable();

    expect(summary?.textContent).toContain('Antrean aktif: 5 (Padat)');
  });
});
