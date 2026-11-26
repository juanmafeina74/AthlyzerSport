#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const workspaceRoot = fileURLToPath(new URL('../', import.meta.url));
const backendRoot = path.resolve(workspaceRoot, 'backend');
const prismaCli = path.resolve(backendRoot, 'node_modules/prisma/build/index.js');

try {
  execFileSync(process.execPath, [prismaCli, 'generate', '--schema=./prisma/schema.prisma'], {
    cwd: backendRoot,
    stdio: 'inherit',
    env: process.env,
  });
} catch (error) {
  console.error('[prisma-reset] Prisma generate failed.');
  process.exit(error.status ?? 1);
}
