// node tools/make_guide_md.js [out-folder]  — the in-app User Guide as USER_GUIDE.md and GUIA_DE_USUARIO.md
const fs = require('fs'), path = require('path');
const GUIDE = require('../offline_pwa/guide.js');
const out = process.argv[2] || path.join(__dirname, '..');
for (const [lang, name] of [['en', 'USER_GUIDE.md'], ['es', 'GUIA_DE_USUARIO.md']]) {
  const g = GUIDE[lang];
  const anchor = (h) => h.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').replace(/ /g, '-');
  let md = `# AI Grandmaster Chess: ${g.title}\n\n## ${g.contents}\n\n` + g.sections.map(([h]) => `- [${h}](#${anchor(h)})`).join('\n') + '\n';
  for (const [h, body] of g.sections) md += `\n## ${h}\n\n` + body.map((x) => (Array.isArray(x) ? x.map((li) => `- ${li}`).join('\n') : x)).join('\n\n') + '\n';
  fs.writeFileSync(path.join(out, name), md);
  console.log('wrote', path.join(out, name), g.sections.length, 'sections');
}
