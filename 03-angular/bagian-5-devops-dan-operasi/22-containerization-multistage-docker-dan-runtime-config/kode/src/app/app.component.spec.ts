// File: src/app/app.component.spec.ts
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  ApplicationInitStatus,
  inject,
  provideAppInitializer,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { RuntimeConfigService } from './core/runtime-config.service';

describe('Modul 22 · provideAppInitializer & Runtime /config.json', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAppInitializer(() => inject(RuntimeConfigService).loadConfig()),
      ],
    }).compileComponents();
  });

  it('memuat dan memvalidasi /config.json sebelum komponen utama di-render', async () => {
    const httpTesting = TestBed.inject(HttpTestingController);
    const initStatus = TestBed.inject(ApplicationInitStatus);

    const req = httpTesting.expectOne('/config.json');
    req.flush({
      apiBaseUrl: 'https://prod-api.fincore.id',
      environment: 'production',
      branchRegion: 'Asia/Jakarta',
    });

    await initStatus.donePromise;
    httpTesting.verify();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="env-info"]')
        ?.textContent
    ).toContain('https://prod-api.fincore.id');
  });
});
