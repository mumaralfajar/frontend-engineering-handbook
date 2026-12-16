// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { appConfig } from './app.config';
import { FincoreOverlayService } from './core/fincore-overlay.service';
import { SchematicBlueprintService } from './core/schematic-blueprint.service';

describe('Modul 30 · Angular CLI Schematics, Builders & CDK Overlay', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('menghasilkan blueprint komponen Standalone OnPush + spec Vitest dari SchematicBlueprintService', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const blueprint = TestBed.inject(SchematicBlueprintService);
    const files = blueprint.generateFeatureFiles('audit-trail');

    expect(files).toHaveLength(2);
    expect(files[0].path).toBe('src/app/features/audit-trail/audit-trail.component.ts');
    expect(files[0].content).toContain('ChangeDetectionStrategy.OnPush');
    expect(files[1].content).toContain('vitest');
  });

  it('membuka dan menutup dialog CDK Overlay dengan role="dialog" secara aman', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const service = TestBed.inject(FincoreOverlayService);

    const ref = service.openConfirmDialog();
    expect(service.isOpen()).toBe(true);
    expect(ref.overlayElement.querySelector('[role="dialog"]')).not.toBeNull();

    service.close();
    expect(service.isOpen()).toBe(false);
  });
});
