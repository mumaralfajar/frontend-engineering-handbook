// File: src/inspect-element-tree.ts
import { isValidElement, type ReactNode } from 'react';

export interface ElementSummary {
  readonly typeName: string;
  readonly key: string | null;
  readonly children: readonly ElementSummary[];
}

function resolveTypeName(type: unknown): string {
  if (typeof type === 'string') return type;
  if (typeof type === 'function') {
    const named = type as { readonly displayName?: string; readonly name?: string };
    return named.displayName ?? (named.name && named.name.length > 0 ? named.name : 'AnonymousComponent');
  }
  if (typeof type === 'symbol') return type.description ?? 'Symbol';
  return 'Unknown';
}

function collectFromNode(node: ReactNode): ElementSummary[] {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return [];
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return [];
  }
  if (Array.isArray(node)) {
    return node.flatMap((child) => collectFromNode(child));
  }
  if (isValidElement(node)) {
    const props = node.props as { readonly children?: ReactNode };
    return [
      {
        typeName: resolveTypeName(node.type),
        key: node.key,
        children: collectFromNode(props.children),
      },
    ];
  }
  return [];
}

export function inspectElementTree(root: ReactNode): readonly ElementSummary[] {
  return collectFromNode(root);
}
