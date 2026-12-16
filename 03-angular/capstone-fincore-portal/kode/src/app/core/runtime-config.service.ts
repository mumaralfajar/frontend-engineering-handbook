// File: src/app/core/runtime-config.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface FinCoreRuntimeConfig {
  readonly apiBaseUrl: string;
  readonly environment: string;
  readonly branchCode: string;
  readonly featureFlags: {
    readonly offlineOutbox: boolean;
    readonly pwaCache: boolean;
  };
}

const DEFAULT_RUNTIME_CONFIG: FinCoreRuntimeConfig = {
  apiBaseUrl: '/api/v1',
  environment: 'development',
  branchCode: 'JKT-000',
  featureFlags: {
    offlineOutbox: true,
    pwaCache: false,
  },
};

@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  private readonly http = inject(HttpClient);
  readonly config = signal<FinCoreRuntimeConfig>(DEFAULT_RUNTIME_CONFIG);

  async loadConfig(): Promise<void> {
    try {
      const loaded = await firstValueFrom(
        this.http.get<FinCoreRuntimeConfig>('/config.json')
      );
      if (loaded?.apiBaseUrl) {
        this.config.set(loaded);
      }
    } catch {
      this.config.set(DEFAULT_RUNTIME_CONFIG);
    }
  }
}
