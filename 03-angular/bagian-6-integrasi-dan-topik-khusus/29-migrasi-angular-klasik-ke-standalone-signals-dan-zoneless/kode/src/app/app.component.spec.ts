// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { MigrationReadinessService } from './core/migration-readiness.service';

describe('Modul 29 · Migrasi Standalone, Signals & Zoneless', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('mendeteksi pola Angular klasik dan memberi skor 100% untuk kode Zoneless modern', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const auditor = TestBed.inject(MigrationReadinessService);

    const legacy = auditor.auditMigrationSource(
      '@NgModule({}) export class OldModule { @Input() id = ""; constructor(z: NgZone) {} /* *ngIf */ }'
    );
    expect(legacy.zonelessReady).toBe(false);
    expect(legacy.legacyPatterns).toContain('NgModule');
    expect(legacy.legacyPatterns).toContain('NgZoneDependency');
    expect(legacy.scorePercent).toBe(0);

    const modern = auditor.auditMigrationSource(
      'export class NewCard { readonly id = input.required<string>(); }'
    );
    expect(modern.zonelessReady).toBe(true);
    expect(modern.scorePercent).toBe(100);
  });

  it('merender MigratedAccountCardComponent berbasis signal input dan @if', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [...appConfig.providers],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const tier = fixture.nativeElement.querySelector('[data-testid="tier"]') as HTMLElement;
    expect(tier.textContent?.trim()).toBe('Nasabah Prioritas');
  });
});
