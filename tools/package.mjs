// 检查并打包插件。不用装任何依赖：node tools/package.mjs [v1.0.0]
// 只打包 FILES 里列出的文件；加了新文件记得写进来
import fs from 'node:fs';
import path from 'node:path';
import { crc32 } from 'node:zlib';
import { createHash } from 'node:crypto';

const ID = 'paper-plane';
const FILES = [
  'plugin.ini',
  'main.js',
  'fx_atlas.png',
  'plane_lined.png',
  'plane_kraft.png',
  'plane_origami.png',
  'plane_foil.png',
  'plane_comic.png',
  'morph_lined.png',
  'morph_kraft.png',
  'morph_origami.png',
  'morph_foil.png',
  'morph_comic.png',
  'LICENSE.txt',
];
const PICS = ['icon.png', 'preview.jpg', 'preview.png'];

const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'dist'), errs = [], bad = (c, m) => { if (c) errs.push(m); };
bad(!/^[a-z0-9][a-z0-9-]{1,31}$/.test(ID), 'ID 用小写字母、数字和连字符，2–32 个字符');
const files = FILES.flatMap(name => {
  const p = path.join(root, name === 'LICENSE.txt' ? 'LICENSE' : name);
  if (!fs.existsSync(p) || !fs.lstatSync(p).isFile()) { errs.push(`没有 ${name}`); return []; }
  bad(!/^(?!\.)[A-Za-z0-9_.-]{1,64}(?<!\.)$/.test(name), `${name}：文件名只能用字母、数字、-、_ 和 .`);
  bad(!/\.(ini|js|ps1|py|lua|txt|json|md|svg|png|jpg|ico|zip)$/i.test(name), `${name}：不支持这种文件`);
  const data = fs.readFileSync(p);
  return [{ name, data }];
}).sort((a, b) => a.name < b.name ? -1 : 1);
bad(files.length > 20, '最多 20 个文件');
bad(files.reduce((n, f) => n + f.data.length, 0) > 20 << 20, '所有文件加起来超过 20 MB');
const ini = files.find(f => f.name === 'plugin.ini')?.data.toString('utf8') ?? '', get = k => ini.split(/\r?\n/).find(l => l.startsWith(k + '='))?.slice(k.length + 1).trim() ?? '';
for (const k of ['name', 'desc', 'author', 'version', 'api']) bad(!get(k), `plugin.ini 缺少 ${k}=`);
const v = get('version');
bad(!/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/.test(v), 'version 要写成 1.0.0 这样的三段');
bad(process.argv[2] && process.argv[2] !== `v${v}`, `标签 ${process.argv[2]} 与 version=${v} 不一致`);
bad(get('js') && !files.some(f => f.name === get('js')), `js=${get('js')} 不在 FILES 里`);
bad(get('icons') && !get('icons').includes('{@') && !files.some(f => f.name === get('icons')), `icons=${get('icons')} 不在 FILES 里`);
const iconPath = path.join(root, 'icon.png');
bad(!fs.existsSync(iconPath) || !fs.lstatSync(iconPath).isFile(), '缺少商店图标 icon.png');
if (fs.existsSync(iconPath) && fs.lstatSync(iconPath).isFile()) {
  const iconSize = fs.lstatSync(iconPath).size;
  bad(iconSize > 64 * 1024, `icon.png (${iconSize} B) 超过 64 KB 商店上限`);
}
for (const pName of ['preview.jpg', 'preview.png']) {
  const pp = path.join(root, pName);
  if (fs.existsSync(pp) && fs.lstatSync(pp).isFile()) {
    const pSize = fs.lstatSync(pp).size;
    bad(pSize > 400 * 1024, `${pName} (${pSize} B) 超过 400 KB 商店上限`);
  }
}
if (errs.length) { console.error(errs.map(e => '✗ ' + e).join('\n')); process.exit(1); }

// 不压缩、时间固定：同样的内容打出来一字不差
const body = [], dir = [];
let at = 0;
for (const { name, data } of files) {
  const n = Buffer.from(name), h = Buffer.alloc(26), t = Buffer.alloc(14);
  h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(0x21, 8); h.writeUInt32LE(crc32(data), 10); h.writeUInt32LE(data.length, 14); h.writeUInt32LE(data.length, 18); h.writeUInt16LE(n.length, 22);
  t.writeUInt32LE(at, 10);
  body.push(Buffer.from('PK\x03\x04', 'latin1'), h, n, data);
  dir.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h, t, n);
  at += 30 + n.length + data.length;
}
const d = Buffer.concat(dir), e = Buffer.alloc(22);
e.write('PK\x05\x06', 'latin1'); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);

fs.mkdirSync(out, { recursive: true });
const made = [[`${ID}-${v}.zip`, Buffer.concat([...body, d, e])], ...PICS.filter(p => fs.existsSync(path.join(root, p))).map(p => [p, fs.readFileSync(path.join(root, p))])];
const sums = made.map(([n, b]) => { fs.writeFileSync(path.join(out, n), b); return `${createHash('sha256').update(b).digest('hex')}  ${n}\n`; }).join('');
fs.writeFileSync(path.join(out, 'SHA256SUMS'), sums);
console.log(sums + `✓ 已放到 dist/`);
