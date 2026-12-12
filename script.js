/*
 * Attack Planner
 * Version: 1.0.0
 * Author: desdiogo
 * Description: Plans attacks from several villages to land at the same time.
 *   Nothing is automatic: the player opens each rally point and sends it.
 *
 * Published through the official Script Library. For testing on the beta
 * world only, it can be loaded from the quick bar:
 *   javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/attack-planner@main/script.js');
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------------

  const SCRIPT_NAME = 'Attack Planner';
  const VERSION = '1.0.0';
  const PANEL_ID = 'attack-planner';
  const STYLE_ID = 'attack-planner-style';
  const STORAGE_KEY = 'attackPlanner_v1';
  const STORAGE_VERSION = 1;
  const WORLD_CACHE_KEY_PREFIX = 'attackPlanner_world_';
  const LOG_PREFIX = '[Attack Planner]';

  // Time units.
  const MS_PER_SECOND = 1000;
  const SECONDS_PER_MINUTE = 60;
  const SECONDS_PER_HOUR = 3600;
  const MAX_MILLISECONDS = MS_PER_SECOND - 1;
  const MS_DIGITS = 3; // milliseconds are shown as 000–999

  // Never more than ~5 requests per second (Script Library rule).
  const MIN_REQUEST_GAP_MS = 200;
  // World data (interface.php) is read at most once per this period per world,
  // failures included (Script Library rule: at most once per hour).
  const WORLD_DATA_TTL_MS = SECONDS_PER_HOUR * MS_PER_SECOND;
  // Countdown refresh (display only).
  const TIMER_TICK_MS = 250;
  // The "leave soon" notice starts this many seconds before a departure.
  const ALERT_LEAD_SECONDS = 10;
  // Two departures closer than this get an "open the tabs beforehand" notice.
  const CLOSE_GAP_SECONDS = 10;
  // After the departure time, the row shows "Leave now" for this long, then "Missed".
  const DEPARTURE_GRACE_MS = MS_PER_SECOND;
  // Timestamps at or above this are epoch milliseconds.
  const EPOCH_MS_THRESHOLD = 1e12;
  // Time zones shift in steps of 15 minutes.
  const TIMEZONE_STEP_MINUTES = 15;
  const TIMEZONE_STEP_MS = TIMEZONE_STEP_MINUTES * SECONDS_PER_MINUTE * MS_PER_SECOND;
  // JavaScript months are 0-based, the date input is 1-based.
  const MONTH_OFFSET = 1;
  // Troops overview: the first page is 0.
  const FIRST_PAGE = 0;
  // Numbers in the page are parsed as base 10.
  const DECIMAL_RADIX = 10;

  // Units that can never be in an attack.
  const MILITIA_UNIT = 'militia';
  const EXCLUDED_UNITS = [MILITIA_UNIT];
  // Paladin and noble are units like the others, but only the player decides
  // whether they go: each has its own box, off by default, and shortcuts never touch it.
  const PALADIN_UNIT = 'knight';
  const NOBLE_UNIT = 'snob';
  const PLAYER_CHOICE_UNITS = [PALADIN_UNIT, NOBLE_UNIT];
  const PLAYER_CHOICE_LABELS = { knight: 'sendKnight', snob: 'sendSnob' };

  // Units each shortcut fills. `null` = every plannable unit.
  // Shortcuts never change the paladin/noble boxes (PLAYER_CHOICE_UNITS).
  const TROOP_SHORTCUTS = {
    offensive: ['axe', 'spy', 'light', 'marcher', 'ram', 'catapult'],
    defensive: ['spear', 'sword', 'archer', 'heavy'],
    all: null
  };
  const SHORTCUT_CUSTOM = 'custom';
  const SHORTCUT_KEYS = ['offensive', 'defensive', 'all', SHORTCUT_CUSTOM];
  const DEFAULT_SHORTCUT = 'offensive';

  // Coordinates: "500|500". The game shows village names as "Name (500|500) K55".
  const COORD_PATTERN = /(\d{1,3})\s*\|\s*(\d{1,3})/;
  const COORD_PATTERN_ALL = /(\d{1,3})\|(\d{1,3})/g;
  const VILLAGE_COORD_PATTERN = /\((\d{1,3})\|(\d{1,3})\)\s*K\d+/;
  const UNIT_IMAGE_PATTERN = /unit_([a-z]+)\./;
  const DATE_PATTERN = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
  const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
  const SERVER_DATE_PATTERN = /(\d{1,2})\/(\d{1,2})\/(\d{4})/;
  const SERVER_TIME_PATTERN = /(\d{1,2}):(\d{2}):(\d{2})/;

  // Row states (CSS class suffix and i18n key).
  const ROW_WAITING = 'waiting';
  const ROW_SOON = 'soon';
  const ROW_GO = 'go';
  const ROW_MISSED = 'missed';

  // ---------------------------------------------------------------------------
  // i18n
  // ---------------------------------------------------------------------------

  const I18N = {
    'pt-BR': {
      language: 'Idioma',
      close: 'Fechar',
      nextDeparture: 'Próxima saída',
      noNextDeparture: 'Nenhuma saída pendente.',
      targetSection: 'Alvo e horário de chegada',
      target: 'Alvo',
      targetPlaceholder: 'xxx|yyy',
      targetFromPage: 'Preenchido a partir desta página.',
      arrival: 'Chegada',
      arrivalHelp: 'Horário do servidor. Milissegundos opcionais.',
      milliseconds: 'ms',
      villagesSection: 'Aldeias e tropas',
      shortcuts: 'Atalhos',
      shortcut_offensive: 'Full ofensivo',
      shortcut_defensive: 'Full defensivo',
      shortcut_all: 'Tudo',
      shortcut_custom: 'Personalizado',
      shortcutHelp: 'Os atalhos só preenchem as tropas. Nada é enviado.',
      slowUnitsHelp: 'Com aríete ou catapulta (como no Full ofensivo e no Tudo), a aldeia anda na velocidade deles e o ataque sai mais cedo.',
      sendKnight: 'Enviar paladino',
      sendSnob: 'Enviar nobres',
      playerChoiceHelp: 'Só você decide: os atalhos não mudam estas caixas.',
      use: 'Usar',
      reserve: 'Reserva',
      reserveHelp: 'Quantas unidades ficam em casa em todas as aldeias.',
      village: 'Aldeia',
      include: 'Incluir',
      reloadTroops: 'Recarregar tropas',
      loadingTroops: 'Lendo as tropas… página {page}',
      loadedTroops: '{count} aldeias carregadas.',
      noPremium: 'Não foi possível ler a visualização de Tropas (exige Conta Premium). Só a aldeia atual aparece: digite as tropas dela.',
      noVillages: 'O grupo selecionado não tem aldeias. Escolha outro grupo no jogo.',
      calculate: 'Calcular',
      calculating: 'Calculando…',
      planSection: 'Plano',
      planEmpty: 'Clique em Calcular para montar o plano. Nada é enviado.',
      planStale: 'Algo mudou depois do cálculo. Clique em Calcular de novo.',
      troops: 'Tropas',
      slowest: 'Unidade mais lenta',
      travel: 'Tempo de viagem',
      departure: 'Saída',
      countdown: 'Cronômetro',
      openPlace: 'Abrir praça de reunião',
      openPlaceTitle: 'Abre a praça de reunião preenchida. Você clica em Atacar e Confirmar.',
      state_waiting: '',
      state_soon: 'Sair logo',
      state_go: 'Sair agora!',
      state_missed: 'Perdida',
      missedCount: '{count} saída(s) já passaram e foram marcadas como perdidas.',
      closePair: '{a} e {b} saem com {seconds}s de diferença: abra as abas antes.',
      skipped: 'Aldeias ignoradas: {list}',
      skip_noTroops: '{village} (sem tropas para enviar)',
      skip_sameVillage: '{village} (é o próprio alvo)',
      skip_noSpeed: '{village} (velocidade de {unit} desconhecida)',
      skip_noCoord: '{village} (coordenada desconhecida)',
      planReady: 'Plano pronto: {count} ataque(s). Nada foi enviado.',
      noRows: 'Nenhum ataque possível com essas configurações. Confira as aldeias, as tropas e a reserva.',
      errorTarget: 'Coordenada do alvo inválida. Use o formato xxx|yyy.',
      errorArrival: 'Data ou hora de chegada inválida.',
      errorWorldData: 'Não foi possível ler as velocidades das unidades do mundo. Tente de novo em uma hora.',
      errorTroops: 'Não foi possível ler as tropas.',
      errorGeneric: 'Attack Planner: ocorreu um erro. Veja o Console (F12).',
      bannerSoon: 'Sair em {seconds}s: {village}',
      bannerGo: 'Hora de sair: {village}',
      dismiss: 'OK',
      titleSoon: 'Sair logo — {village}',
      titleGo: 'Hora de sair — {village}',
      units: {
        spear: 'Lanceiro', sword: 'Espadachim', axe: 'Bárbaro', archer: 'Arqueiro', spy: 'Explorador',
        light: 'Cavalaria leve', marcher: 'Arqueiro a cavalo', heavy: 'Cavalaria pesada', ram: 'Aríete',
        catapult: 'Catapulta', knight: 'Paladino', snob: 'Nobre', militia: 'Milícia'
      }
    },
    en: {
      language: 'Language',
      close: 'Close',
      nextDeparture: 'Next departure',
      noNextDeparture: 'No pending departure.',
      targetSection: 'Target and arrival time',
      target: 'Target',
      targetPlaceholder: 'xxx|yyy',
      targetFromPage: 'Filled in from this page.',
      arrival: 'Arrival',
      arrivalHelp: 'Server time. Milliseconds optional.',
      milliseconds: 'ms',
      villagesSection: 'Villages and troops',
      shortcuts: 'Shortcuts',
      shortcut_offensive: 'Full offensive',
      shortcut_defensive: 'Full defensive',
      shortcut_all: 'All',
      shortcut_custom: 'Custom',
      shortcutHelp: 'Shortcuts only fill in the troops. Nothing is sent.',
      slowUnitsHelp: 'With rams or catapults (as in Full offensive and All), the village moves at their speed and the attack leaves earlier.',
      sendKnight: 'Send paladin',
      sendSnob: 'Send noblemen',
      playerChoiceHelp: 'Your call only: shortcuts never change these boxes.',
      use: 'Use',
      reserve: 'Reserve',
      reserveHelp: 'How many stay home in every village.',
      village: 'Village',
      include: 'Include',
      reloadTroops: 'Reload troops',
      loadingTroops: 'Reading troops… page {page}',
      loadedTroops: '{count} villages loaded.',
      noPremium: 'Could not read the Troops overview (needs a Premium Account). Only the current village is listed: type its troops.',
      noVillages: 'The selected group has no villages. Pick another group in the game.',
      calculate: 'Calculate',
      calculating: 'Calculating…',
      planSection: 'Plan',
      planEmpty: 'Click Calculate to build the plan. Nothing is sent.',
      planStale: 'Something changed after calculating. Click Calculate again.',
      troops: 'Troops',
      slowest: 'Slowest unit',
      travel: 'Travel time',
      departure: 'Departure',
      countdown: 'Countdown',
      openPlace: 'Open rally point',
      openPlaceTitle: 'Opens the rally point pre-filled. You click Attack and Confirm.',
      state_waiting: '',
      state_soon: 'Leave soon',
      state_go: 'Leave now!',
      state_missed: 'Missed',
      missedCount: '{count} departure(s) already passed and are marked as missed.',
      closePair: '{a} and {b} leave {seconds}s apart: open the tabs beforehand.',
      skipped: 'Skipped villages: {list}',
      skip_noTroops: '{village} (no troops to send)',
      skip_sameVillage: '{village} (it is the target)',
      skip_noSpeed: '{village} (unknown speed of {unit})',
      skip_noCoord: '{village} (unknown coordinate)',
      planReady: 'Plan ready: {count} attack(s). Nothing has been sent.',
      noRows: 'No attack is possible with these settings. Check the villages, troops and reserve.',
      errorTarget: 'Invalid target coordinate. Use the xxx|yyy format.',
      errorArrival: 'Invalid arrival date or time.',
      errorWorldData: 'Could not read the unit speeds of this world. Try again in an hour.',
      errorTroops: 'Could not read the troops.',
      errorGeneric: 'Attack Planner: something went wrong. See the Console (F12).',
      bannerSoon: 'Leave in {seconds}s: {village}',
      bannerGo: 'Time to leave: {village}',
      dismiss: 'OK',
      titleSoon: 'Leave soon — {village}',
      titleGo: 'Time to leave — {village}',
      units: {
        spear: 'Spear fighter', sword: 'Swordsman', axe: 'Axeman', archer: 'Archer', spy: 'Scout',
        light: 'Light cavalry', marcher: 'Mounted archer', heavy: 'Heavy cavalry', ram: 'Ram',
        catapult: 'Catapult', knight: 'Paladin', snob: 'Nobleman', militia: 'Militia'
      }
    }
  };

  const FALLBACK_LANG = 'en';
  let currentLang = 'pt-BR';

  function t(key, params) {
    const dict = I18N[currentLang] || I18N[FALLBACK_LANG];
    let text = dict[key];
    if (text === undefined) text = I18N[FALLBACK_LANG][key];
    if (text === undefined) return key;
    if (params) {
      Object.keys(params).forEach(function (name) {
        text = text.split('{' + name + '}').join(String(params[name]));
      });
    }
    return text;
  }

  function unitName(unit) {
    const dict = I18N[currentLang] || I18N[FALLBACK_LANG];
    return (dict.units && dict.units[unit]) || I18N[FALLBACK_LANG].units[unit] || unit;
  }

  /**
   * Saved choice → Portuguese server (locale or .com.br) → browser language → English.
   * The browser language matters on beta worlds (e.g. ZZ1), whose game locale is English.
   */
  function detectLanguage(saved, gameData, hostname, languages) {
    if (saved && I18N[saved]) return saved;
    const locale = String((gameData && gameData.locale) || '').replace('_', '-').toLowerCase();
    if (locale.indexOf('pt') === 0) return 'pt-BR';
    if (/\.com\.br$/i.test(hostname || '')) return 'pt-BR';
    const browser = (languages || []).map(function (l) { return String(l).toLowerCase(); });
    for (let i = 0; i < browser.length; i++) {
      if (browser[i].indexOf('pt') === 0) return 'pt-BR';
      if (browser[i].indexOf('en') === 0) return 'en';
    }
    return FALLBACK_LANG;
  }

  function browserLanguages() {
    if (typeof navigator === 'undefined') return [];
    return navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
  }

  // ---------------------------------------------------------------------------
  // Core calculation (pure functions: no DOM, no globals)
  // ---------------------------------------------------------------------------

  function pad(n, digits) {
    return String(n).padStart(digits || 2, '0');
  }

  const Core = {
    /** "500|500" (spaces allowed) → { x, y }, or null. */
    parseCoord: function (text) {
      const m = COORD_PATTERN.exec(String(text || ''));
      return m ? { x: Number(m[1]), y: Number(m[2]) } : null;
    },

    formatCoord: function (c) {
      return c ? c.x + '|' + c.y : '';
    },

    distance: function (a, b) {
      return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
    },

    /** Troops that go: row value − reserve, only for the enabled units, only counts > 0. */
    troopsToSend: function (values, reserve, enabled) {
      const out = {};
      Object.keys(values || {}).forEach(function (unit) {
        if (!enabled[unit] || EXCLUDED_UNITS.indexOf(unit) !== -1) return;
        const count = Math.max(0, Math.floor(Number(values[unit]) || 0) - Math.max(0, Math.floor(Number(reserve[unit]) || 0)));
        if (count > 0) out[unit] = count;
      });
      return out;
    },

    /**
     * Unit with troops and the highest minutes per field.
     * Returns { unit } or { missing: unit } when a unit with troops has no known speed.
     */
    slowestUnit: function (troops, speeds) {
      let slowest = null;
      const units = Object.keys(troops);
      for (let i = 0; i < units.length; i++) {
        const unit = units[i];
        if (!(troops[unit] > 0)) continue;
        const speed = Number(speeds[unit]);
        if (!(speed > 0)) return { missing: unit };
        if (!slowest || speed > Number(speeds[slowest])) slowest = unit;
      }
      return slowest ? { unit: slowest } : null;
    },

    /** Travel time in whole seconds (rounding still to verify on ZZ1). */
    travelSeconds: function (distance, minutesPerField) {
      return Math.round(distance * minutesPerField * SECONDS_PER_MINUTE);
    },

    /**
     * Rows sorted by departure, plus skipped villages.
     * villages: [{ id, name, coord: {x,y}|null, values: {unit: n}, include }]
     */
    buildPlan: function (villages, target, arrivalMs, enabled, reserve, speeds) {
      const rows = [];
      const skipped = [];
      villages.forEach(function (v) {
        if (!v.include) return;
        if (!v.coord) { skipped.push({ village: v, reason: 'noCoord' }); return; }
        const dist = Core.distance(v.coord, target);
        if (!(dist > 0)) { skipped.push({ village: v, reason: 'sameVillage' }); return; }
        const troops = Core.troopsToSend(v.values, reserve, enabled);
        const slow = Core.slowestUnit(troops, speeds);
        if (!slow) { skipped.push({ village: v, reason: 'noTroops' }); return; }
        if (slow.missing) { skipped.push({ village: v, reason: 'noSpeed', unit: slow.missing }); return; }
        const travelSec = Core.travelSeconds(dist, Number(speeds[slow.unit]));
        rows.push({
          villageId: v.id,
          name: v.name,
          coord: v.coord,
          troops: troops,
          slowest: slow.unit,
          distance: dist,
          travelSec: travelSec,
          departureMs: arrivalMs - travelSec * MS_PER_SECOND
        });
      });
      rows.sort(function (a, b) { return a.departureMs - b.departureMs; });
      return { rows: rows, skipped: skipped };
    },

    /** Consecutive pending departures closer than gapMs. */
    closePairs: function (rows, gapMs, nowMs) {
      const pending = rows.filter(function (r) { return r.departureMs >= nowMs; });
      const out = [];
      for (let i = 1; i < pending.length; i++) {
        const gap = pending[i].departureMs - pending[i - 1].departureMs;
        if (gap < gapMs) out.push({ a: pending[i - 1], b: pending[i], gapMs: gap });
      }
      return out;
    },

    /**
     * Rally point URL, pre-filled (parameter names still to verify on ZZ1).
     * extra: other params to keep, e.g. { t: sitterId }.
     */
    rallyPointUrl: function (sourceId, target, troops, extra) {
      const params = new URLSearchParams();
      params.set('village', String(sourceId));
      if (extra) Object.keys(extra).forEach(function (k) { if (extra[k]) params.set(k, extra[k]); });
      params.set('screen', 'place');
      if (target.id) {
        params.set('target', String(target.id));
      } else {
        params.set('x', String(target.x));
        params.set('y', String(target.y));
      }
      Object.keys(troops).forEach(function (unit) {
        if (troops[unit] > 0) params.set(unit, String(troops[unit]));
      });
      return '/game.php?' + params.toString();
    },

    /**
     * Server wall-clock date ("YYYY-MM-DD"), time ("HH:MM[:SS]") and ms → epoch ms.
     * offsetMs is the server display shift (shown time − epoch). Null if invalid.
     */
    parseArrival: function (dateText, timeText, msText, offsetMs) {
      const d = DATE_PATTERN.exec(String(dateText || '').trim());
      const tm = TIME_PATTERN.exec(String(timeText || '').trim());
      if (!d || !tm) return null;
      const msRaw = String(msText === undefined || msText === null ? '' : msText).trim();
      const ms = msRaw === '' ? 0 : Number(msRaw);
      if (!Number.isInteger(ms) || ms < 0 || ms > MAX_MILLISECONDS) return null;
      const year = Number(d[1]);
      const month = Number(d[2]) - MONTH_OFFSET;
      const day = Number(d[3]);
      const hours = Number(tm[1]);
      const minutes = Number(tm[2]);
      const seconds = tm[3] === undefined ? 0 : Number(tm[3]);
      const wall = Date.UTC(year, month, day, hours, minutes, seconds, ms);
      const check = new Date(wall);
      // Reject values Date.UTC silently rolls over (e.g. 31/02, 25:00).
      if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month || check.getUTCDate() !== day ||
        check.getUTCHours() !== hours || check.getUTCMinutes() !== minutes || check.getUTCSeconds() !== seconds) {
        return null;
      }
      return wall - (offsetMs || 0);
    },

    /** Seconds → "h:mm:ss". */
    formatDuration: function (totalSeconds) {
      const total = Math.max(0, Math.floor(totalSeconds));
      return Math.floor(total / SECONDS_PER_HOUR) + ':' +
        pad(Math.floor((total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE)) + ':' + pad(total % SECONDS_PER_MINUTE);
    },

    /** Whole seconds left, rounded up, so 0 shows only when the departure is due. */
    countdownSeconds: function (departureMs, nowMs) {
      return Math.max(0, Math.ceil((departureMs - nowMs) / MS_PER_SECOND));
    },

    /** Row state at `nowMs`. */
    rowState: function (departureMs, nowMs) {
      if (nowMs > departureMs + DEPARTURE_GRACE_MS) return ROW_MISSED;
      if (nowMs >= departureMs) return ROW_GO;
      if (departureMs - nowMs <= ALERT_LEAD_SECONDS * MS_PER_SECOND) return ROW_SOON;
      return ROW_WAITING;
    }
  };

  // ---------------------------------------------------------------------------
  // Game-page parsing (works on any Document, never evals)
  // ---------------------------------------------------------------------------

  const Parser = {
    /** Unit code of each header cell (null for non-unit cells), in order. */
    unitColumns: function (headerRow) {
      return Array.prototype.map.call(headerRow.children, function (cell) {
        const img = cell.querySelector('img');
        const m = img ? UNIT_IMAGE_PATTERN.exec(img.getAttribute('src') || '') : null;
        return m ? m[1] : null;
      });
    },

    /** Coordinate of a village label: "Name (500|500) K55" first, else the last x|y in it. */
    coordFromLabel: function (text) {
      const s = String(text || '');
      const m = VILLAGE_COORD_PATTERN.exec(s);
      if (m) return { x: Number(m[1]), y: Number(m[2]) };
      const all = s.match(COORD_PATTERN_ALL);
      return all ? Core.parseCoord(all[all.length - 1]) : null;
    },

    villageIdFromRow: function (row) {
      const tagged = row.querySelector('[data-id]');
      if (tagged && /^\d+$/.test(tagged.getAttribute('data-id'))) return Number(tagged.getAttribute('data-id'));
      const link = row.querySelector('a[href*="village="]');
      if (!link) return null;
      const m = /[?&]village=(\d+)/.exec(link.getAttribute('href') || '');
      return m ? Number(m[1]) : null;
    },

    /**
     * Troops overview page → { villages: [{ id, name, coord, home }], lastPage } or null
     * when the page has no troops table (no Premium, or another screen).
     */
    parseTroopsOverview: function (doc, units) {
      const table = doc.getElementById('units_table') || Array.prototype.find.call(doc.querySelectorAll('table'), function (tb) {
        return !!tb.querySelector('th img[src*="unit_"]');
      });
      if (!table) return null;
      const headerRow = table.querySelector('thead tr') || table.querySelector('tr');
      if (!headerRow) return null;
      const columns = Parser.unitColumns(headerRow);
      const unitCols = columns.filter(function (u) { return !!u; });
      if (!unitCols.length) return null;

      const villages = [];
      const seen = {};
      // The overview may have one <tbody> per village: read the rows of all of them
      // (but not the rows of tables nested inside a cell).
      const rows = Array.prototype.filter.call(table.querySelectorAll('tr'), function (row) {
        return row.closest('table') === table;
      });
      rows.forEach(function (row) {
        if (row === headerRow) return;
        const id = Parser.villageIdFromRow(row);
        if (!id || seen[id]) return;
        const unitCells = row.querySelectorAll('td.unit-item');
        let counts = null;
        if (unitCells.length === unitCols.length) {
          counts = Array.prototype.map.call(unitCells, function (c) { return c.textContent; });
        } else if (row.cells.length === columns.length) {
          counts = [];
          columns.forEach(function (u, i) { if (u) counts.push(row.cells[i].textContent); });
        }
        if (!counts) return;
        const labelEl = row.querySelector('.quickedit-label') || row.querySelector('a[href*="village="]');
        const label = labelEl ? labelEl.textContent.trim() : String(id);
        const home = {};
        unitCols.forEach(function (unit, i) {
          if (units.indexOf(unit) === -1) return;
          home[unit] = Math.max(0, parseInt(String(counts[i]).replace(/\D/g, ''), DECIMAL_RADIX) || 0);
        });
        seen[id] = true;
        villages.push({ id: id, name: label, coord: Parser.coordFromLabel(label), home: home });
      });

      let lastPage = FIRST_PAGE;
      Array.prototype.forEach.call(doc.querySelectorAll('a.paged-nav-item'), function (a) {
        const m = /[?&]page=(\d+)/.exec(a.getAttribute('href') || '');
        if (m) lastPage = Math.max(lastPage, Number(m[1]));
      });
      return { villages: villages, lastPage: lastPage };
    },

    /** get_unit_info XML → { unit: minutesPerField }. */
    parseUnitSpeeds: function (xml) {
      const config = xml.querySelector('config');
      if (!config) return null;
      const out = {};
      Array.prototype.forEach.call(config.children, function (unitEl) {
        const speedEl = unitEl.querySelector('speed');
        const speed = speedEl ? Number(speedEl.textContent) : NaN;
        if (speed > 0) out[unitEl.nodeName] = speed;
      });
      return Object.keys(out).length ? out : null;
    },

    /** Village info screen → { coord } of the village shown, or null. */
    parseVillageInfo: function (doc) {
      const content = doc.getElementById('content_value');
      if (!content) return null;
      const cells = content.querySelectorAll('table.vis td');
      for (let i = 0; i < cells.length; i++) {
        const text = cells[i].textContent.trim();
        if (/^\d{1,3}\|\d{1,3}$/.test(text)) return { coord: Core.parseCoord(text) };
      }
      return null;
    }
  };

  function UserError(key, params) {
    this.key = key;
    this.params = params;
    this.message = key;
  }
  UserError.prototype = Object.create(Error.prototype);

  // Node (tests): export the pure parts and stop here.
  if (typeof module === 'object' && module && module.exports && typeof window === 'undefined') {
    module.exports = { Core: Core, I18N: I18N, detectLanguage: detectLanguage };
    return;
  }

  // ---------------------------------------------------------------------------
  // Browser-only from here on
  // ---------------------------------------------------------------------------

  const gameData = window.game_data;

  if (!gameData) {
    console.error(LOG_PREFIX, 'Tribal Wars page not detected.');
    return;
  }

  // Small DOM helpers (plain Web APIs, no jQuery).
  function removeById(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function textOf(id) {
    const el = document.getElementById(id);
    return el ? el.textContent : '';
  }

  function setVisible(el, visible) {
    if (el) el.style.display = visible ? '' : 'none';
  }

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    try { return Number(n).toLocaleString(currentLang); } catch (e) { return String(n); }
  }

  /** Village name, plus its coordinate when the name does not already show it. */
  function villageLabel(name, coord) {
    const c = Core.formatCoord(coord);
    return esc(name) + (c && String(name).indexOf(c) === -1 ? ' (' + esc(c) + ')' : '');
  }

  function urlParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  // Re-running the script: tear the old panel down first.
  if (window.AttackPlanner && typeof window.AttackPlanner.destroy === 'function') {
    try { window.AttackPlanner.destroy(); } catch (e) { console.warn(LOG_PREFIX, e); }
  }
  removeById(PANEL_ID);
  removeById(STYLE_ID);

  /** Units that can be planned on this world, in the game's order. */
  function plannableUnits() {
    return (gameData.units || []).filter(function (u) { return EXCLUDED_UNITS.indexOf(u) === -1; });
  }

  function overviewUrl(page) {
    let url = gameData.link_base_pure + 'overview_villages&mode=units&type=own_home';
    const group = urlParam('group');
    if (group !== null) url += '&group=' + encodeURIComponent(group);
    return url + '&page=' + page;
  }

  // ---------------------------------------------------------------------------
  // Storage
  // ---------------------------------------------------------------------------

  const Storage = {
    read: function (key) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        console.warn(LOG_PREFIX, 'Could not read', key, e);
        return null;
      }
    },
    write: function (key, data) {
      try {
        window.localStorage.setItem(key, JSON.stringify(data));
      } catch (e) {
        console.warn(LOG_PREFIX, 'Could not save', key, e);
      }
    },
    load: function () {
      const data = Storage.read(STORAGE_KEY);
      return data && data.version === STORAGE_VERSION ? data : null;
    },
    save: function (data) {
      Storage.write(STORAGE_KEY, Object.assign({ version: STORAGE_VERSION }, data));
    }
  };

  // ---------------------------------------------------------------------------
  // Request queue: every game request goes through here (>= 200 ms apart)
  // ---------------------------------------------------------------------------

  const RequestQueue = (function () {
    let chain = Promise.resolve();
    let lastStart = 0;
    function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
    return {
      /** Runs `task` (returns a Promise) after the previous one, keeping the minimum gap. */
      run: function (task) {
        const p = chain.then(function () {
          const delay = lastStart + MIN_REQUEST_GAP_MS - Date.now();
          return (delay > 0 ? wait(delay) : Promise.resolve()).then(function () {
            lastStart = Date.now();
            return task();
          });
        });
        chain = p.catch(function () { /* keep the queue alive */ });
        return p;
      }
    };
  })();

  /** GET a same-origin URL through the queue and resolve with the response text. */
  function fetchText(url) {
    return RequestQueue.run(function () {
      return window.fetch(url, { credentials: 'same-origin' }).then(function (res) {
        if (!res.ok) throw new Error(url + ': HTTP ' + res.status);
        return res.text();
      });
    });
  }

  function fetchDocument(url) {
    return fetchText(url).then(function (html) {
      return new DOMParser().parseFromString(html, 'text/html');
    });
  }

  // ---------------------------------------------------------------------------
  // World data (unit speeds), cached per world, at most one request per hour
  // ---------------------------------------------------------------------------

  const WorldData = {
    key: function () { return WORLD_CACHE_KEY_PREFIX + (gameData.world || window.location.host); },

    cached: function () {
      const c = Storage.read(WorldData.key());
      if (c && typeof c.time === 'number' && Date.now() - c.time < WORLD_DATA_TTL_MS) return c;
      return null;
    },

    /** Resolves with { unit: minutesPerField }, or rejects with a UserError. */
    speeds: function () {
      const cache = WorldData.cached();
      if (cache) {
        return cache.speeds ? Promise.resolve(cache.speeds) : Promise.reject(new UserError('errorWorldData'));
      }
      return fetchText('/interface.php?func=get_unit_info').then(function (text) {
        return Parser.parseUnitSpeeds(new DOMParser().parseFromString(text, 'text/xml'));
      }).catch(function (e) {
        console.warn(LOG_PREFIX, 'get_unit_info failed', e);
        return null;
      }).then(function (speeds) {
        // Failures are cached too, so a failing endpoint is not requested again within the hour.
        Storage.write(WorldData.key(), { time: Date.now(), speeds: speeds });
        if (!speeds) throw new UserError('errorWorldData');
        return speeds;
      });
    }
  };

  // ---------------------------------------------------------------------------
  // Server clock
  // ---------------------------------------------------------------------------

  const Clock = {
    offsetMs: 0,
    init: function () {
      // Shift between the server's displayed time and epoch (for display and input only).
      const d = SERVER_DATE_PATTERN.exec(textOf('serverDate'));
      const tm = SERVER_TIME_PATTERN.exec(textOf('serverTime'));
      if (d && tm) {
        const shown = Date.UTC(Number(d[3]), Number(d[2]) - MONTH_OFFSET, Number(d[1]),
          Number(tm[1]), Number(tm[2]), Number(tm[3]));
        Clock.offsetMs = Math.round((shown - Clock.now()) / TIMEZONE_STEP_MS) * TIMEZONE_STEP_MS;
      }
    },
    now: function () {
      if (window.Timing && typeof window.Timing.getCurrentServerTime === 'function') {
        const v = Number(window.Timing.getCurrentServerTime());
        if (v > EPOCH_MS_THRESHOLD) return v;
      }
      return Date.now();
    },
    wall: function (ms) { return new Date(ms + Clock.offsetMs); },
    /** "dd/mm hh:mm:ss:mmm" in server time. */
    format: function (ms) {
      const d = Clock.wall(ms);
      return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + MONTH_OFFSET) + ' ' +
        pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) +
        ':' + pad(d.getUTCMilliseconds(), MS_DIGITS);
    },
    /** "YYYY-MM-DD" of the server's current day (default for the date input). */
    today: function () {
      const d = Clock.wall(Clock.now());
      return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + MONTH_OFFSET) + '-' + pad(d.getUTCDate());
    }
  };

  // ---------------------------------------------------------------------------
  // Alerts (inform only: countdown, highlight, banner, tab title — never game actions)
  // ---------------------------------------------------------------------------

  const Alerts = {
    timerId: null,
    originalTitle: document.title,
    titleActive: false,

    start: function () {
      Alerts.stop();
      Alerts.timerId = window.setInterval(Alerts.tick, TIMER_TICK_MS);
      Alerts.tick();
    },

    stop: function () {
      if (Alerts.timerId) window.clearInterval(Alerts.timerId);
      Alerts.timerId = null;
    },

    tick: function () {
      const plan = App.state.plan;
      if (!plan) return;
      const now = Clock.now();
      let next = null;
      let missed = 0;
      plan.rows.forEach(function (row) {
        const state = Core.rowState(row.departureMs, now);
        if (!next && state !== ROW_MISSED) next = row;
        if (state === ROW_SOON && !row.alertedSoon) {
          row.alertedSoon = true;
          Alerts.notify('bannerSoon', 'titleSoon', row, now);
        }
        if (state === ROW_GO && !row.alertedGo) {
          row.alertedSoon = true;
          row.alertedGo = true;
          Alerts.notify('bannerGo', 'titleGo', row, now);
        }
        if (state === ROW_MISSED) missed++;
        App.renderRowTick(row, state, now);
      });
      App.renderNext(next, now);
      App.renderMissed(missed);
    },

    notify: function (bannerKey, titleKey, row, now) {
      const seconds = Math.max(0, Math.ceil((row.departureMs - now) / MS_PER_SECOND));
      App.showBanner(t(bannerKey, { seconds: seconds, village: row.name }));
      if (!Alerts.titleActive) Alerts.originalTitle = document.title;
      Alerts.titleActive = true;
      document.title = '(!) ' + t(titleKey, { village: row.name });
    },

    clearTitle: function () {
      if (Alerts.titleActive) document.title = Alerts.originalTitle;
      Alerts.titleActive = false;
    },

    destroy: function () {
      Alerts.stop();
      Alerts.clearTitle();
    }
  };

  // ---------------------------------------------------------------------------
  // App state + UI
  // ---------------------------------------------------------------------------

  function shortcutUnits(key, units) {
    if (key === SHORTCUT_CUSTOM) return null;
    const list = TROOP_SHORTCUTS[key];
    return units.filter(function (u) {
      if (PLAYER_CHOICE_UNITS.indexOf(u) !== -1) return false;
      return list ? list.indexOf(u) !== -1 : true;
    });
  }

  function defaultSettings(units) {
    const enabled = {};
    const reserve = {};
    const chosen = shortcutUnits(DEFAULT_SHORTCUT, units);
    units.forEach(function (u) {
      enabled[u] = chosen.indexOf(u) !== -1;
      reserve[u] = 0;
    });
    return { shortcut: DEFAULT_SHORTCUT, enabled: enabled, reserve: reserve };
  }

  // Saved values are untrusted (older versions, other worlds, hand edits).
  function mergeSettings(base, saved) {
    if (!saved || typeof saved !== 'object') return base;
    if (SHORTCUT_KEYS.indexOf(saved.shortcut) !== -1) base.shortcut = saved.shortcut;
    Object.keys(base.enabled).forEach(function (u) {
      if (saved.enabled && u in saved.enabled) base.enabled[u] = !!saved.enabled[u];
      if (saved.reserve && u in saved.reserve) base.reserve[u] = Math.max(0, Math.floor(Number(saved.reserve[u]) || 0));
    });
    return base;
  }

  function unitIcon(unit) {
    const base = window.image_base;
    const name = esc(unitName(unit));
    if (!base) return name;
    return '<img src="' + esc(base + 'unit/unit_' + unit + '.png') + '" alt="' + name + '" title="' + name + '">';
  }

  function troopsSummary(troops) {
    return Object.keys(troops).map(function (u) {
      return '<span class="ap-troop-cell">' + unitIcon(u) + ' ' + esc(fmtNum(troops[u])) + '</span>';
    }).join(' ');
  }

  const App = {
    root: null,
    // "Next departure" box: row shown (undefined = rebuild), its countdown element and text.
    nextShown: undefined,
    nextCountdown: null,
    nextText: null,

    find: function (selector) {
      return App.root ? App.root.querySelector(selector) : null;
    },

    setHtml: function (selector, html) {
      const el = App.find(selector);
      if (el) el.innerHTML = html;
      return el;
    },

    state: {
      units: [],
      settings: null,
      villages: [], // { id, name, coord, home, values, include }
      target: { text: '', id: null, fromPage: false },
      arrival: { date: '', time: '', ms: '' },
      plan: null, // { rows, skipped, closePairs }
      planStale: false,
      loading: false,
      calculating: false,
      progress: '',
      message: null, // { type: 'error'|'success'|'info', text }
      noPremium: false
    },

    init: function () {
      const saved = Storage.load() || {};
      const s = App.state;
      currentLang = detectLanguage(saved.lang, gameData, window.location.hostname, browserLanguages());
      s.units = plannableUnits();
      s.settings = mergeSettings(defaultSettings(s.units), saved.settings);
      Clock.init();
      s.arrival.date = Clock.today();
      App.readTargetFromPage();

      App.injectStyle();
      App.root = document.createElement('div');
      App.root.id = PANEL_ID;
      App.root.className = 'vis';
      const content = document.getElementById('content_value') || document.body;
      content.prepend(App.root);
      App.bindEvents();
      App.render();
      Alerts.start();
      App.loadTroops();
    },

    persist: function () {
      Storage.save({ lang: currentLang, settings: App.state.settings });
    },

    readTargetFromPage: function () {
      if (gameData.screen !== 'info_village') return;
      const info = Parser.parseVillageInfo(document);
      if (!info || !info.coord) return;
      const id = urlParam('id');
      App.state.target = {
        text: Core.formatCoord(info.coord),
        id: id && /^\d+$/.test(id) ? Number(id) : null,
        fromPage: true
      };
    },

    currentVillage: function () {
      const v = gameData.village || {};
      const coord = v.x !== undefined ? { x: Number(v.x), y: Number(v.y) } : Core.parseCoord(v.coord);
      const home = {};
      App.state.units.forEach(function (u) { home[u] = 0; });
      return { id: Number(v.id), name: v.name || String(v.id), coord: coord, home: home };
    },

    /** Row values = troops at home for the enabled units, 0 for the others. */
    fillValues: function (village) {
      const enabled = App.state.settings.enabled;
      village.values = {};
      App.state.units.forEach(function (u) {
        village.values[u] = enabled[u] ? (village.home[u] || 0) : 0;
      });
    },

    loadTroops: function () {
      const s = App.state;
      if (s.loading) return;
      s.loading = true;
      s.noPremium = false;
      s.message = null;
      s.progress = t('loadingTroops', { page: FIRST_PAGE + 1 });
      App.invalidatePlan();
      App.render();

      const merged = [];
      const seen = {};
      const add = function (list) {
        list.forEach(function (v) {
          if (seen[v.id]) return;
          seen[v.id] = true;
          merged.push(v);
        });
      };
      const readPage = function (page) {
        s.progress = t('loadingTroops', { page: page + 1 });
        App.renderProgress();
        return fetchDocument(overviewUrl(page)).then(function (doc) {
          return Parser.parseTroopsOverview(doc, s.units);
        });
      };

      readPage(FIRST_PAGE).then(function (first) {
        if (!first) return null;
        add(first.villages);
        let chain = Promise.resolve();
        for (let page = FIRST_PAGE + 1; page <= first.lastPage; page++) {
          chain = chain.then(function () {
            return readPage(page).then(function (res) { if (res) add(res.villages); });
          });
        }
        return chain.then(function () { return merged; });
      }).then(function (villages) {
        if (villages === null) {
          s.noPremium = true;
          villages = [App.currentVillage()];
        }
        villages.forEach(function (v) {
          v.include = true;
          App.fillValues(v);
        });
        s.villages = villages;
        if (!villages.length) s.message = { type: 'info', text: t('noVillages') };
        else if (!s.noPremium) s.message = { type: 'success', text: t('loadedTroops', { count: villages.length }) };
      }).catch(function (e) {
        App.handleError(e, 'errorTroops');
        if (!s.villages.length) {
          const v = App.currentVillage();
          v.include = true;
          App.fillValues(v);
          s.villages = [v];
        }
      }).then(function () {
        s.loading = false;
        s.progress = '';
        App.render();
      });
    },

    calculate: function () {
      const s = App.state;
      if (s.calculating || s.loading) return;
      const coord = Core.parseCoord(s.target.text);
      if (!coord) { App.setMessage('error', t('errorTarget')); return; }
      const arrivalMs = Core.parseArrival(s.arrival.date, s.arrival.time, s.arrival.ms, Clock.offsetMs);
      if (arrivalMs === null) { App.setMessage('error', t('errorArrival')); return; }
      const target = { x: coord.x, y: coord.y, id: s.target.id };

      s.calculating = true;
      s.message = null;
      App.render();
      WorldData.speeds().then(function (speeds) {
        const plan = Core.buildPlan(s.villages, target, arrivalMs, s.settings.enabled, s.settings.reserve, speeds);
        const now = Clock.now();
        plan.target = target;
        plan.arrivalMs = arrivalMs;
        plan.closePairs = Core.closePairs(plan.rows, CLOSE_GAP_SECONDS * MS_PER_SECOND, now);
        plan.rows.forEach(function (row) {
          // Departures already due when the plan is built do not trigger an alert.
          const state = Core.rowState(row.departureMs, now);
          row.alertedSoon = state !== ROW_WAITING;
          row.alertedGo = state === ROW_GO || state === ROW_MISSED;
        });
        s.plan = plan;
        s.planStale = false;
        s.message = plan.rows.length
          ? { type: 'success', text: t('planReady', { count: plan.rows.length }) }
          : { type: 'error', text: t('noRows') };
      }).catch(function (e) {
        App.handleError(e, 'errorGeneric');
      }).then(function () {
        s.calculating = false;
        App.render();
        Alerts.tick();
      });
    },

    /** Any input change: the old plan must not be used. */
    invalidatePlan: function () {
      const s = App.state;
      if (s.plan) s.planStale = true;
      s.plan = null;
      App.setHtml('.ap-next', App.nextHtml(null));
      App.setHtml('.ap-plan-body', App.planBodyHtml());
      App.bindPlanRows();
    },

    setMessage: function (type, text) {
      App.state.message = { type: type, text: text };
      App.renderMessage();
    },

    handleError: function (e, fallbackKey) {
      if (e instanceof UserError) {
        App.state.message = { type: 'error', text: t(e.key, e.params) };
      } else {
        console.error(LOG_PREFIX, e);
        App.state.message = { type: 'error', text: t(fallbackKey || 'errorGeneric') };
      }
      App.renderMessage();
    },

    applyShortcut: function (key) {
      const s = App.state;
      s.settings.shortcut = key;
      const chosen = shortcutUnits(key, s.units);
      if (chosen) {
        s.units.forEach(function (u) {
          if (PLAYER_CHOICE_UNITS.indexOf(u) === -1) s.settings.enabled[u] = chosen.indexOf(u) !== -1;
        });
        s.villages.forEach(App.fillValues);
      }
      App.persist();
      App.invalidatePlan();
      App.render();
    },

    toggleUnit: function (unit, on) {
      const s = App.state;
      s.settings.enabled[unit] = on;
      // The paladin/noble boxes are separate from the shortcuts.
      if (PLAYER_CHOICE_UNITS.indexOf(unit) === -1) s.settings.shortcut = SHORTCUT_CUSTOM;
      s.villages.forEach(function (v) { v.values[unit] = on ? (v.home[unit] || 0) : 0; });
      App.persist();
      App.invalidatePlan();
      App.render();
    },

    // ---- rendering -------------------------------------------------------

    render: function () {
      if (!App.root) return;
      const s = App.state;
      App.root.innerHTML =
        '<div class="ap-header">' +
          '<h3>' + esc(SCRIPT_NAME) + ' <small>v' + esc(VERSION) + '</small></h3>' +
          '<div>' +
            '<label>' + esc(t('language')) + ' <select class="ap-lang">' +
              Object.keys(I18N).map(function (lang) {
                return '<option value="' + esc(lang) + '"' + (lang === currentLang ? ' selected' : '') + '>' + esc(lang) + '</option>';
              }).join('') +
            '</select></label>' +
            '<a href="#" class="ap-close" title="' + esc(t('close')) + '" aria-label="' + esc(t('close')) + '">×</a>' +
          '</div>' +
        '</div>' +
        '<div class="ap-banner" role="alert" style="display:none"></div>' +
        '<div class="ap-message-slot" role="status"></div>' +
        '<div class="ap-next">' + App.nextHtml(null) + '</div>' +
        App.targetHtml() +
        App.villagesHtml() +
        '<div class="ap-actions">' +
          '<button type="button" class="btn ap-calc' + (s.calculating || s.loading ? ' btn-disabled' : '') + '"' +
            (s.calculating || s.loading ? ' disabled' : '') + '>' + esc(t(s.calculating ? 'calculating' : 'calculate')) + '</button>' +
          ' <button type="button" class="btn ap-reload' + (s.loading ? ' btn-disabled' : '') + '"' +
            (s.loading ? ' disabled' : '') + '>' + esc(t('reloadTroops')) + '</button>' +
          ' <span class="ap-progress">' + esc(s.progress) + '</span>' +
        '</div>' +
        '<h4>' + esc(t('planSection')) + '</h4>' +
        '<div class="ap-plan-body">' + App.planBodyHtml() + '</div>';
      App.renderMessage();
      App.bindPlanRows();
    },

    renderMessage: function () {
      const m = App.state.message;
      App.setHtml('.ap-message-slot', m ? '<div class="ap-message ap-message-' + esc(m.type) + '">' + esc(m.text) + '</div>' : '');
    },

    renderProgress: function () {
      const el = App.find('.ap-progress');
      if (el) el.textContent = App.state.progress;
    },

    showBanner: function (text) {
      const el = App.setHtml('.ap-banner', esc(text) + ' <button type="button" class="btn ap-dismiss">' + esc(t('dismiss')) + '</button>');
      setVisible(el, true);
    },

    targetHtml: function () {
      const s = App.state;
      return '<h4>' + esc(t('targetSection')) + '</h4>' +
        '<table class="vis ap-table"><tbody>' +
          '<tr><th>' + esc(t('target')) + '</th><td>' +
            '<input type="text" class="ap-target" size="9" placeholder="' + esc(t('targetPlaceholder')) + '" value="' + esc(s.target.text) + '">' +
            (s.target.fromPage ? ' <span class="ap-muted">' + esc(t('targetFromPage')) + '</span>' : '') +
          '</td></tr>' +
          '<tr><th>' + esc(t('arrival')) + '</th><td>' +
            '<input type="date" class="ap-date" value="' + esc(s.arrival.date) + '"> ' +
            '<input type="time" class="ap-time" step="1" value="' + esc(s.arrival.time) + '"> ' +
            '<input type="number" class="ap-ms" min="0" max="' + MAX_MILLISECONDS + '" placeholder="000" value="' + esc(s.arrival.ms) + '"> ' +
            esc(t('milliseconds')) +
            ' <span class="ap-muted">' + esc(t('arrivalHelp')) + '</span>' +
          '</td></tr>' +
        '</tbody></table>';
    },

    villagesHtml: function () {
      const s = App.state;
      const units = s.units;
      const shortcuts = SHORTCUT_KEYS.map(function (key) {
        return '<button type="button" class="btn ap-shortcut' + (s.settings.shortcut === key ? ' ap-active' : '') +
          '" data-key="' + esc(key) + '">' + esc(t('shortcut_' + key)) + '</button>';
      }).join(' ');

      const head = '<tr><th>' + esc(t('include')) + '</th><th>' + esc(t('village')) + '</th>' +
        units.map(function (u) { return '<th class="ap-center">' + unitIcon(u) + '</th>'; }).join('') + '</tr>';
      const useRow = '<tr><th colspan="2">' + esc(t('use')) + '</th>' +
        units.map(function (u) {
          return '<td class="ap-center"><input type="checkbox" class="ap-unit-enabled" data-unit="' + esc(u) + '"' +
            (s.settings.enabled[u] ? ' checked' : '') + ' aria-label="' + esc(t('use') + ' ' + unitName(u)) + '"></td>';
        }).join('') + '</tr>';
      const reserveRow = '<tr><th colspan="2" title="' + esc(t('reserveHelp')) + '">' + esc(t('reserve')) + '</th>' +
        units.map(function (u) {
          return '<td class="ap-center"><input type="number" min="0" class="ap-reserve" data-unit="' + esc(u) + '" value="' +
            esc(s.settings.reserve[u] || 0) + '" aria-label="' + esc(t('reserve') + ' ' + unitName(u)) + '"></td>';
        }).join('') + '</tr>';
      const rows = s.villages.map(function (v) {
        return '<tr class="' + (v.include ? '' : 'ap-excluded') + '">' +
          '<td class="ap-center"><input type="checkbox" class="ap-include" data-village="' + esc(v.id) + '"' + (v.include ? ' checked' : '') +
            ' aria-label="' + esc(t('include') + ' ' + v.name) + '"></td>' +
          '<td>' + villageLabel(v.name, v.coord) + '</td>' +
          units.map(function (u) {
            const on = s.settings.enabled[u];
            return '<td class="ap-center"><input type="number" min="0" class="ap-troop" data-village="' + esc(v.id) + '" data-unit="' + esc(u) + '"' +
              ' value="' + esc(v.values[u] || 0) + '"' + (on ? '' : ' disabled') +
              ' aria-label="' + esc(v.name + ' ' + unitName(u)) + '"></td>';
          }).join('') +
        '</tr>';
      }).join('');

      const choices = PLAYER_CHOICE_UNITS.filter(function (u) { return units.indexOf(u) !== -1; }).map(function (u) {
        return '<label class="ap-choice"><input type="checkbox" class="ap-unit-enabled" data-unit="' + esc(u) + '"' +
          (s.settings.enabled[u] ? ' checked' : '') + '> ' + unitIcon(u) + ' ' + esc(t(PLAYER_CHOICE_LABELS[u])) + '</label>';
      }).join(' ');

      return '<h4>' + esc(t('villagesSection')) + '</h4>' +
        (s.noPremium ? '<div class="ap-message ap-message-info">' + esc(t('noPremium')) + '</div>' : '') +
        '<div class="ap-shortcuts">' + esc(t('shortcuts')) + ': ' + shortcuts + ' <span class="ap-muted">' + esc(t('shortcutHelp')) + '</span></div>' +
        '<div class="ap-muted ap-slow-help">' + esc(t('slowUnitsHelp')) + '</div>' +
        (choices ? '<div class="ap-choices">' + choices + ' <span class="ap-muted">' + esc(t('playerChoiceHelp')) + '</span></div>' : '') +
        '<div class="ap-scroll" tabindex="0"><table class="vis ap-table ap-villages"><thead>' + head + '</thead><tbody>' +
          useRow + reserveRow + rows +
        '</tbody></table></div>';
    },

    nextHtml: function (row, now) {
      if (!row) return '<strong>' + esc(t('nextDeparture')) + ':</strong> <span class="ap-muted">' + esc(t('noNextDeparture')) + '</span>';
      return '<strong>' + esc(t('nextDeparture')) + ':</strong> ' + villageLabel(row.name, row.coord) +
        ' — ' + esc(Clock.format(row.departureMs)) +
        ' <span class="ap-countdown">' + esc(Core.formatDuration(Core.countdownSeconds(row.departureMs, now))) + '</span> ' +
        App.placeLinkHtml(row);
    },

    /**
     * The box (and its link) is rebuilt only when the next row changes, so a click
     * on "Open rally point" is never lost; each tick only updates the countdown text.
     */
    renderNext: function (row, now) {
      if (row !== App.nextShown) {
        App.nextShown = row;
        const box = App.setHtml('.ap-next', App.nextHtml(row, now));
        App.nextCountdown = box ? box.querySelector('.ap-countdown') : null;
        App.nextText = App.nextCountdown ? App.nextCountdown.textContent : null;
        return;
      }
      if (!row || !App.nextCountdown) return;
      const text = Core.formatDuration(Core.countdownSeconds(row.departureMs, now));
      if (text !== App.nextText) {
        App.nextText = text;
        App.nextCountdown.textContent = text;
      }
    },

    renderMissed: function (count) {
      const plan = App.state.plan;
      if (!plan || count === plan.missedShown) return;
      plan.missedShown = count;
      const el = App.find('.ap-missed-note');
      if (!el) return;
      el.textContent = count ? t('missedCount', { count: count }) : '';
      setVisible(el, count > 0);
    },

    /** After the plan table is (re)drawn: keep each row's elements, force a full refresh. */
    bindPlanRows: function () {
      App.nextShown = undefined;
      App.nextCountdown = null;
      App.nextText = null;
      const plan = App.state.plan;
      if (!plan) return;
      plan.missedShown = undefined;
      const trs = App.root ? App.root.querySelectorAll('.ap-row') : [];
      plan.rows.forEach(function (row, i) {
        row.tr = trs[i] || null;
        row.cell = row.tr ? row.tr.querySelector('.ap-row-countdown') : null;
        row.shownState = null;
        row.shownText = null;
      });
    },

    placeLinkHtml: function (row) {
      const plan = App.state.plan;
      const url = Core.rallyPointUrl(row.villageId, plan.target, row.troops, { t: urlParam('t') });
      // A plain link: it opens only when the player clicks it.
      return '<a class="btn ap-place" href="' + esc(url) + '" target="_blank" rel="noopener" title="' + esc(t('openPlaceTitle')) + '">' +
        esc(t('openPlace')) + '</a>';
    },

    planBodyHtml: function () {
      const s = App.state;
      const plan = s.plan;
      if (!plan) return '<p class="ap-muted">' + esc(t(s.planStale ? 'planStale' : 'planEmpty')) + '</p>';
      const notes = [];
      plan.closePairs.forEach(function (p) {
        notes.push(t('closePair', {
          a: p.a.name, b: p.b.name,
          seconds: (p.gapMs / MS_PER_SECOND).toFixed(1)
        }));
      });
      if (plan.skipped.length) {
        notes.push(t('skipped', {
          list: plan.skipped.map(function (sk) {
            return t('skip_' + sk.reason, { village: sk.village.name, unit: sk.unit ? unitName(sk.unit) : '' });
          }).join('; ')
        }));
      }
      const head = '<tr><th>' + esc(t('village')) + '</th><th>' + esc(t('troops')) + '</th><th>' + esc(t('slowest')) +
        '</th><th>' + esc(t('travel')) + '</th><th>' + esc(t('departure')) + '</th><th>' + esc(t('countdown')) + '</th><th></th></tr>';
      const rows = plan.rows.map(function (row, i) {
        return '<tr class="ap-row" data-row="' + i + '">' +
          '<td>' + villageLabel(row.name, row.coord) + '</td>' +
          '<td>' + troopsSummary(row.troops) + '</td>' +
          '<td>' + unitIcon(row.slowest) + '</td>' +
          '<td>' + esc(Core.formatDuration(row.travelSec)) + '</td>' +
          '<td>' + esc(Clock.format(row.departureMs)) + '</td>' +
          '<td class="ap-row-countdown"></td>' +
          '<td>' + App.placeLinkHtml(row) + '</td>' +
        '</tr>';
      }).join('');
      // The missed-departures note is filled in by the tick (renderMissed).
      return '<p class="ap-note ap-missed-note" style="display:none"></p>' +
        notes.map(function (n) { return '<p class="ap-note">' + esc(n) + '</p>'; }).join('') +
        (plan.rows.length
          ? '<div class="ap-scroll" tabindex="0"><table class="vis ap-table ap-plan"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>'
          : '');
    },

    /** Touches the DOM only when the row's state or shown second changes. */
    renderRowTick: function (row, state, now) {
      if (!row.tr) return;
      if (state !== row.shownState) {
        row.shownState = state;
        row.tr.className = 'ap-row ap-row-' + state;
      }
      if (!row.cell) return;
      const label = t('state_' + state);
      const text = state === ROW_MISSED || state === ROW_GO
        ? label
        : Core.formatDuration(Core.countdownSeconds(row.departureMs, now)) + (label ? ' — ' + label : '');
      if (text !== row.shownText) {
        row.shownText = text;
        row.cell.textContent = text;
      }
    },

    // ---- events ----------------------------------------------------------

    villageById: function (id) {
      const n = Number(id);
      return App.state.villages.find(function (v) { return v.id === n; });
    },

    bindEvents: function () {
      const root = App.root;
      const on = function (type, selector, handler) {
        root.addEventListener(type, function (ev) {
          const el = ev.target.closest(selector);
          if (el && root.contains(el)) handler.call(el, ev);
        });
      };

      // Clicking the panel restores the tab title.
      root.addEventListener('click', function () { Alerts.clearTitle(); });

      on('change', '.ap-lang', function () {
        if (I18N[this.value]) currentLang = this.value;
        App.persist();
        App.render();
        Alerts.tick();
      });
      on('click', '.ap-close', function (ev) {
        ev.preventDefault();
        destroy();
      });
      on('click', '.ap-dismiss', function () {
        setVisible(App.setHtml('.ap-banner', ''), false);
        Alerts.clearTitle();
      });

      on('input', '.ap-target', function () {
        App.state.target = { text: this.value, id: null, fromPage: false };
        App.invalidatePlan();
      });
      on('input', '.ap-date', function () { App.state.arrival.date = this.value; App.invalidatePlan(); });
      on('input', '.ap-time', function () { App.state.arrival.time = this.value; App.invalidatePlan(); });
      on('input', '.ap-ms', function () { App.state.arrival.ms = this.value; App.invalidatePlan(); });

      on('click', '.ap-shortcut', function () {
        if (SHORTCUT_KEYS.indexOf(this.dataset.key) !== -1) App.applyShortcut(this.dataset.key);
      });
      on('change', '.ap-unit-enabled', function () {
        if (App.state.units.indexOf(this.dataset.unit) !== -1) App.toggleUnit(this.dataset.unit, this.checked);
      });
      on('input', '.ap-reserve', function () {
        if (App.state.units.indexOf(this.dataset.unit) === -1) return;
        App.state.settings.reserve[this.dataset.unit] = Math.max(0, Math.floor(Number(this.value) || 0));
        App.persist();
        App.invalidatePlan();
      });
      on('change', '.ap-include', function () {
        const v = App.villageById(this.dataset.village);
        if (!v) return;
        v.include = this.checked;
        this.closest('tr').className = v.include ? '' : 'ap-excluded';
        App.invalidatePlan();
      });
      on('input', '.ap-troop', function () {
        const v = App.villageById(this.dataset.village);
        if (!v || App.state.units.indexOf(this.dataset.unit) === -1) return;
        v.values[this.dataset.unit] = Math.max(0, Math.floor(Number(this.value) || 0));
        App.invalidatePlan();
      });

      on('click', '.ap-calc', App.calculate);
      on('click', '.ap-reload', App.loadTroops);
    },

    injectStyle: function () {
      const p = '#' + PANEL_ID;
      const css = [
        p + ' { margin: 0 0 10px; padding: 8px; box-sizing: border-box; }',
        p + ' .ap-header { display: flex; justify-content: space-between; align-items: center; }',
        p + ' .ap-header h3 { margin: 0; }',
        p + ' .ap-header small { font-weight: normal; opacity: .7; }',
        p + ' .ap-close { font-size: 20px; font-weight: bold; text-decoration: none; margin-left: 8px; }',
        p + ' h4 { margin: 10px 0 4px; }',
        p + ' .ap-next { padding: 6px 8px; margin: 6px 0; background: #f4e4bc; color: #2b1d0e; border: 1px solid #c1a264; }',
        p + ' .ap-countdown { font-size: 22px; font-weight: bold; font-family: monospace; margin: 0 8px; }',
        p + ' .ap-banner { padding: 6px 8px; margin: 6px 0; background: #fff3a8; color: #3d2b00; border: 1px solid #b89800; font-weight: bold; }',
        p + ' .ap-message { padding: 4px 8px; margin: 6px 0; border: 1px solid transparent; }',
        p + ' .ap-message-error { background: #f8d7d0; color: #7a1100; border-color: #c0392b; font-weight: bold; }',
        p + ' .ap-message-success { background: #dcefd2; color: #1e4d0f; border-color: #5a9a3a; }',
        p + ' .ap-message-info { background: #e3e8f8; color: #1c2a5c; border-color: #7a88c0; }',
        p + ' .ap-table { width: 100%; }',
        p + ' .ap-table input[type=number] { width: 60px; }',
        p + ' .ap-table .ap-ms { width: 50px; }',
        p + ' .ap-table img { vertical-align: middle; }',
        p + ' .ap-center { text-align: center; }',
        p + ' .ap-muted { opacity: .75; font-size: 90%; }',
        p + ' .ap-note { margin: 4px 0; font-style: italic; }',
        p + ' .ap-shortcuts, ' + p + ' .ap-choices { margin: 4px 0; }',
        p + ' .ap-choice { margin-right: 12px; white-space: nowrap; }',
        p + ' .ap-active { box-shadow: inset 0 0 0 2px #603000; font-weight: bold; }',
        p + ' .ap-actions { margin: 8px 0; }',
        p + ' .ap-progress { margin-left: 8px; }',
        p + ' .ap-scroll { max-height: 400px; overflow: auto; }',
        p + ' .ap-scroll thead th { position: sticky; top: 0; z-index: 1; }',
        p + ' .ap-excluded td { opacity: .5; }',
        p + ' .ap-troop-cell { white-space: nowrap; margin-right: 6px; }',
        p + ' .ap-troop-cell img { width: 14px; height: 14px; }',
        p + ' .ap-row-countdown { font-family: monospace; white-space: nowrap; }',
        p + ' .ap-row-soon td { background: #fff3a8 !important; color: #3d2b00; }',
        p + ' .ap-row-go td { background: #dcefd2 !important; color: #1e4d0f; font-weight: bold; }',
        p + ' .ap-row-missed td { opacity: .55; text-decoration: line-through; }',
        p + ' .ap-row-missed .ap-row-countdown { text-decoration: none; color: #a00; font-weight: bold; }'
      ].join('\n');
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = css;
      (document.head || document.documentElement).appendChild(style);
    }
  };

  function destroy() {
    Alerts.destroy();
    // Removing the root also drops its delegated listeners.
    if (App.root) App.root.remove();
    App.root = null;
    removeById(PANEL_ID);
    removeById(STYLE_ID);
    if (window.AttackPlanner && window.AttackPlanner.destroy === destroy) delete window.AttackPlanner;
  }

  /** Console helper: counts and settings only, no account data. */
  function debugInfo() {
    const s = App.state;
    const cache = WorldData.cached();
    return {
      version: VERSION,
      screen: gameData.screen,
      units: s.units,
      villages: s.villages.length,
      noPremium: s.noPremium,
      worldDataCached: !!cache,
      worldSpeeds: cache ? cache.speeds : null,
      clockOffsetMs: Clock.offsetMs,
      planRows: s.plan ? s.plan.rows.length : null
    };
  }

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------

  window.AttackPlanner = { version: VERSION, destroy: destroy, debug: debugInfo, Core: Core, Parser: Parser };

  try {
    App.init();
  } catch (e) {
    console.error(LOG_PREFIX, e);
    if (window.UI && typeof window.UI.ErrorMessage === 'function') window.UI.ErrorMessage(t('errorGeneric'));
  }
})();
