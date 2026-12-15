// File: test/docker-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditContainerSpec } from '../src/docker-audit.ts';

describe('Latihan 1 — Audit Multi-Stage Dockerfile & Nginx', () => {
  it('lolos untuk spesifikasi multi-stage non-root yang lengkap', () => {
    const dockerfile = `
      FROM node:26-alpine AS builder
      FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner
      USER 101
      HEALTHCHECK CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
    `;
    const nginxConf = `
      server {
        listen 8080;
        location = /env.js { add_header Cache-Control "no-store"; }
        location / { try_files $uri $uri/ /index.html; }
      }
    `;

    const report = auditContainerSpec(dockerfile, nginxConf);
    expect(report.passed).toBe(true);
    expect(report.issues).toEqual([]);
  });

  it('mendeteksi container root dan port 80 tanpa no-store', () => {
    const report = auditContainerSpec('FROM nginx:alpine', 'server { listen 80; }');
    expect(report.passed).toBe(false);
    expect(report.issues.length).toBeGreaterThanOrEqual(4);
  });
});
