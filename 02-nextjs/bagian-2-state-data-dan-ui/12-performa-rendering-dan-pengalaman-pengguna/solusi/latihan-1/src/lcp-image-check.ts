// File: src/lcp-image-check.ts
export interface LcpImageConfig {
  readonly width: number;
  readonly height: number;
  readonly sizes: string;
  readonly priority: boolean;
}

export function validateLcpImageConfig(cfg: LcpImageConfig): boolean {
  return cfg.width > 0 && cfg.height > 0 && cfg.sizes.trim().length > 0 && cfg.priority;
}
