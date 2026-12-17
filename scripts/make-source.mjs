// Source AltStore / FlareStore / SideStore pour la dernière build de Ballon Libre.
// Usage : node scripts/make-source.mjs <version> <tag> <ipa>
import { statSync, writeFileSync } from 'node:fs';

const [version, tag, ipa = 'ballon-libre-unsigned.ipa'] = process.argv.slice(2);
const repo = process.env.GITHUB_REPOSITORY || 'nono7444/ballon-libre';
const size = statSync(ipa).size;
const date = new Date().toISOString();
const downloadURL = `https://github.com/${repo}/releases/download/${tag}/${ipa}`;
const iconURL = `https://raw.githubusercontent.com/${repo}/main/resources/icon.png`;

const app = {
  name: 'Ballon Libre',
  bundleIdentifier: 'lol.wawanono.ballonlibre',
  developerName: 'Norman',
  subtitle: 'Le foot où tout peut arriver',
  localizedDescription: 'Foot 3D à 3 contre 3 : ballon et corps physiques, gardiens volants, mode carrière, créateur de personnages. iPhone et iPad.',
  iconURL,
  tintColor: '#1F4FD8',
  category: 'games',
  version,
  versionDate: date,
  downloadURL,
  size,
  versions: [{ version, buildVersion: version.split('.').pop(), date, size, downloadURL, minOSVersion: '15.0', localizedDescription: `Build ${tag}` }],
  appPermissions: { entitlements: [], privacy: {} },
};

writeFileSync('altstore.json', JSON.stringify({
  name: 'Ballon Libre',
  identifier: 'lol.wawanono.ballonlibre.source',
  sourceURL: `https://github.com/${repo}/releases/latest/download/altstore.json`,
  subtitle: 'Le foot où tout peut arriver',
  iconURL,
  tintColor: '#1F4FD8',
  apps: [app],
  news: [],
}, null, 2));
console.log(`altstore.json : Ballon Libre ${version} → ${downloadURL} (${size} octets)`);
