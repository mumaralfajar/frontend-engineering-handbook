// File: src/navigation-mock-helper.ts
export interface AppRouterMock {
  readonly push: (href: string) => void;
  readonly refresh: () => void;
}

export function navigateToProduct(router: AppRouterMock, slug: string): void {
  router.push(`/products/${slug}`);
}
