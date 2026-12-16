// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 16 · Maker-Checker Flow & Semantik A11y', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('menyediakan landmark main/status dan menjalankan alur DRAFT -> PENDING_APPROVAL -> APPROVED', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('main')).not.toBeNull();
    const statusEl = fixture.nativeElement.querySelector('[role="status"]');
    expect(statusEl?.textContent).toContain('DRAFT');

    fixture.componentInstance.submitMaker();
    await fixture.whenStable();
    expect(statusEl?.textContent).toContain('PENDING_APPROVAL');

    fixture.componentInstance.approveChecker();
    await fixture.whenStable();
    expect(statusEl?.textContent).toContain('APPROVED');
  });
});
