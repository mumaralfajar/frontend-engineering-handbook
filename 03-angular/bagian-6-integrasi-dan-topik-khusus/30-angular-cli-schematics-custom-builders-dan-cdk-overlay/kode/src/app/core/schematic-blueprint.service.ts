// File: src/app/core/schematic-blueprint.service.ts
import { Injectable } from '@angular/core';

export interface SchematicFileOutput {
  readonly path: string;
  readonly content: string;
}

@Injectable({ providedIn: 'root' })
export class SchematicBlueprintService {
  generateFeatureFiles(featureName: string): readonly SchematicFileOutput[] {
    const slug = featureName.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const className = slug
      .split('-')
      .filter(Boolean)
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join('');

    return [
      {
        path: `src/app/features/${slug}/${slug}.component.ts`,
        content: `import { ChangeDetectionStrategy, Component } from '@angular/core';\n@Component({ selector: 'fc-${slug}', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush, template: '' })\nexport class ${className}Component {}\n`,
      },
      {
        path: `src/app/features/${slug}/${slug}.component.spec.ts`,
        content: `import { describe, expect, it } from 'vitest';\nimport { ${className}Component } from './${slug}.component';\ndescribe('${className}Component', () => { it('terdefinisi', () => expect(${className}Component).toBeDefined()); });\n`,
      },
    ];
  }
}
