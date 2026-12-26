// From server/, run the UI against synthetic accounts on a disposable Worker.
import { unstable_dev } from 'wrangler';
import { spawn } from 'node:child_process';

const worker = await unstable_dev('src/index.js', {
  port: 0, ip: '127.0.0.1', persist: false, logLevel: 'error',
  experimental: { disableExperimentalWarning: true }
});
try {
  const tests = process.argv.includes('--spectator') ? ['cup_live'] : ['friend_path', 'cup_live'];
  for (const test of tests) {
    const code = await new Promise((resolve, reject) => {
      const child = spawn('python', ['-u', 'tools/' + test + '.py'], {
        cwd: '..', stdio: 'inherit', env: { ...process.env, CUP_TEST_PORT: String(worker.port) }
      });
      child.once('error', reject);
      child.once('exit', resolve);
    });
    if (code !== 0) { process.exitCode = 1; break; }
  }
} finally { await worker.stop(); }
