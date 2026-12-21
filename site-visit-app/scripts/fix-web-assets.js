// Netlify Drop skips any folder named node_modules, so the icon fonts and
// navigation images that Expo exports under assets/node_modules never upload.
// Move them to assets/vendor and update the references in the exported files.
const fs = require('fs');
const path = require('path');

const out = path.resolve(process.argv[2] || 'dist');
const from = path.join(out, 'assets', 'node_modules');
const to = path.join(out, 'assets', 'vendor');
if (!fs.existsSync(from)) {
  console.log('Nothing to move.');
  process.exit(0);
}
fs.rmSync(to, { recursive: true, force: true });
fs.renameSync(from, to);

let changed = 0;
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html|json|css)$/.test(e.name)) {
      const s = fs.readFileSync(p, 'utf8');
      if (s.includes('assets/node_modules/')) {
        fs.writeFileSync(p, s.split('assets/node_modules/').join('assets/vendor/'));
        changed++;
      }
    }
  }
};
walk(out);
console.log(`Moved assets to assets/vendor and updated ${changed} file(s).`);
