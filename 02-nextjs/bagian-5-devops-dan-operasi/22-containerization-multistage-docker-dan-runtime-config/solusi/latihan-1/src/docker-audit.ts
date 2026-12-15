// File: src/docker-audit.ts

export interface DockerAuditResult {
  valid: boolean;
  errors: string[];
}

export function auditContainerSetup(input: {
  dockerfile: string;
  dockerignore: string;
  nextConfig: string;
}): DockerAuditResult {
  const errors: string[] = [];

  if (!/output:\s*['"]standalone['"]/.test(input.nextConfig)) {
    errors.push('next.config.ts harus mengaktifkan output: "standalone".');
  }
  if (!/AS\s+builder/i.test(input.dockerfile) || !/AS\s+runner/i.test(input.dockerfile)) {
    errors.push('Dockerfile harus memakai multi-stage (builder dan runner).');
  }
  if (!/USER\s+(?!root\b)\S+/i.test(input.dockerfile)) {
    errors.push('Dockerfile harus menjalankan container sebagai user non-root.');
  }
  if (!input.dockerfile.includes('.next/standalone')) {
    errors.push('Stage runner harus menyalin hasil .next/standalone.');
  }
  if (!input.dockerignore.includes('node_modules') || !input.dockerignore.includes('.env')) {
    errors.push('.dockerignore harus mengecualikan node_modules dan berkas .env.');
  }

  return { valid: errors.length === 0, errors };
}
