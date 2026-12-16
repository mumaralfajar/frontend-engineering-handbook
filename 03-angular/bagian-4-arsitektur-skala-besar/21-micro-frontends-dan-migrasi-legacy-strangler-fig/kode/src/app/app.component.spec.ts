// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import {
  FINCORE_FEDERATION_MANIFEST,
  resolveFederationEntry,
} from './core/native-federation.manifest';
import { StranglerRouterService } from './core/strangler-router.service';

describe('Modul 21 · Native Federation, @angular/elements & Strangler Fig', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('mendaftarkan Custom Element @angular/elements, membaca manifest Native Federation, dan mengarahkan Strangler Fig', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const strangler = TestBed.inject(StranglerRouterService);
    await fixture.whenStable();

    expect(
      resolveFederationEntry(FINCORE_FEDERATION_MANIFEST, 'fincore-cif-remote')
    ).toContain('remoteEntry.json');

    expect(strangler.resolveRuntimeTarget('/cif', 'JKT-01')).toBe('ANGULAR_22');
    expect(strangler.resolveRuntimeTarget('/legacy-gl', 'JKT-01')).toBe(
      'LEGACY_HOST'
    );

    const tag = 'fc-cif-quick-card';
    fixture.componentInstance.registerCifCustomElement(tag);
    expect(customElements.get(tag)).toBeDefined();

    const el = document.createElement(tag);
    el.setAttribute('cif', 'CIF-9901');
    document.body.appendChild(el);
    expect(el.textContent).toContain('CIF-9901');
    el.remove();
  });
});
