// File: src/shared/lib/fsd-validator.ts
export type FsdLayer = 'app' | 'pages' | 'widgets' | 'features' | 'entities' | 'shared';

const LAYER_RANK: Record<FsdLayer, number> = {
  shared: 0,
  entities: 1,
  features: 2,
  widgets: 3,
  pages: 4,
  app: 5,
};

export interface FsdImportDescriptor {
  fromLayer: FsdLayer;
  fromSlice: string;
  toLayer: FsdLayer;
  toSlice: string;
  toSubpath: string[];
}

export function validateFsdImport(desc: FsdImportDescriptor): {
  allowed: boolean;
  reason?: string;
} {
  // Aturan 1: Arah ketergantungan wajib turun (higher layer -> lower layer).
  if (LAYER_RANK[desc.toLayer] > LAYER_RANK[desc.fromLayer]) {
    return {
      allowed: false,
      reason: `Pelanggaran arah layer: ${desc.fromLayer} tidak boleh meng-import ${desc.toLayer}.`,
    };
  }

  // Aturan 2: Import antar-slice pada layer yang sama dilarang (kecuali sesama slice sendiri atau shared).
  if (desc.fromLayer === desc.toLayer && desc.fromLayer !== 'shared') {
    if (desc.fromSlice !== desc.toSlice) {
      return {
        allowed: false,
        reason: `Pelanggaran isolasi slice: ${desc.fromLayer}/${desc.fromSlice} tidak boleh meng-import ${desc.toLayer}/${desc.toSlice}.`,
      };
    }
    return { allowed: true };
  }

  // Aturan 3: Import lintas slice/layer wajib melewati Public API (index.ts), dilarang deep import.
  if (desc.toLayer !== 'shared' && desc.toSubpath.length > 0) {
    return {
      allowed: false,
      reason: `Pelanggaran Public API: gunakan barrel '${desc.toLayer}/${desc.toSlice}', bukan deep import '${desc.toLayer}/${desc.toSlice}/${desc.toSubpath.join('/')}'.`,
    };
  }

  return { allowed: true };
}

export function detectDependencyCycle(graph: Record<string, readonly string[]>): string[] | null {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const stack: string[] = [];

  function dfs(node: string): string[] | null {
    visiting.add(node);
    stack.push(node);

    for (const next of graph[node] ?? []) {
      if (visiting.has(next)) {
        const idx = stack.indexOf(next);
        return [...stack.slice(idx), next];
      }
      if (!visited.has(next)) {
        const found = dfs(next);
        if (found) return found;
      }
    }

    stack.pop();
    visiting.delete(node);
    visited.add(node);
    return null;
  }

  for (const node of Object.keys(graph)) {
    if (!visited.has(node)) {
      const cycle = dfs(node);
      if (cycle) return cycle;
    }
  }
  return null;
}
