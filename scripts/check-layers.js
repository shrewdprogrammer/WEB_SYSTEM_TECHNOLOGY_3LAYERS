// node scripts/check-layers.js  — fails if a layer calls something it shouldn't.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "client", "Clients-server");
const PRES = [/BA\.core/, /BA\.data/, /firebase\./, /\bdb\.collection/, /\bauth\.(signIn|createUser|onAuth)/, /\bFieldValue\b/];
const rules = [
  { dir: "Data",         forbid: [/BA\.services/, /\bdocument\./, /\bwindow\.location/, /\btoast\(/] },
  { dir: "Business",     forbid: [/BA\.core/, /firebase\./, /\bdb\./, /\bdocument\./, /\bwindow\.location/, /\btoast\(/, /openModal\(/, /confirmDialog\(/] },
  { dir: "Presentation/js", forbid: PRES },
  { dir: "Presentation/pages", ext: ".html", forbid: [...PRES, /\bdb\./, /\b(snapList|notifyUser|logAudit)\(/] }
];
let bad = 0;
for (const { dir, forbid, ext = ".js" } of rules) {
  const abs = path.join(root, dir);
  if (!fs.existsSync(abs)) continue;
  for (const f of fs.readdirSync(abs).filter((x) => x.endsWith(ext))) {
    // blank out block comments (keeping line numbers) so comments can't trigger false alarms
    const src = fs.readFileSync(path.join(abs, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
    src.split("\n").forEach((line, i) => {
      if (/^\s*\/\//.test(line) || /<script\s+src=/.test(line)) return;
      forbid.forEach((re) => { if (re.test(line)) { console.log(`${dir}/${f}:${i + 1}  forbidden ${re}  →  ${line.trim()}`); bad++; } });
    });
  }
}
console.log(bad ? `\n${bad} layer violation(s).` : "Layers OK.");
process.exit(bad ? 1 : 0);
