// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { isValidFinCoreCif } from './packages/shared-validation/cif-validator';
import { statusPillApprovedStory } from './packages/ui-components/status-pill.stories';

describe('Modul 20 · Monorepo Shared Design System & Validation', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('me-render shared StatusPillComponent dengan token dan shared CIF validator', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="status-pill"]')
        ?.textContent
    ).toContain('CIF VALID');
    expect(isValidFinCoreCif('BAD-12')).toBe(false);
    expect(statusPillApprovedStory.args.tone).toBe('success');
  });
});
