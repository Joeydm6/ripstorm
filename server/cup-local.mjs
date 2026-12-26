import { unstable_dev } from 'wrangler';
const worker = await unstable_dev('src/index.js', { port: 0, ip:'127.0.0.1', persist:false, logLevel:'error', experimental:{ disableExperimentalWarning:true } });
try {
  process.env.API = 'http://127.0.0.1:' + worker.port;
  await import('./tournament.test.mjs');
} finally { await worker.stop(); }
