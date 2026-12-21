const fs = require('fs');

const name = process.argv[2];
if (!/^[\w.-]+$/.test(name || '')) {
  console.error('usage: node scripts/set-repo.js <repo-name>');
  process.exit(1);
}

const re = /(abdelrahman-alaa-2008(?:\/|\.github\.io\/))NoOr-AI-IsLam[\w.-]*?(?=\.git\b|[\/"'`\s)]|$)/g;
const targets = [
  'index.html',
  'www/index.html',
  'version.json',
  'version_2.json',
  'www/version.json',
  'README.md'
];

for (const file of targets) {
  if (!fs.existsSync(file)) continue;
  const content = fs.readFileSync(file, 'utf8');
  const updated = content.replace(re, (match, prefix) => prefix + name);
  if (updated !== content) {
    fs.writeFileSync(file, updated);
    console.log('updated', file);
  }
}
