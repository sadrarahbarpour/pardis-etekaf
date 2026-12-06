import { spawn, spawnSync } from 'node:child_process';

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

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    child.kill(signal);
  });
}

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
