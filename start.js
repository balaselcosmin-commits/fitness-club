// `npm start` din rădăcină: instalează ce lipsește, pornește API-ul demo și clientul, apoi deschide browserul.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const API = 'http://localhost:5000/api/health';
const dir = (name) => path.join(import.meta.dirname, name);
const modifiedAt = (file) => (fs.existsSync(file) ? fs.statSync(file).mtimeMs : 0);

/** Instalează dependențele doar dacă lipsesc sau dacă package.json s-a schimbat. */
function install(name) {
  const marker = path.join(dir(name), 'node_modules', '.package-lock.json');
  if (modifiedAt(marker) >= modifiedAt(path.join(dir(name), 'package.json'))) return;
  console.log(`Instalez dependențele pentru ${name}...`);
  const { status } = spawnSync('npm install', { cwd: dir(name), stdio: 'inherit', shell: true });
  if (status !== 0) {
    console.error(`npm install a eșuat în ${name}. Verificați mesajele de mai sus.`);
    process.exit(1);
  }
  // npm nu rescrie fișierul dacă nu avea nimic de instalat.
  if (fs.existsSync(marker)) fs.utimesSync(marker, new Date(), new Date());
}

const children = [];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  children.forEach((child) => child.kill());
  process.exitCode = code;
}

function run(name, args) {
  const child = spawn(process.execPath, args, { cwd: dir(name), stdio: 'inherit' });
  child.on('exit', (code) => {
    if (!stopping) console.error(`\n${name} s-a oprit. Opresc și restul aplicației.`);
    stop(code || 0);
  });
  children.push(child);
}

const isApiUp = () =>
  fetch(API).then(
    (res) => res.ok,
    () => false,
  );

['backend', 'frontend'].forEach(install);
if (await isApiUp()) {
  console.error(
    'Portul 5000 este folosit de un API deja pornit. Opriți-l cu Ctrl+C în terminalul lui și încercați din nou.',
  );
  process.exit(1);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

run('backend', ['src/seed/demo.js']);
while (!stopping && !(await isApiUp())) await new Promise((resolve) => setTimeout(resolve, 500));
if (!stopping) {
  const open = process.env.CI ? [] : ['--open'];
  run('frontend', ['node_modules/vite/bin/vite.js', '--port', '5173', '--strictPort', ...open]);
}
