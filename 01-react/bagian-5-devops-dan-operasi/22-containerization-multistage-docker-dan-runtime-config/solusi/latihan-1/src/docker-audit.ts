// File: src/docker-audit.ts
export interface ContainerAuditReport {
  readonly passed: boolean;
  readonly issues: readonly string[];
}

export function auditContainerSpec(dockerfile: string, nginxConf: string): ContainerAuditReport {
  const issues: string[] = [];

  if (!/FROM\s+\S+\s+AS\s+builder/i.test(dockerfile) || !/FROM\s+nginxinc\/nginx-unprivileged/i.test(dockerfile)) {
    issues.push('Dockerfile wajib memakai pola multi-stage dengan runner nginx-unprivileged.');
  }
  if (!/USER\s+(101|nginx)/i.test(dockerfile)) {
    issues.push('Container runner tidak boleh berjalan sebagai root.');
  }
  if (!/HEALTHCHECK\s+/i.test(dockerfile)) {
    issues.push('Dockerfile wajib mendefinisikan HEALTHCHECK.');
  }
  if (!/listen\s+8080\s*;/.test(nginxConf)) {
    issues.push('Nginx non-root wajib listen di port >= 1024 (8080).');
  }
  if (!/try_files\s+\$uri\s+\$uri\/\s+\/index\.html\s*;/.test(nginxConf)) {
    issues.push('SPA fallback try_files ke /index.html belum dikonfigurasi.');
  }
  if (!/location\s*=\s*\/env\.js[\s\S]*?no-store/i.test(nginxConf)) {
    issues.push('/env.js wajib memakai Cache-Control: no-store.');
  }

  return {
    passed: issues.length === 0,
    issues,
  };
}
