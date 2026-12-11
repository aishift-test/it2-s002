/* ============================================================
   ReachPilot AI — the content calendar (Stage 5)
   ------------------------------------------------------------
   This file holds the rules for the calendar. It has no HTML and
   no buttons in it, so it can be tested on its own.

   The idea:
     - you pick three days of the week to post on;
     - each of those days gets one post from your packs;
     - you tick the post when it is really published;
     - the page reminds you when a post is due.

   Everything here works on plain dates, so it never has to worry
   about time zones: a date is only ever "YYYY-MM-DD", the local
   day that the person can see on their own clock.
   ============================================================ */

var Calendar = (function () {

  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday',
                   'Thursday', 'Friday', 'Saturday'];
  var DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
                     'July', 'August', 'September', 'October', 'November', 'December'];
  var MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                     'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* Three days a week. These are the three the person can pick
     with one tap. They can change the days by hand too. */
  var PRESETS = [
    { key: 'mwf', days: [1, 3, 5], title: 'Mon · Wed · Fri',
      blurb: 'The classic. A good gap between each post.' },
    { key: 'tts', days: [2, 4, 6], title: 'Tue · Thu · Sat',
      blurb: 'Midweek and the weekend.' },
    { key: 'mts', days: [1, 4, 6], title: 'Mon · Thu · Sat',
      blurb: 'A slow start, then two near the weekend.' }
  ];

  var WEEK_START = 1;   /* the week begins on Monday */

  /* ---------- dates ---------- */

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* A Date -> "2026-12-15" using the local day, not UTC. */
  function toKey(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  /* "2026-12-15" -> a Date at local midnight. Null when it is rubbish. */
  function fromKey(key) {
    var parts = String(key === undefined || key === null ? '' : key).split('-');
    if (parts.length !== 3) { return null; }
    var y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
    if (!y || !m || !d) { return null; }
    var date = new Date(y, m - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
      return null;
    }
    return date;
  }

  function todayKey() { return toKey(new Date()); }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function addDays(date, n) {
    var d = startOfDay(date);
    d.setDate(d.getDate() + n);
    return d;
  }

  function sameDay(a, b) { return toKey(a) === toKey(b); }

  function daysInMonth(year, month) { return new Date(year, month + 1, 0).getDate(); }

  /* ---------- names for people to read ---------- */

  function dayName(day) { return DAY_NAMES[day]; }
  function dayShort(day) { return DAY_SHORT[day]; }
  function monthName(month) { return MONTH_NAMES[month]; }

  /* "Mon 15 Dec" */
  function label(key) {
    var date = fromKey(key);
    if (!date) { return '—'; }
    return DAY_SHORT[date.getDay()] + ' ' + date.getDate() + ' ' + MONTH_SHORT[date.getMonth()];
  }

  /* "Monday 15 December 2026" */
  function longLabel(key) {
    var date = fromKey(key);
    if (!date) { return '—'; }
    return DAY_NAMES[date.getDay()] + ' ' + date.getDate() + ' ' +
      MONTH_NAMES[date.getMonth()] + ' ' + date.getFullYear();
  }

  /* "Today", "Tomorrow", "Yesterday", or "Mon 15 Dec" */
  function relativeLabel(key, today) {
    var a = fromKey(key), b = fromKey(today);
    if (!a || !b) { return label(key); }
    var diff = Math.round((a - b) / 86400000);
    if (diff === 0) { return 'Today'; }
    if (diff === 1) { return 'Tomorrow'; }
    if (diff === -1) { return 'Yesterday'; }
    if (diff > 1 && diff < 7) { return DAY_NAMES[a.getDay()]; }
    return label(key);
  }

  /* "in 3 days", "3 days ago" */
  function distanceLabel(key, today) {
    var a = fromKey(key), b = fromKey(today);
    if (!a || !b) { return ''; }
    var diff = Math.round((a - b) / 86400000);
    if (diff === 0) { return 'today'; }
    if (diff === 1) { return 'tomorrow'; }
    if (diff === -1) { return 'yesterday'; }
    if (diff > 0) { return 'in ' + diff + ' days'; }
    return Math.abs(diff) + ' days ago';
  }

  /* ---------- days of the week ---------- */

  function sortDays(days) {
    var seen = [];
    (days || []).forEach(function (d) {
      var n = Number(d);
      if (n >= 0 && n <= 6 && seen.indexOf(n) === -1) { seen.push(n); }
    });
    return seen.sort(function (a, b) { return a - b; });
  }

  function isPostingDay(key, days) {
    var date = fromKey(key);
    if (!date) { return false; }
    return sortDays(days).indexOf(date.getDay()) !== -1;
  }

  function daysLabel(days) {
    var list = sortDays(days);
    if (!list.length) { return 'no days picked yet'; }
    if (list.length === 7) { return 'every day'; }
    return list.map(function (d) { return DAY_SHORT[d]; }).join(' · ');
  }

  /* ---------- moving about the calendar ---------- */

  /* The seven days of the week that `key` falls in. */
  function weekOf(key) {
    var date = fromKey(key) || new Date();
    var offset = (date.getDay() - WEEK_START + 7) % 7;
    var first = addDays(date, -offset);
    var out = [];
    for (var i = 0; i < 7; i++) {
      var d = addDays(first, i);
      out.push({ key: toKey(d), date: d, day: d.getDate(),
        weekday: d.getDay(), isWeekend: d.getDay() === 0 || d.getDay() === 6 });
    }
    return out;
  }

  /* Six weeks of days so a month always fits on the grid. */
  function monthCells(year, month) {
    var first = new Date(year, month, 1);
    var offset = (first.getDay() - WEEK_START + 7) % 7;
    var start = addDays(first, -offset);
    var out = [];
    for (var i = 0; i < 42; i++) {
      var d = addDays(start, i);
      out.push({ key: toKey(d), date: d, day: d.getDate(),
        inMonth: d.getMonth() === month && d.getFullYear() === year,
        weekday: d.getDay(),
        isWeekend: d.getDay() === 0 || d.getDay() === 6 });
    }
    return out;
  }

  function addMonths(year, month, by) {
    var d = new Date(year, month + by, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  }

  /* The next `count` days that the person posts on, starting today
     (or later, when `after` is given). */
  function planDates(from, count, days) {
    var list = sortDays(days);
    var out = [];
    if (!list.length || count <= 0) { return out; }
    var d = startOfDay(from);
    var guard = 0;
    while (out.length < count && guard < 800) {
      if (list.indexOf(d.getDay()) !== -1) { out.push(new Date(d)); }
      d = addDays(d, 1);
      guard++;
    }
    return out;
  }

  /* The first day the person posts on, on or after `key`. */
  function nextPostingDay(key, days) {
    var list = sortDays(days);
    var date = fromKey(key);
    if (!list.length || !date) { return null; }
    for (var i = 0; i < 8; i++) {
      if (list.indexOf(date.getDay()) !== -1) { return toKey(date); }
      date = addDays(date, 1);
    }
    return null;
  }

  /* ---------- an empty calendar ---------- */

  function blank(workspaceId) {
    return {
      id: 'cal_' + Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-4),
      workspaceId: workspaceId,
      preset: 'mwf',
      days: [1, 3, 5],
      weekly: 3,
      entries: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  /* ---------- the entries ---------- */

  function entriesOn(calendar, key) {
    if (!calendar || !calendar.entries) { return []; }
    return calendar.entries.filter(function (e) { return e.date === key; });
  }

  function entryFor(calendar, packId, postId) {
    if (!calendar || !calendar.entries) { return null; }
    var found = calendar.entries.filter(function (e) {
      return e.packId === packId && e.postId === postId;
    });
    return found.length ? found[0] : null;
  }

  function postedBetween(calendar, fromKeyValue, toKeyValue) {
    if (!calendar || !calendar.entries) { return []; }
    return calendar.entries.filter(function (e) {
      return e.posted && e.date >= fromKeyValue && e.date <= toKeyValue;
    });
  }

  function counts(calendar, today) {
    var entries = (calendar && calendar.entries) || [];
    var planned = entries.length;
    var posted = entries.filter(function (e) { return e.posted; }).length;
    var late = entries.filter(function (e) { return !e.posted && e.date < today; }).length;
    var due = entries.filter(function (e) { return !e.posted && e.date === today; }).length;
    var ahead = entries.filter(function (e) { return !e.posted && e.date > today; }).length;
    return { planned: planned, posted: posted, due: due, late: late, ahead: ahead,
      left: due + late + ahead };
  }

  /* How many posting days in a row were finished on time. Today
     only counts once everything planned for today is ticked. */
  function streak(calendar, today) {
    if (!calendar || !calendar.entries) { return 0; }
    var days = sortDays(calendar.days);
    if (!days.length) { return 0; }

    var date = fromKey(today);
    if (!date) { return 0; }

    var run = 0;
    var guard = 0;

    while (guard < 400) {
      if (days.indexOf(date.getDay()) !== -1) {
        var onThatDay = entriesOn(calendar, toKey(date));
        if (onThatDay.length) {
          var allDone = onThatDay.every(function (e) { return e.posted; });
          if (!allDone) {
            /* Today is allowed to still be open. Any other day is not. */
            if (toKey(date) !== today) { break; }
          } else {
            run++;
          }
        } else if (toKey(date) !== today) {
          break;   /* a posting day went by with nothing planned */
        }
      }
      date = addDays(date, -1);
      guard++;
    }
    return run;
  }

  /* ---------- the reminder ---------- */

  /* Everything the page needs to nudge the person. */
  function reminder(calendar, today) {
    if (!calendar || !calendar.entries || !calendar.entries.length) {
      return { kind: 'empty', due: [], late: [], next: null };
    }

    var entries = calendar.entries.slice().sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    });

    var due = entries.filter(function (e) { return !e.posted && e.date === today; });
    var late = entries.filter(function (e) { return !e.posted && e.date < today; });
    var next = null;
    for (var i = 0; i < entries.length; i++) {
      if (!entries[i].posted && entries[i].date > today) { next = entries[i]; break; }
    }

    var kind = 'clear';
    if (due.length) { kind = 'today'; }
    else if (late.length) { kind = 'late'; }
    else if (next) { kind = 'next'; }

    return { kind: kind, due: due, late: late, next: next };
  }

  /* ---------- filling the calendar ---------- */

  /* Turn the posts of your packs into one post per posting day.
     A post that is already planned, or already used, is left out. */
  function autoPlan(posts, calendar, opts) {
    var options = opts || {};
    var days = sortDays(options.days || (calendar && calendar.days) || [1, 3, 5]);
    var fromKeyValue = options.from || todayKey();
    var weeks = Number(options.weeks || 4);
    var from = fromKey(fromKeyValue) || new Date();
    var entries = (calendar && calendar.entries) || [];
    var taken = {};
    entries.forEach(function (e) { taken[e.date] = true; });

    var fresh = (posts || []).filter(function (p) {
      if (!p || !p.postId) { return false; }
      if (p.used) { return false; }
      return !entryFor(calendar, p.packId, p.postId);
    });

    var wanted = Math.max(1, weeks) * Math.max(1, days.length);
    var dates = planDates(from, wanted, days).map(toKey);
    var added = [];
    var i = 0;

    while (i < fresh.length) {
      var free = null;
      for (var j = 0; j < dates.length; j++) {
        if (!taken[dates[j]]) { free = dates[j]; break; }
      }
      if (!free) { break; }
      taken[free] = true;

      var post = fresh[i];
      added.push({
        id: 'ce_' + Math.random().toString(16).slice(2, 8) + Date.now().toString(16).slice(-4),
        date: free,
        platform: post.platform,
        angle: post.angle || '',
        title: post.title || '',
        packId: post.packId,
        packName: post.packName || '',
        postId: post.postId,
        posted: false,
        postedAt: null,
        addedAt: new Date().toISOString()
      });
      i++;
    }

    return { added: added, left: fresh.length - added.length };
  }

  /* ---------- for copying and for reading out loud ---------- */

  function toText(calendar) {
    if (!calendar || !calendar.entries || !calendar.entries.length) {
      return 'Nothing is planned yet.';
    }
    var lines = ['Content calendar — 3 posts a week (' + daysLabel(calendar.days) + ')', ''];
    calendar.entries.slice().sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    }).forEach(function (e) {
      lines.push(label(e.date) + ' — ' + platformTitle(e.platform) + ' — ' +
        (e.posted ? '[posted] ' : '[to do] ') + (e.title || 'A post'));
    });
    return lines.join('\n');
  }

  function platformTitle(platform) {
    if (platform === 'facebook') { return 'Facebook'; }
    if (platform === 'linkedin') { return 'LinkedIn'; }
    return 'Post';
  }

  /* ---------- exporting the API ---------- */

  return {
    DAY_NAMES: DAY_NAMES,
    DAY_SHORT: DAY_SHORT,
    MONTH_NAMES: MONTH_NAMES,
    MONTH_SHORT: MONTH_SHORT,
    PRESETS: PRESETS,
    WEEK_START: WEEK_START,

    toKey: toKey,
    fromKey: fromKey,
    todayKey: todayKey,
    addDays: addDays,
    startOfDay: startOfDay,
    sameDay: sameDay,
    daysInMonth: daysInMonth,

    dayName: dayName,
    dayShort: dayShort,
    monthName: monthName,
    label: label,
    longLabel: longLabel,
    relativeLabel: relativeLabel,
    distanceLabel: distanceLabel,
    daysLabel: daysLabel,

    sortDays: sortDays,
    isPostingDay: isPostingDay,

    weekOf: weekOf,
    monthCells: monthCells,
    addMonths: addMonths,
    planDates: planDates,
    nextPostingDay: nextPostingDay,

    blank: blank,
    entriesOn: entriesOn,
    entryFor: entryFor,
    postedBetween: postedBetween,
    counts: counts,
    streak: streak,
    reminder: reminder,
    autoPlan: autoPlan,

    toText: toText,
    platformTitle: platformTitle
  };
})();
