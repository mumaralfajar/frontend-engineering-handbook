// File: scripts/generate-openapi-types.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

interface JsonSchemaNode {
  readonly $ref?: string;
  readonly type?: string | readonly string[];
  readonly enum?: readonly (string | number | boolean)[];
  readonly items?: JsonSchemaNode;
  readonly properties?: Readonly<Record<string, JsonSchemaNode>>;
  readonly required?: readonly string[];
}

interface OpenApiDocument {
  readonly info?: { readonly title?: string; readonly version?: string };
  readonly paths?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly components?: {
    readonly schemas?: Readonly<Record<string, JsonSchemaNode>>;
  };
}

function resolveSchemaRef(ref: string): string {
  const prefix = '#/components/schemas/';
  if (!ref.startsWith(prefix)) {
    throw new Error(`Referensi OpenAPI tidak didukung: ${ref}`);
  }
  const schemaName = ref.slice(prefix.length);
  return `components['schemas'][${JSON.stringify(schemaName)}]`;
}

function renderSchemaType(node: JsonSchemaNode, indentLevel = 3): string {
  if (typeof node.$ref === 'string') {
    return resolveSchemaRef(node.$ref);
  }
  if (Array.isArray(node.enum) && node.enum.length > 0) {
    return node.enum.map((v) => JSON.stringify(v)).join(' | ');
  }
  if (Array.isArray(node.type)) {
    return node.type.map((t) => renderPrimitiveType(t)).join(' | ');
  }
  if (node.type === 'array') {
    const itemType = node.items !== undefined ? renderSchemaType(node.items, indentLevel) : 'unknown';
    return `Array<${itemType}>`;
  }
  if (node.type === 'object' && node.properties !== undefined) {
    const pad = '  '.repeat(indentLevel + 1);
    const closePad = '  '.repeat(indentLevel);
    const requiredSet = new Set(node.required ?? []);
    const entries = Object.entries(node.properties).map(([propName, propSchema]) => {
      const opt = requiredSet.has(propName) ? '' : '?';
      return `${pad}${propName}${opt}: ${renderSchemaType(propSchema, indentLevel + 1)};`;
    });
    return `{\n${entries.join('\n')}\n${closePad}}`;
  }
  if (typeof node.type === 'string') {
    return renderPrimitiveType(node.type);
  }
  return 'unknown';
}

function renderPrimitiveType(primitive: string): string {
  switch (primitive) {
    case 'string':
      return 'string';
    case 'integer':
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'null':
      return 'null';
    case 'object':
      return 'Record<string, unknown>';
    case 'array':
      return 'unknown[]';
    default:
      return 'unknown';
  }
}

function generateDeclaration(spec: OpenApiDocument): string {
  const schemas = spec.components?.schemas ?? {};
  const schemaLines = Object.entries(schemas).map(
    ([name, node]) => `    ${name}: ${renderSchemaType(node, 2)};`,
  );

  const pathEntries = Object.entries(spec.paths ?? {}).map(([routePath, methodsObj]) => {
    const methodLines = Object.entries(methodsObj).map(([method, opRaw]) => {
      const op = typeof opRaw === 'object' && opRaw !== null ? (opRaw as Record<string, unknown>) : {};
      const responses =
        typeof op.responses === 'object' && op.responses !== null
          ? (op.responses as Record<string, Record<string, unknown>>)
          : {};
      const respLines = Object.entries(responses).map(([code, respObj]) => {
        const content =
          typeof respObj.content === 'object' && respObj.content !== null
            ? (respObj.content as Record<string, Record<string, JsonSchemaNode>>)
            : {};
        const contentEntries = Object.entries(content).map(([mediaType, mediaSpec]) => {
          const schemaTs = mediaSpec.schema !== undefined ? renderSchemaType(mediaSpec.schema, 5) : 'unknown';
          return `          ${JSON.stringify(mediaType)}: ${schemaTs};`;
        });
        const contentBlock =
          contentEntries.length > 0 ? `content: {\n${contentEntries.join('\n')}\n        }` : 'content?: never';
        return `        ${code}: { ${contentBlock} };`;
      });
      return `      ${method}: {\n        responses: {\n${respLines.join('\n')}\n        };\n      };`;
    });
    return `  ${JSON.stringify(routePath)}: {\n${methodLines.join('\n')}\n  };`;
  });

  return [
    '// Generated automatically from openapi.json — jangan edit berkas ini secara manual.',
    `// Sumber: ${spec.info?.title ?? 'OpenAPI'} v${spec.info?.version ?? '1.0.0'}`,
    '',
    'export interface paths {',
    ...pathEntries,
    '}',
    '',
    'export interface components {',
    '  schemas: {',
    ...schemaLines,
    '  };',
    '}',
    '',
  ].join('\n');
}

const rootDir = resolve(import.meta.dirname, '..');
const specPath = resolve(rootDir, 'openapi.json');
const outPath = resolve(rootDir, 'src/generated/api-schema.d.ts');

const rawSpec = readFileSync(specPath, 'utf8');
const parsedSpec = JSON.parse(rawSpec) as OpenApiDocument;
const outputDts = generateDeclaration(parsedSpec);

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, outputDts, 'utf8');
console.log(`Berhasil menghasilkan kontrak TypeScript: ${outPath}`);
