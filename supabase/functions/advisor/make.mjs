// Puts playbook.md and src/lib/mentor-core.js into index.ts, so the function deploys as one file.
// Run after editing either one:  node supabase/functions/advisor/make.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('.', import.meta.url);
const md = readFileSync(new URL('playbook.md', dir), 'utf8').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const core = readFileSync(new URL('../../../src/lib/mentor-core.js', dir), 'utf8');
const file = new URL('index.ts', dir);
const put = (src, tag, body) => {
  const re = new RegExp(`// ${tag}:START[\\s\\S]*?// ${tag}:END`);
  if (!re.test(src)) throw new Error(`${tag} markers are missing`);
  return src.replace(re, () => `// ${tag}:START\n${body}\n// ${tag}:END`);
};
let out = readFileSync(file, 'utf8');
out = put(out, 'PLAYBOOK', `export const PLAYBOOK = \`${md}\`;`);
out = put(out, 'CORE', core);
writeFileSync(file, out);
console.log(`advisor: playbook ${md.length} chars + core ${core.length} chars inlined, file ${out.length}`);
