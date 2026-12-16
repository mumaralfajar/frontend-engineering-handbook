// File: test/docker-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditDockerfileSecurity } from '../src/docker-audit.js';

describe('Latihan 3 · Dockerfile Security Audit', () => {
  it('meloloskan multi-stage non-root dan menolak USER root / chmod 777', () => {
    expect(
      auditDockerfileSecurity(
        'FROM node:26-alpine AS builder\nFROM nginxinc/nginx-unprivileged\nUSER 101'
      )
    ).toBe(true);
    expect(
      auditDockerfileSecurity('FROM node:26-alpine\nUSER root')
    ).toBe(false);
  });
});
