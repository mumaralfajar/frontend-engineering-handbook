// File: src/git-sandbox.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function runGit(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

export function runGitSandboxSimulation(parentDir = os.tmpdir()) {
  const repoDir = fs.mkdtempSync(path.join(parentDir, 'f05-sandbox-'));
  try {
    runGit(repoDir, ['init', '-b', 'main']);
    runGit(repoDir, ['config', 'user.name', 'Siswa Handbook']);
    runGit(repoDir, ['config', 'user.email', 'siswa@example.test']);

    const readmeFile = path.join(repoDir, 'app.txt');
    fs.writeFileSync(readmeFile, 'baris-awal=true\n', 'utf8');
    runGit(repoDir, ['add', 'app.txt']);
    runGit(repoDir, ['-c', 'commit.gpgsign=false', 'commit', '-m', 'chore(init): buat berkas awal']);

    runGit(repoDir, ['checkout', '-b', 'feat/konfig-env']);
    fs.writeFileSync(readmeFile, 'baris-awal=true\nbranch=feat\n', 'utf8');
    runGit(repoDir, ['-c', 'commit.gpgsign=false', 'commit', '-am', 'feat(config): tambah konfigurasi cabang']);

    runGit(repoDir, ['checkout', 'main']);
    fs.writeFileSync(readmeFile, 'baris-awal=true\nbranch=main\n', 'utf8');
    runGit(repoDir, ['-c', 'commit.gpgsign=false', 'commit', '-am', 'fix(config): sesuaikan nilai main']);

    let mergeConflicted = false;
    try {
      runGit(repoDir, ['merge', 'feat/konfig-env']);
    } catch {
      mergeConflicted = true;
    }

    const conflictedContent = fs.readFileSync(readmeFile, 'utf8');
    const log = runGit(repoDir, ['log', '--oneline', '--all', '--decorate']);

    return {
      repoCleanedUp: true,
      mergeConflicted,
      conflictedContent,
      logLines: log.split(/\r?\n/),
    };
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = runGitSandboxSimulation();
  console.log('Simulasi Git sandbox selesai dan direktori sementara sudah dihapus.');
  console.log('Konflik terdeteksi pada merge:', result.mergeConflicted);
  console.log('Isi berkas konflik:\n' + result.conflictedContent);
}
