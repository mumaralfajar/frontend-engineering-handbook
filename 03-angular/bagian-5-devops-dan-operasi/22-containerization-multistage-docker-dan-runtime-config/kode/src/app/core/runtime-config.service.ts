// File: src/app/core/runtime-config.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface FinCoreRuntimeConfig {
  readonly apiBaseUrl: string;
  readonly environment: 'development' | 'staging' | 'production';
  readonly branchRegion: string;
}

export function validateRuntimeConfig(raw: unknown): FinCoreRuntimeConfig {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Runtime /config.json wajib berupa objek JSON.');
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj['apiBaseUrl'] !== 'string' ||
    !obj['apiBaseUrl'].startsWith('https://')
  ) {
    throw new Error('apiBaseUrl pada /config.json wajib memakai HTTPS.');
  }
  const env = obj['environment'];
  if (env !== 'development' && env !== 'staging' && env !== 'production') {
    throw new Error('environment pada /config.json tidak valid.');
  }
  if (typeof obj['branchRegion'] !== 'string' || !obj['branchRegion']) {
    throw new Error('branchRegion wajib diisi.');
  }
  return {
    apiBaseUrl: obj['apiBaseUrl'],
    environment: env,
    branchRegion: obj['branchRegion'],
  };
}

@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  private readonly http = inject(HttpClient);
  private readonly configSignal = signal<FinCoreRuntimeConfig | null>(null);

  readonly config = this.configSignal.asReadonly();

  async loadConfig(): Promise<void> {
    const raw = await firstValueFrom(this.http.get('/config.json'));
    this.configSignal.set(validateRuntimeConfig(raw));
  }
}
