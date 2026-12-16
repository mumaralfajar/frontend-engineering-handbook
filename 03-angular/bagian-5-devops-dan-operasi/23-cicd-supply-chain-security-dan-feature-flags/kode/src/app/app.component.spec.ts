// File: src/app/app.component.spec.ts
import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { featureFlagCanMatch } from './core/feature-flag.guard';
import { FeatureFlagsService } from './core/feature-flags.service';

@Component({
  selector: 'fc-dummy-batch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>Batch</p>`,
})
class DummyBatchComponent {}

describe('Modul 23 · OpenFeature Signal Service & CanMatchFn', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          {
            path: 'bi-fast-batch',
            canMatch: [featureFlagCanMatch('fincore.biFastBatch')],
            component: DummyBatchComponent,
          },
        ]),
      ],
    }).compileComponents();
  });

  it('memblokir rute saat flag OFF dan mengizinkan setelah kill-switch/flag diaktifkan', async () => {
    const flags = TestBed.inject(FeatureFlagsService);
    const router = TestBed.inject(Router);

    await expect(router.navigateByUrl('/bi-fast-batch')).rejects.toThrow(
      /NG04002/
    );

    flags.setFlag('fincore.biFastBatch', true);
    expect(await router.navigateByUrl('/bi-fast-batch')).toBe(true);
  });
});
