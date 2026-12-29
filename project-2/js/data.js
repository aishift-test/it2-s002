/* ============================================================
   FollowUp Hub — the data
   ------------------------------------------------------------
   This file holds:
     1. small date helpers
     2. who a follow-up can be with (a team, the client, a person)
     3. the store (read / write / add / update / delete)
     4. the buckets and the statistics

   The list starts EMPTY. You add every follow-up yourself.

   Everything is saved in THIS browser only (localStorage).
   There is no server and no database.
   ============================================================ */

/* ---------- 1. dates ---------- */

function pad2(n) { return (n < 10 ? '0' : '') + n; }

function dateKey(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

function keyToDate(key) {
  var p = key.split('-');
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}

function todayDate() {
  var d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function todayKey() { return dateKey(todayDate()); }

/* a date key, N days from today (N may be negative) */
function offsetKey(days) {
  var d = todayDate();
  d.setDate(d.getDate() + days);
  return dateKey(d);
}

/* how many days from a to b (b - a) */
function daysBetween(aKey, bKey) {
  return Math.round((keyToDate(bKey) - keyToDate(aKey)) / 86400000);
}

var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

/* "Mon 12 Jan" */
function shortDate(key) {
  var d = keyToDate(key);
  return DAY_NAMES[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MONTH_NAMES[d.getMonth()].slice(0, 3);
}

/* "Monday 12 January" */
function longDate(key) {
  var d = keyToDate(key);
  return DAY_NAMES[d.getDay()] + ' ' + d.getDate() + ' ' + MONTH_NAMES[d.getMonth()];
}

/* "12 Jan 2026, 14:30" — for the history list */
function stamp(iso) {
  var d = new Date(iso);
  if (isNaN(d.getTime())) { return ''; }
  return d.getDate() + ' ' + MONTH_NAMES[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() +
    ', ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/* the friendly line shown on every card: "3 days late", "Due today", "In 5 days" */
function dueLine(item) {
  var gap = daysBetween(todayKey(), item.due);
  if (item.status === 'completed') {
    return { text: 'Finished ' + shortDate(item.completedAt ? item.completedAt.slice(0, 10) : item.due), tone: 'good' };
  }
  if (gap < 0) {
    var late = Math.abs(gap);
    return { text: late === 1 ? '1 day late' : late + ' days late', tone: 'bad' };
  }
  if (gap === 0) { return { text: 'Due today', tone: 'warn' }; }
  if (gap === 1) { return { text: 'Due tomorrow', tone: 'warn' }; }
  return { text: 'In ' + gap + ' days', tone: gap <= 7 ? 'soon' : 'later' };
}

/* ---------- 2. who a follow-up can be with ----------
   These are the choices in the "Who is this follow-up with?"
   box. Change the names here and they change everywhere. */

var TARGETS = [
  { id: 'tech', name: 'Tech team', role: 'Bugs, fixes and setup', initials: 'TT', tone: 'blue', icon: 'settings' },
  { id: 'product', name: 'Product dept team', role: 'New features and plans', initials: 'PD', tone: 'indigo', icon: 'briefcase' },
  { id: 'client', name: 'Client', role: 'The customer I work with', initials: 'CL', tone: 'teal', icon: 'building' },
  { id: 'personal', name: 'Personal', role: 'My own to-do list', initials: 'ME', tone: 'amber', icon: 'user' },
  { id: 'anupum', name: 'Anupum', role: 'My teammate', initials: 'AN', tone: 'rose', icon: 'user' }
];

/* the choice used when a follow-up has nobody on it yet */
var NOT_SET = { id: '', name: 'Not set', role: 'Choose a team or a person', initials: '—', tone: 'slate', icon: 'circle' };

function targetById(id) {
  for (var i = 0; i < TARGETS.length; i++) { if (TARGETS[i].id === id) { return TARGETS[i]; } }
  return NOT_SET;
}

var PRIORITIES = [
  { key: 'high', label: 'High', icon: 'arrow-up' },
  { key: 'medium', label: 'Medium', icon: 'minus' },
  { key: 'low', label: 'Low', icon: 'arrow-down' }
];

var STATUSES = [
  { key: 'pending', label: 'To do', icon: 'circle' },
  { key: 'in-progress', label: 'In progress', icon: 'loader' },
  { key: 'completed', label: 'Done', icon: 'check-circle' }
];

/* the kind of follow-up it is */
var TYPES = [
  { key: 'call', label: 'Call', icon: 'phone' },
  { key: 'email', label: 'Email', icon: 'mail' },
  { key: 'meeting', label: 'Meeting', icon: 'video' },
  { key: 'message', label: 'Message', icon: 'message' },
  { key: 'demo', label: 'Demo', icon: 'target' },
  { key: 'support', label: 'Support', icon: 'life-buoy' },
  { key: 'renewal', label: 'Renewal', icon: 'refresh' },
  { key: 'payment', label: 'Payment', icon: 'credit-card' }
];

function priorityInfo(key) {
  for (var i = 0; i < PRIORITIES.length; i++) { if (PRIORITIES[i].key === key) { return PRIORITIES[i]; } }
  return PRIORITIES[1];
}
function statusInfo(key) {
  for (var i = 0; i < STATUSES.length; i++) { if (STATUSES[i].key === key) { return STATUSES[i]; } }
  return STATUSES[0];
}
function typeInfo(key) {
  for (var i = 0; i < TYPES.length; i++) { if (TYPES[i].key === key) { return TYPES[i]; } }
  return TYPES[0];
}

/* only http and https links are ever opened, so a link can never do anything else */
function safeUrl(value) {
  var text = String(value || '').trim();
  if (!text) { return ''; }
  if (/^https?:\/\//i.test(text)) { return text; }
  return 'https://' + text.replace(/^\/+/, '');
}

/* a short version of a link, for showing on the page */
function shortLink(url) {
  return String(url || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

/* ---------- 3. the store ----------
   The list starts empty. There is no sample data.          */

var STORE_KEY = 'followuphub.items.v2';
var OLD_STORE_KEY = 'followuphub.items.v1';
var NEXT_REF = 1000;

/* a follow-up saved by an older version of the app may miss a
   field. Fill it in, so nothing is ever lost. */
function upgrade(item) {
  if (!item.type) { item.type = item.channel || 'call'; }
  delete item.channel;
  if (!item.targetId) { item.targetId = item.employeeId || ''; }
  delete item.employeeId;
  if (typeof item.ticketId !== 'string') { item.ticketId = ''; }
  if (typeof item.asanaId !== 'string') { item.asanaId = ''; }
  if (typeof item.link !== 'string') { item.link = ''; }
  if (typeof item.notes !== 'string') { item.notes = ''; }
  if (!item.client) { item.client = { name: '', company: '', email: '', phone: '' }; }
  if (!item.activity) { item.activity = []; }
  return item;
}

var Store = {
  all: function () {
    /* the old sample data is not used any more */
    try { window.localStorage.removeItem(OLD_STORE_KEY); } catch (e) { /* nothing to do */ }
    var raw = null;
    try { raw = window.localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.length) {
          for (var i = 0; i < parsed.length; i++) { upgrade(parsed[i]); }
          return parsed;
        }
      } catch (e) { /* start again below */ }
    }
    return [];
  },

  save: function (items) {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(items)); } catch (e) { /* full or blocked */ }
  },

  /* throw everything away and start with an empty list */
  reset: function () {
    Store.save([]);
    return [];
  },

  nextRef: function (items) {
    var most = NEXT_REF;
    for (var i = 0; i < items.length; i++) {
      var n = Number(String(items[i].ref).replace('FU-', ''));
      if (n >= most) { most = n + 1; }
    }
    return 'FU-' + most;
  }
};

/* ---------- 4. buckets and statistics ---------- */

function isOpen(item) { return item.status !== 'completed'; }

var Buckets = {
  overdue: function (items) {
    var t = todayKey();
    return items.filter(function (i) { return isOpen(i) && i.due < t; });
  },
  today: function (items) {
    var t = todayKey();
    return items.filter(function (i) { return isOpen(i) && i.due === t; });
  },
  upcoming: function (items) {
    var t = todayKey();
    return items.filter(function (i) { return isOpen(i) && i.due > t; });
  },
  completed: function (items) {
    return items.filter(function (i) { return i.status === 'completed'; });
  },
  open: function (items) {
    return items.filter(isOpen);
  }
};

/* sort by due date, then by time */
function byDue(a, b) {
  if (a.due !== b.due) { return a.due < b.due ? -1 : 1; }
  return (a.time || '') < (b.time || '') ? -1 : 1;
}

/* most urgent first: high, then medium, then low */
function priorityRank(key) {
  return key === 'high' ? 0 : (key === 'medium' ? 1 : 2);
}

/* one row of the "who it is with" list */
function targetRow(person, items) {
  var mine = items.filter(function (i) { return (i.targetId || '') === person.id; });
  var open = mine.filter(isOpen);
  return {
    target: person,
    open: open.length,
    overdue: Buckets.overdue(mine).length,
    today: Buckets.today(mine).length,
    done: mine.length - open.length,
    total: mine.length
  };
}

var Stats = {
  counts: function (items) {
    return {
      all: items.length,
      open: Buckets.open(items).length,
      overdue: Buckets.overdue(items).length,
      today: Buckets.today(items).length,
      upcoming: Buckets.upcoming(items).length,
      completed: Buckets.completed(items).length
    };
  },

  /* how many were finished on each of the last 7 days */
  completedLastWeek: function (items) {
    var done = Buckets.completed(items);
    var days = [];
    for (var back = 6; back >= 0; back--) {
      var key = offsetKey(-back);
      var count = done.filter(function (i) {
        return i.completedAt && i.completedAt.slice(0, 10) === key;
      }).length;
      days.push({ key: key, count: count });
    }
    return days;
  },

  /* open work for each team and person, busiest first */
  byTarget: function (items) {
    var rows = TARGETS.map(function (t) { return targetRow(t, items); });
    var loose = items.filter(function (i) { return !i.targetId; });
    if (loose.length) { rows.push(targetRow(NOT_SET, items)); }
    rows.sort(function (a, b) { return b.open - a.open || b.overdue - a.overdue; });
    return rows;
  },

  /* the work that needs attention first: late, then due today, worst first */
  attention: function (items) {
    var late = Buckets.overdue(items).slice().sort(function (a, b) {
      return byDue(a, b) || priorityRank(a.priority) - priorityRank(b.priority);
    });
    var now = Buckets.today(items).slice().sort(function (a, b) {
      return priorityRank(a.priority) - priorityRank(b.priority) || byDue(a, b);
    });
    return late.concat(now);
  },

  completionRate: function (items) {
    if (!items.length) { return 0; }
    return Math.round((Buckets.completed(items).length / items.length) * 100);
  }
};
