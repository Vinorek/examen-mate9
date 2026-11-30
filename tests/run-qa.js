// Автотест генераторов задач: node tests/run-qa.js
// Грузит test-complet.html в headless Edge/Chrome, генерирует ~41 000 задач
// (12 тем x 150 кодов x разные уровни) и проверяет тексты, ответы и решения.
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const root = path.join(__dirname, '..');
const browsers = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'
];
const exe = browsers.find(fs.existsSync);
if (!exe) { console.error('Не найден Edge/Chrome'); process.exit(2); }
const html = fs.readFileSync(path.join(root, 'test-complet.html'), 'utf8');
const qa = fs.readFileSync(path.join(__dirname, 'qa-generators.js'), 'utf8');
const i = html.lastIndexOf('</body>');
const tmp = path.join(os.tmpdir(), 'mate9-qa.html');
fs.writeFileSync(tmp, html.slice(0, i) + '<script>setTimeout(function(){' + qa + '},200)</script>' + html.slice(i));
const out = cp.spawnSync(exe, ['--headless', '--disable-gpu', '--virtual-time-budget=60000', '--dump-dom', 'file:///' + tmp.split(path.sep).join('/')], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout || '';
const m = out.match(/data-qa="([^"]*)"/);
if (!m) { console.error('Нет результата'); process.exit(2); }
const r = JSON.parse(m[1].replace(/&quot;/g, '"'));
console.log(`Задач: ${r.count}, семейств: ${r.fams}, ошибок: ${r.errors}`);
r.list.forEach(x => console.log(' -', x));
process.exit(r.errors ? 1 : 0);
