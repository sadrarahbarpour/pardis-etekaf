import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';

function runStep(command, args) {
  const res = spawnSync(command, args, {
    stdio: 'inherit',
    env: process.env,
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

function waitForPort(host, port, timeoutMs = 30000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.createConnection({ host, port });
      socket.once('connect', () => {
        socket.end();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - startedAt >= timeoutMs) {
          reject(new Error(`Timed out waiting for ${host}:${port}`));
        } else {
          setTimeout(attempt, 300);
        }
      });
    };
    attempt();
  });
}

async function main() {
  let pgChild = null;
  if (!process.env.DATABASE_URL) {
    const pgPort = Number(process.env.PG_DEV_PORT || 54329);
    console.log(`[start-prod] No DATABASE_URL provided; starting embedded PostgreSQL on 127.0.0.1:${pgPort}...`);
    pgChild = spawn('node', ['scripts/pg-dev.mjs'], {
      stdio: 'inherit',
      env: process.env,
      shell: process.platform === 'win32',
    });
    await waitForPort('127.0.0.1', pgPort, 30000);
  }

  console.log('[start-prod] Running database migrations...');
  runStep('npx', ['tsx', 'scripts/migrate.ts']);

  console.log('[start-prod] Running idempotent database seed...');
  runStep('npx', ['tsx', 'scripts/seed.ts']);

  const port = String(process.env.PORT || 3000);
  console.log(`[start-prod] Starting Next.js server on 0.0.0.0:${port}...`);

  const child = spawn('npx', ['next', 'start', '-H', '0.0.0.0', '-p', port], {
    stdio: 'inherit',
    env: process.env,
    shell: process.platform === 'win32',
  });

  const cleanup = (signal) => {
    child.kill(signal);
    if (pgChild) pgChild.kill(signal);
  };

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => cleanup(signal));
  }

  child.on('exit', (code) => {
    if (pgChild) pgChild.kill('SIGTERM');
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error('[start-prod] Startup failed:', err);
  process.exit(1);
});
