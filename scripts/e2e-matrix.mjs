// Chạy e2e tuần tự từng (khổ, flow) và gom kết quả theo nhãn: e2e/out/<nhãn>/out-<flow>-<w>.txt + matrix.txt.
//   U=http://127.0.0.1:4109 node scripts/e2e-matrix.mjs mock 390 1280
//   U=http://127.0.0.1:3008 node scripts/e2e-matrix.mjs real 390 1280
// BROWSER_LOCK=<đường dẫn browser-lock.sh> + BROWSER_LOCK_WHO=<tên>: mỗi lượt (một flow, một khổ) giữ khóa riêng, để bên khác chen được.
// ONLY=flow1,flow2 chỉ chạy một số flow. FLOW_TIMEOUT_MIN (mặc định 15) là trần mỗi lượt.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { flows as ALL } from '../e2e/flows.mjs';

const [label, ...w] = process.argv.slice(2);
const widths = w.length ? w.map(Number) : [390, 1280];
if (!label) { console.error('Dùng: node scripts/e2e-matrix.mjs <nhãn> [khổ...]'); process.exit(2); }
const flows = process.env.ONLY ? process.env.ONLY.split(',') : ALL;
const dir = `e2e/out/${label}`;
fs.mkdirSync(dir, { recursive: true });
const lock = process.env.BROWSER_LOCK;
const timeout = Number(process.env.FLOW_TIMEOUT_MIN || 15) * 60000;
for (const wd of widths) for (const f of flows) {
  const cmd = [process.execPath, `e2e/${f}.mjs`, String(wd)];
  const [bin, ...args] = lock ? ['bash', lock, 'run', process.env.BROWSER_LOCK_WHO || 'be-parity', ...cmd] : cmd;
  const t0 = Date.now();
  const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 1 << 28, timeout });
  const out = (r.stdout || '') + (r.stderr || '');
  fs.writeFileSync(`${dir}/out-${f}-${wd}.txt`, out);
  for (const x of fs.readdirSync('e2e/out').filter((n) => n.startsWith(`results-${f}-${wd}.json`))) fs.copyFileSync(`e2e/out/${x}`, `${dir}/${x}`);
  const n = (re) => out.split('\n').filter((l) => re.test(l)).length;
  const line = `${f} ${wd} exit=${r.status ?? 'timeout'} ok=${n(/^OK/)} fail=${n(/^FAIL\s/)} sec=${Math.round((Date.now() - t0) / 1000)}`;
  console.log(line);
  fs.appendFileSync(`${dir}/matrix.txt`, line + '\n');
}
console.log('DONE');
