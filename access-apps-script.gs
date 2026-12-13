/**
 * Бесплатная система контроля доступа и Админ-панель для «Риелтор Pro» (0 ₽, без сервера 24/7).
 *
 * КАК ПОДКЛЮЧИТЬ ЗА 2 МИНУТЫ:
 * 1. Создайте новую Google Таблицу (https://sheets.new), назовите её, например: «Риелтор Pro — Доступы».
 * 2. В первой строке (A1:H1) впишите 8 заголовков:
 *    Telegram ID | Username | Имя | Статус | Действует до | Тариф | Заметка | Добавлен
 * 3. В меню откройте: Расширения -> Apps Script.
 * 4. Удалите всё, вставьте этот код целиком.
 * 5. (Рекомендуется для максимальной защиты) Вставьте токен вашего бота от @BotFather в BOT_TOKEN ниже —
 *    тогда скрипт будет проверять криптографическую подпись Telegram initData.
 *    (Можно оставить пустым — тогда проверка будет по Telegram ID.)
 * 6. Нажмите Сохранить -> Начать развёртывание -> Новое развёртывание -> Веб-приложение:
 *    - Запуск от имени: От моего имени
 *    - У кого есть доступ: Все
 * 7. Скопируйте полученную ссылку (https://script.google.com/macros/s/.../exec) и пришлите мне —
 *    я сразу подключу её к вашему приложению!
 */

var ADMIN_ID = '5615067947';
var BOT_TOKEN = ''; // Необязательно, но рекомендуется: вставьте сюда токен бота от @BotFather

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function getSheet() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Telegram ID', 'Username', 'Имя', 'Статус', 'Действует до', 'Тариф', 'Заметка', 'Добавлен']);
  }
  return sheet;
}

function todayISO() {
  return Utilities.formatDate(new Date(), 'Europe/Moscow', 'yyyy-MM-dd');
}

function addDaysISO(baseIso, days) {
  var base = baseIso && /^\d{4}-\d{2}-\d{2}$/.test(baseIso) ? new Date(baseIso + 'T12:00:00Z') : new Date();
  var now = new Date();
  if (base.getTime() < now.getTime()) base = now;
  base.setDate(base.getDate() + Number(days));
  return Utilities.formatDate(base, 'Europe/Moscow', 'yyyy-MM-dd');
}

function formatCellDate(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Europe/Moscow', 'yyyy-MM-dd');
  }
  return String(val).trim();
}

function verifyInitData(initDataStr) {
  if (!initDataStr) return null;
  var params = {};
  var pairs = initDataStr.split('&');
  for (var i = 0; i < pairs.length; i++) {
    var idx = pairs[i].indexOf('=');
    if (idx === -1) continue;
    var k = decodeURIComponent(pairs[i].slice(0, idx));
    var v = decodeURIComponent(pairs[i].slice(idx + 1));
    params[k] = v;
  }

  var userObj = null;
  try {
    if (params.user) userObj = JSON.parse(params.user);
  } catch (_) {}

  if (!BOT_TOKEN) {
    return userObj;
  }

  var hash = params.hash || '';
  if (!hash) return null;

  var keys = Object.keys(params)
    .filter(function (k) { return k !== 'hash'; })
    .sort();
  var dataCheckString = keys
    .map(function (k) { return k + '=' + params[k]; })
    .join('\n');

  var secretKey = Utilities.computeHmacSha256Signature(
    Utilities.newBlob(BOT_TOKEN).getBytes(),
    Utilities.newBlob('WebAppData').getBytes()
  );
  var computedBytes = Utilities.computeHmacSha256Signature(
    Utilities.newBlob(dataCheckString).getBytes(),
    secretKey
  );
  var computedHex = computedBytes
    .map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); })
    .join('');

  if (computedHex.toLowerCase() !== hash.toLowerCase()) {
    return null;
  }
  return userObj;
}

