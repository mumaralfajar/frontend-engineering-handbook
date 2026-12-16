// File: src/ngsw-validator.ts
export interface NgswConfigLike {
  readonly index?: string;
  readonly assetGroups?: readonly { readonly name: string }[];
}

export function validateNgswConfig(cfg: NgswConfigLike): boolean {
  return (
    cfg.index === '/index.html' &&
    Array.isArray(cfg.assetGroups) &&
    cfg.assetGroups.length > 0
  );
}
