// Kiểm tài liệu hướng dẫn demo khớp mã: node e2e/check-docs.mjs [tệp.md ...]  (mặc định bốn tài liệu trong docs/)
// 1) mọi `đường/dẫn` trong dấu huyền phải tồn tại (bỏ :số-dòng; tên chỉ có phần mở rộng/thư mục cũng tính);
// 2) `file:N` thì file phải có ít nhất N dòng; 3) `npm run X` phải có trong package.json (trừ danh sách chờ khớp: PENDING);
// 4) trên dòng có đúng một tệp mã, mọi chữ trong dấu huyền KHÔNG phải đường dẫn (tên hàm, khoá, bảng, cột) phải xuất hiện trong tệp đó
//    hoặc trong db/schema.sql / package.json / .env.example; không thấy thì in WARN để người viết xem lại.
import fs from 'node:fs';
import path from 'node:path';
const DOCS = process.argv.slice(2).length ? process.argv.slice(2) : ['BAN-DO-CODE', 'HOI-DAP', 'BAI-TAP-DUOT', 'KICH-BAN-DEMO'].map((n) => `docs/${n}.md`).filter((f) => fs.existsSync(f));
const PENDING = new Set((process.env.CHECK_DOCS_PENDING || 'setup,check').split(','));
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const read = (f) => (fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, 'utf8') : '');
const extra = ['db/schema.sql', 'package.json', '.env.example'].map(read).join('\n');
const pathLike = (t) => /^[\w.\-/]+$/.test(t) && (t.includes('/') || /\.(js|mjs|cjs|md|html|css|sql|json|env|example)$/.test(t) || t === '.env' || t === '.gitignore');
let bad = 0, warn = 0, n = 0;
for (const doc of DOCS) {
  const lines = fs.readFileSync(doc, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const toks = [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
    const files = [];
    for (const t of toks) {
      const m = /^([\w.\-/]+?)(?::(\d+))?$/.exec(t);
      if (m && pathLike(m[1]) && !/^(https?:|\/api|\/js|\/css|\/images)/.test(t) && !m[1].startsWith('/') && !/^\.\w+$/.test(m[1])) {
        n++;
        const p = m[1].replace(/\/$/, '');
        if (!fs.existsSync(p)) { console.log(`FAIL ${doc}:${i + 1} không có ${p}`); bad++; continue; }
        if (m[2] && fs.statSync(p).isFile() && read(p).split('\n').length < +m[2]) { console.log(`FAIL ${doc}:${i + 1} ${p} ngắn hơn dòng ${m[2]}`); bad++; }
        if (fs.statSync(p).isFile()) files.push(p);
      }
      const r = /^npm (?:run )?([\w:-]+)/.exec(t);
      if (r) { n++; const s = r[1]; if (!pkg.scripts[s] && !['start', 'test', 'install', 'ci'].includes(s) && !PENDING.has(s)) { console.log(`FAIL ${doc}:${i + 1} npm ${s} không có trong package.json`); bad++; } }
    }
    const uniq = [...new Set(files)];
    if (uniq.length === 1) {
      const body = read(uniq[0]) + '\n' + extra;
      for (const t of toks) {
        if (/\s/.test(t) && !/^[\w.$()'"=]+$/.test(t)) continue;
        if (pathLike(t.split(':')[0]) || /^npm\b/.test(t) || t.length < 3) continue;
        n++;
        if (!body.includes(t.replace(/\(.*$/, '')) ) { console.log(`WARN ${doc}:${i + 1} "${t}" không thấy trong ${uniq[0]}`); warn++; }
      }
    }
  });
}
console.log(`kiểm ${n} mục trong ${DOCS.length} tài liệu: ${bad} sai, ${warn} cảnh báo`);
process.exit(bad ? 1 : 0);