function resolveCaller(payload) {
  var verified = verifyInitData(payload.initData || '');
  if (verified && verified.id) {
    return {
      id: String(verified.id),
      username: String(verified.username || '').toLowerCase(),
      name: [verified.first_name, verified.last_name].filter(Boolean).join(' '),
      verified: true,
    };
  }
  if (BOT_TOKEN) {
    return null; // Строгий режим: если BOT_TOKEN задан, неподписанные запросы отклоняются
  }
  if (!payload.uid) return null;
  return {
    id: String(payload.uid).trim(),
    username: String(payload.username || '').replace(/^@/, '').toLowerCase(),
    name: String(payload.name || '').trim(),
    verified: false,
  };
}

function checkUserAccess(caller) {
  if (!caller || !caller.id) {
    return { ok: true, allowed: false, isAdmin: false, reason: 'no_user' };
  }
  if (caller.id === ADMIN_ID) {
    return {
      ok: true,
      allowed: true,
      isAdmin: true,
      plan: 'Администратор',
      expiresAt: 'Навсегда',
    };
  }

  var sheet = getSheet();
  var rows = sheet.getDataRange().getValues();
  var today = todayISO();

  for (var i = 1; i < rows.length; i++) {
    var rowUid = String(rows[i][0] || '').trim();
    var rowUser = String(rows[i][1] || '').replace(/^@/, '').trim().toLowerCase();
    var matchedById = rowUid && rowUid === caller.id;
    var matchedByUsername = !rowUid && rowUser && caller.username && rowUser === caller.username;

    if (matchedById || matchedByUsername) {
      // При первом входе по @username автоматически закрепляем числовой Telegram ID
      if (matchedByUsername) {
        sheet.getRange(i + 1, 1).setValue(caller.id);
      }
      if (!rows[i][2] && caller.name) {
        sheet.getRange(i + 1, 3).setValue(caller.name);
      }

      var status = String(rows[i][3] || '').trim().toLowerCase();
      var expRaw = formatCellDate(rows[i][4]);
      var plan = String(rows[i][5] || 'Подписка').trim();

      if (status !== 'активен' && status !== 'active' && status !== 'да') {
        return { ok: true, allowed: false, isAdmin: false, revoked: true, plan: plan, expiresAt: expRaw };
      }

      var isForever = expRaw.toLowerCase() === 'навсегда' || expRaw.toLowerCase() === 'forever' || expRaw === '';
      if (!isForever && expRaw < today) {
        return { ok: true, allowed: false, isAdmin: false, expired: true, plan: plan, expiresAt: expRaw };
      }

      return {
        ok: true,
        allowed: true,
        isAdmin: false,
        plan: plan,
        expiresAt: isForever ? 'Навсегда' : expRaw,
      };
    }
  }

  return { ok: true, allowed: false, isAdmin: false, reason: 'not_found' };
}

function listUsers() {
  var sheet = getSheet();
  var rows = sheet.getDataRange().getValues();
  var today = todayISO();
  var users = [];

  for (var i = 1; i < rows.length; i++) {
    var uid = String(rows[i][0] || '').trim();
    var username = String(rows[i][1] || '').replace(/^@/, '').trim();
    if (!uid && !username) continue;
    var status = String(rows[i][3] || 'Активен').trim();
    var exp = formatCellDate(rows[i][4]);
    var isForever = exp.toLowerCase() === 'навсегда' || exp === '';
    var effectiveStatus = status;
    if (status.toLowerCase() === 'активен' && !isForever && exp < today) {
      effectiveStatus = 'Истёк';
    }
    users.push({
      row: i + 1,
      uid: uid,
      username: username,
      name: String(rows[i][2] || '').trim(),
      status: effectiveStatus,
      rawStatus: status,
      expiresAt: isForever ? 'Навсегда' : exp,
      plan: String(rows[i][5] || '').trim(),
      note: String(rows[i][6] || '').trim(),
      addedAt: formatCellDate(rows[i][7]),
    });
  }
  users.reverse();
  return { ok: true, users: users };
}

