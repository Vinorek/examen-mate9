/**
 * Сбор отзывов для сайта «Mate pentru fiecare».
 * Скрипт привязан к Google-таблице (Расширения → Apps Script).
 *
 * - POST: сайт отправляет отзыв, он записывается строкой в лист «Feedback».
 * - GET: сайт получает список ОДОБРЕННЫХ комментариев.
 *   Показываются только строки, где type = "comentariu" и в столбце
 *   "approved" стоит TRUE (поставьте галочку вручную после проверки).
 *   Предложения (type = "sugestie") публично не показываются никогда.
 * - Каждый новый отзыв дублируется письмом владельцу таблицы.
 * - Результаты учеников (type = "rezultat") пишутся на отдельный лист «Results».
 */

var RESULTS_SHEET = 'Results';
var RESULTS_HEADERS = ['date', 'name', 'class', 'kind', 'item', 'score', 'max', 'percent', 'code', 'lang', 'details'];

var SHEET_NAME = 'Feedback';
var HEADERS = ['date', 'type', 'stars', 'name', 'role', 'message', 'lang', 'approved'];
var NOTIFY_BY_EMAIL = true;      // false — не слать письма
var MAX_MESSAGE = 600;           // как на сайте
var MIN_INTERVAL_MS = 15 * 1000; // защита от флуда (на весь сайт)

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().substring(0, max);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getResultsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(RESULTS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(RESULTS_SHEET);
    sh.appendRow(RESULTS_HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Результат теста/экзамена, отправленный учеником
function saveResult_(data) {
  var name = clean_(data.name, 60);
  if (name.length < 2) return json_({ ok: false, error: 'name' });
  var max = Number(data.max) || 0;
  var score = Math.max(0, Math.min(max || 1000, Number(data.score) || 0));
  var pct = max ? Math.round(score / max * 1000) / 10 : '';
  getResultsSheet_().appendRow([
    new Date(), name, clean_(data.class, 20), clean_(data.kind, 10), clean_(data.item, 10),
    score, max, pct, clean_(data.code, 14), clean_(data.lang, 4), clean_(data.details, 300)
  ]);
  return json_({ ok: true });
}

// Сайт запрашивает комментарии: fetch(FEEDBACK_URL)
function doGet() {
  var sh = getSheet_();
  var rows = sh.getDataRange().getValues();
  var out = [];
  for (var i = rows.length - 1; i >= 1 && out.length < 50; i--) {
    var r = rows[i];
    var approved = r[7] === true || String(r[7]).toUpperCase() === 'TRUE';
    if (r[1] === 'comentariu' && approved) {
      var d = r[0] instanceof Date
        ? Utilities.formatDate(r[0], Session.getScriptTimeZone(), 'dd.MM.yyyy')
        : '';
      out.push({ n: r[3], s: Number(r[2]) || 0, r: r[4], m: r[5], d: d });
    }
  }
  return json_({ comments: out });
}

// Сайт отправляет отзыв: fetch(FEEDBACK_URL, {method:'POST', body: JSON.stringify(...)})
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // honeypot: боты заполняют скрытое поле "website"
    if (data.website) return json_({ ok: true });

    if (data.type === 'rezultat') return saveResult_(data);

    var message = clean_(data.message, MAX_MESSAGE);
    if (message.length < 3) return json_({ ok: false, error: 'short' });

    var props = PropertiesService.getScriptProperties();
    var last = Number(props.getProperty('last') || 0);
    if (Date.now() - last < MIN_INTERVAL_MS) return json_({ ok: false, error: 'wait' });
    props.setProperty('last', String(Date.now()));

    var type = data.type === 'sugestie' ? 'sugestie' : 'comentariu';
    var stars = Math.max(0, Math.min(5, Number(data.stars) || 0));
    var name = clean_(data.name, 60);
    var role = clean_(data.role, 20);
    var lang = clean_(data.lang, 4);

    getSheet_().appendRow([new Date(), type, stars, name, role, message, lang, false]);

    if (NOTIFY_BY_EMAIL) {
      try {
        MailApp.sendEmail(
          Session.getEffectiveUser().getEmail(),
          'Новый отзыв на сайте (' + type + ')',
          'Тип: ' + type + '\nОценка: ' + stars + '/5\nИмя: ' + (name || '—') +
          '\nРоль: ' + (role || '—') + '\nЯзык: ' + lang + '\n\n' + message +
          '\n\nТаблица: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl()
        );
      } catch (mailErr) { /* письмо не критично */ }
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

// Запустите один раз вручную, чтобы выдать разрешения и создать лист.
function setup() {
  getSheet_();
  getResultsSheet_();
}