function grantUser(payload) {
  var sheet = getSheet();
  var targetInput = String(payload.target || '').trim();
  if (!targetInput) return { ok: false, error: 'Укажите Telegram ID или @username' };

  var isNumeric = /^\d+$/.test(targetInput);
  var targetUid = isNumeric ? targetInput : '';
  var targetUsername = isNumeric ? '' : targetInput.replace(/^@/, '').toLowerCase();
  var name = String(payload.clientName || '').trim();
  var duration = String(payload.duration || '30'); // '30' | '90' | '365' | 'forever'
  var note = String(payload.note || '').trim();

  var planMap = {
    '30': '30 дней (599 ₽)',
    '90': '90 дней (1 499 ₽)',
    '365': 'Год (4 500 ₽)',
    forever: 'Навсегда',
  };
  var planLabel = planMap[duration] || duration + ' дней';
  var expiresAt = duration === 'forever' ? 'Навсегда' : addDaysISO('', Number(duration));
  var added = todayISO();

  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var rUid = String(rows[i][0] || '').trim();
    var rUser = String(rows[i][1] || '').replace(/^@/, '').trim().toLowerCase();
    if ((targetUid && rUid === targetUid) || (targetUsername && rUser === targetUsername)) {
      if (targetUid) sheet.getRange(i + 1, 1).setValue(targetUid);
      if (targetUsername) sheet.getRange(i + 1, 2).setValue(targetUsername);
      if (name) sheet.getRange(i + 1, 3).setValue(name);
      sheet.getRange(i + 1, 4).setValue('Активен');
      sheet.getRange(i + 1, 5).setValue(expiresAt);
      sheet.getRange(i + 1, 6).setValue(planLabel);
      if (note) sheet.getRange(i + 1, 7).setValue(note);
      return { ok: true, updated: true, expiresAt: expiresAt };
    }
  }

  sheet.appendRow([targetUid, targetUsername, name, 'Активен', expiresAt, planLabel, note, added]);
  return { ok: true, created: true, expiresAt: expiresAt };
}

function extendUser(payload) {
  var sheet = getSheet();
  var rowNum = Number(payload.row || 0);
  var days = Number(payload.days || 30);
  if (rowNum < 2 || rowNum > sheet.getLastRow()) return { ok: false, error: 'Запись не найдена' };
  var curExp = formatCellDate(sheet.getRange(rowNum, 5).getValue());
  var nextExp = curExp.toLowerCase() === 'навсегда' ? 'Навсегда' : addDaysISO(curExp, days);
  sheet.getRange(rowNum, 4).setValue('Активен');
  sheet.getRange(rowNum, 5).setValue(nextExp);
  return { ok: true, expiresAt: nextExp };
}

function setUserStatus(payload) {
  var sheet = getSheet();
  var rowNum = Number(payload.row || 0);
  if (rowNum < 2 || rowNum > sheet.getLastRow()) return { ok: false, error: 'Запись не найдена' };
  if (payload.remove) {
    sheet.deleteRow(rowNum);
    return { ok: true, deleted: true };
  }
  sheet.getRange(rowNum, 4).setValue(payload.active ? 'Активен' : 'Отключён');
  return { ok: true };
}

function handleRequest(payload) {
  var action = String(payload.action || 'check');
  var caller = resolveCaller(payload);

  if (action === 'check') {
    return checkUserAccess(caller);
  }

  // Все админ-действия доступны СТРОГО администратору (ADMIN_ID)
  if (!caller || caller.id !== ADMIN_ID) {
    return { ok: false, error: 'Доступ запрещён' };
  }

  if (action === 'list') return listUsers();
  if (action === 'grant') return grantUser(payload);
  if (action === 'extend') return extendUser(payload);
  if (action === 'toggle') return setUserStatus({ row: payload.row, active: Boolean(payload.active) });
  if (action === 'delete') return setUserStatus({ row: payload.row, remove: true });

  return { ok: false, error: 'Unknown action' };
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  return jsonOut(handleRequest(p));
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    return jsonOut(handleRequest(body));
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}
