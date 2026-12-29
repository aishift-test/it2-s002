/* ============================================================
   FollowUp Hub — the data
   ------------------------------------------------------------
   This file holds:
     1. small date helpers
     2. the team (sample employees)
     3. the sample follow-ups
     4. the store (read / write / add / update / delete)
     5. the buckets and the statistics

   Everything is saved in THIS browser only (localStorage).
   There is no server and no database. The names, companies,
   emails and phone numbers below are all made up for the demo.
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

/* "12 Jan 2026, 14:30" — for the activity list */
function stamp(iso) {
  var d = new Date(iso);
  if (isNaN(d.getTime())) { return ''; }
  return d.getDate() + ' ' + MONTH_NAMES[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() +
    ', ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

/* the friendly line shown on every card: "3 days late", "Today", "in 5 days" */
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
  if (gap <= 7) { return { text: 'In ' + gap + ' days', tone: 'soon' }; }
  return { text: 'In ' + gap + ' days', tone: 'later' };
}

/* ---------- 2. the team ---------- */

var EMPLOYEES = [
  { id: 'emp_1', name: 'Amara Okafor', role: 'Account Manager', initials: 'AO', tone: 'blue' },
  { id: 'emp_2', name: 'Daniel Reyes', role: 'Sales Lead', initials: 'DR', tone: 'teal' },
  { id: 'emp_3', name: 'Priya Sharma', role: 'Support Specialist', initials: 'PS', tone: 'amber' },
  { id: 'emp_4', name: 'Tom Becker', role: 'Onboarding Coach', initials: 'TB', tone: 'rose' },
  { id: 'emp_5', name: 'Lena Fischer', role: 'Account Manager', initials: 'LF', tone: 'indigo' },
  { id: 'emp_6', name: 'Marco Silva', role: 'Sales Lead', initials: 'MS', tone: 'slate' }
];

function employeeById(id) {
  for (var i = 0; i < EMPLOYEES.length; i++) {
    if (EMPLOYEES[i].id === id) { return EMPLOYEES[i]; }
  }
  return { id: '', name: 'Nobody yet', role: 'Unassigned', initials: '—', tone: 'slate' };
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

/* the person who is not chosen yet */
var NOBODY = { id: '', name: 'Unassigned', role: 'Anyone can pick it up', initials: '—', tone: 'slate' };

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

/* ---------- 3. the sample follow-ups ----------
   "dueIn" is a number of days from today, so the demo always
   shows real overdue, today and upcoming work.            */

var SEED = [
  /* --- overdue --- */
  { dueIn: -6, time: '09:30', employeeId: 'emp_1', priority: 'high', status: 'pending', type: 'call',
    client: { name: 'Hannah Wells', company: 'Northwind Traders', email: 'hannah@example.com', phone: '+1 555 0142' },
    title: 'Send the updated proposal',
    description: 'Hannah asked for the new prices with the two extra seats. Send the PDF and ask if the start date still works.',
    notes: 'She is away until Wednesday, so call after 11:00.' },
  { dueIn: -4, time: '14:00', employeeId: 'emp_3', priority: 'high', status: 'in-progress', type: 'email',
    client: { name: 'Omar Haddad', company: 'Harborline Logistics', email: 'omar@example.com', phone: '+1 555 0118' },
    title: 'Chase the missing documents',
    description: 'Two delivery notes are still missing from last month. Without them the invoice cannot go out.' },
  { dueIn: -2, time: '11:15', employeeId: 'emp_2', priority: 'medium', status: 'pending', type: 'call',
    client: { name: 'Grace Lin', company: 'Bluepeak Studios', email: 'grace@example.com', phone: '+1 555 0173' },
    title: 'Follow up on the trial',
    description: 'The two week trial ended on Friday. Ask what they liked and what stopped them.' },
  { dueIn: -1, time: '16:45', employeeId: 'emp_5', priority: 'low', status: 'pending', type: 'message',
    client: { name: 'Peter Novak', company: 'Verdant Foods', email: 'peter@example.com', phone: '+1 555 0166' },
    title: 'Thank them for the referral',
    description: 'Peter sent two new leads our way. A short thank you keeps the relationship warm.' },

  /* --- today --- */
  { dueIn: 0, time: '09:00', employeeId: 'emp_2', priority: 'high', status: 'pending', type: 'meeting',
    client: { name: 'Sofia Marino', company: 'Kite & Co.', email: 'sofia@example.com', phone: '+1 555 0121' },
    title: 'Confirm the demo time',
    description: 'Sofia wants the demo before her team meeting. Lock the time and send the invite.',
    notes: 'Use the new demo workspace, not the old one.' },
  { dueIn: 0, time: '10:30', employeeId: 'emp_1', priority: 'medium', status: 'in-progress', type: 'call',
    client: { name: 'Jonas Weber', company: 'Lumen Dental', email: 'jonas@example.com', phone: '+1 555 0190' },
    title: 'Plan the quarterly review',
    description: 'Agree a date for the review and ask which numbers matter most to the practice.' },
  { dueIn: 0, time: '13:00', employeeId: 'emp_4', priority: 'medium', status: 'pending', type: 'email',
    client: { name: 'Aisha Bello', company: 'Ardent Fitness', email: 'aisha@example.com', phone: '+1 555 0134' },
    title: 'Send the onboarding checklist',
    description: 'New team of five starts next week. They need the checklist and the login details.' },
  { dueIn: 0, time: '15:15', employeeId: 'emp_6', priority: 'high', status: 'pending', type: 'call',
    client: { name: 'Ravi Menon', company: 'Solstice Travel', email: 'ravi@example.com', phone: '+1 555 0157' },
    title: 'Send the contract for signature',
    description: 'The contract is ready. Walk Ravi through the two changed clauses before he signs.' },
  { dueIn: 0, time: '17:00', employeeId: 'emp_3', priority: 'low', status: 'pending', type: 'message',
    client: { name: 'Clara Dubois', company: 'Brightfield School', email: 'clara@example.com', phone: '+1 555 0108' },
    title: 'Follow up on the support ticket',
    description: 'The login problem should be fixed. Check that it works for the whole office.' },

  /* --- upcoming --- */
  { dueIn: 1, time: '10:00', employeeId: 'emp_1', priority: 'high', status: 'pending', type: 'meeting',
    client: { name: 'Nate Brooks', company: 'Copperfield Legal', email: 'nate@example.com', phone: '+1 555 0112' },
    title: 'Introduce the new account manager',
    description: 'Nate will work with Lena from next month. A short call makes the handover easy.',
    notes: 'Send the intro email first, then book the call.' },
  { dueIn: 2, time: '09:45', employeeId: 'emp_5', priority: 'medium', status: 'pending', type: 'email',
    client: { name: 'Hannah Wells', company: 'Northwind Traders', email: 'hannah@example.com', phone: '+1 555 0142' },
    title: 'Share the case study',
    description: 'Send the story of a shop like theirs and point out the three numbers that improved.' },
  { dueIn: 3, time: '14:30', employeeId: 'emp_2', priority: 'high', status: 'pending', type: 'call',
    client: { name: 'Grace Lin', company: 'Bluepeak Studios', email: 'grace@example.com', phone: '+1 555 0173' },
    title: 'Offer the upgrade',
    description: 'Their team grew to twelve. The larger plan costs less per person — show them the maths.' },
  { dueIn: 4, time: '11:00', employeeId: 'emp_4', priority: 'low', status: 'pending', type: 'meeting',
    client: { name: 'Aisha Bello', company: 'Ardent Fitness', email: 'aisha@example.com', phone: '+1 555 0134' },
    title: 'Book the training session',
    description: 'Two hours for the new team. Ask which weekday suits the gym best.' },
  { dueIn: 5, time: '16:00', employeeId: 'emp_3', priority: 'medium', status: 'pending', type: 'email',
    client: { name: 'Omar Haddad', company: 'Harborline Logistics', email: 'omar@example.com', phone: '+1 555 0118' },
    title: 'Send the monthly report',
    description: 'Add the late delivery figures and a short note about what we changed.' },
  { dueIn: 6, time: '09:15', employeeId: 'emp_6', priority: 'low', status: 'pending', type: 'message',
    client: { name: 'Sofia Marino', company: 'Kite & Co.', email: 'sofia@example.com', phone: '+1 555 0121' },
    title: 'Ask for feedback on the demo',
    description: 'A short message with two questions. Keep it easy to answer from a phone.' },
  { dueIn: 8, time: '13:30', employeeId: 'emp_1', priority: 'medium', status: 'pending', type: 'call',
    client: { name: 'Peter Novak', company: 'Verdant Foods', email: 'peter@example.com', phone: '+1 555 0166' },
    title: 'Ask about the second location',
    description: 'The new shop opens in spring. Find out if they want the same setup there.' },
  { dueIn: 10, time: '10:45', employeeId: 'emp_5', priority: 'low', status: 'pending', type: 'email',
    client: { name: 'Jonas Weber', company: 'Lumen Dental', email: 'jonas@example.com', phone: '+1 555 0190' },
    title: 'Share the pricing sheet',
    description: 'Send the current sheet before their budget meeting next month.' },
  { dueIn: 12, time: '15:00', employeeId: 'emp_2', priority: 'medium', status: 'pending', type: 'meeting',
    client: { name: 'Ravi Menon', company: 'Solstice Travel', email: 'ravi@example.com', phone: '+1 555 0157' },
    title: 'Schedule the kickoff call',
    description: 'Bring the whole team in and agree who does what in the first month.' },

  /* --- done --- */
  { dueIn: -9, time: '10:00', employeeId: 'emp_4', priority: 'high', status: 'completed', type: 'call',
    client: { name: 'Clara Dubois', company: 'Brightfield School', email: 'clara@example.com', phone: '+1 555 0108' },
    title: 'Check in after onboarding',
    description: 'First week done. Ask what felt easy and what felt hard.',
    completedDaysAgo: -9 },
  { dueIn: -7, time: '11:30', employeeId: 'emp_3', priority: 'medium', status: 'completed', type: 'email',
    client: { name: 'Nate Brooks', company: 'Copperfield Legal', email: 'nate@example.com', phone: '+1 555 0112' },
    title: 'Follow up on the invoice',
    description: 'The invoice was paid. Say thank you and confirm the next one.',
    completedDaysAgo: -6 },
  { dueIn: -5, time: '14:15', employeeId: 'emp_2', priority: 'low', status: 'completed', type: 'message',
    client: { name: 'Grace Lin', company: 'Bluepeak Studios', email: 'grace@example.com', phone: '+1 555 0173' },
    title: 'Send the case study',
    description: 'Sent the studio story with the before and after numbers.',
    completedDaysAgo: -5 },
  { dueIn: -3, time: '09:00', employeeId: 'emp_1', priority: 'high', status: 'completed', type: 'meeting',
    client: { name: 'Sofia Marino', company: 'Kite & Co.', email: 'sofia@example.com', phone: '+1 555 0121' },
    title: 'Confirm the demo time',
    description: 'Time agreed for Thursday at ten. Invite sent to her whole team.',
    completedDaysAgo: -3 },
  { dueIn: -2, time: '16:30', employeeId: 'emp_5', priority: 'medium', status: 'completed', type: 'call',
    client: { name: 'Hannah Wells', company: 'Northwind Traders', email: 'hannah@example.com', phone: '+1 555 0142' },
    title: 'Call about the renewal',
    description: 'She wants to renew for another year. Paperwork starts next week.',
    completedDaysAgo: -2 },
  { dueIn: -1, time: '12:00', employeeId: 'emp_6', priority: 'low', status: 'completed', type: 'email',
    client: { name: 'Peter Novak', company: 'Verdant Foods', email: 'peter@example.com', phone: '+1 555 0166' },
    title: 'Send the onboarding checklist',
    description: 'Checklist sent. Peter replied to say it was clear.',
    completedDaysAgo: -1 }
];

/* ---------- 4. the store ---------- */

var STORE_KEY = 'followuphub.items.v1';
var NEXT_REF = 2100;

function seedItems() {
  var items = [];
  for (var i = 0; i < SEED.length; i++) {
    var s = SEED[i];
    var due = offsetKey(s.dueIn);
    /* the follow-up was written down a few days before it was due,
       but never later than yesterday, so nothing is "added" in the future */
    var created = offsetKey(Math.min(s.dueIn - 4, -1) - (i % 5));
    var createdAt = created + 'T' + pad2(9 + (i % 7)) + ':' + pad2((i * 13) % 60) + ':00.000Z';
    var item = {
      id: 'fu_' + (i + 1),
      ref: 'FU-' + (2000 + i + 1),
      client: s.client,
      title: s.title,
      description: s.description,
      /* the extra details. Not every follow-up has them, on purpose. */
      ticketId: (i % 3 !== 2) ? 'TCK-' + (4820 + (i * 7)) : '',
      asanaId: (i % 4 !== 3) ? 'ASN-' + (1200 + (i * 13)) : '',
      link: (i % 3 !== 1) ? 'https://portal.example.com/thread/' + (1040 + i) : '',
      notes: s.notes || '',
      employeeId: s.employeeId,
      due: due,
      time: s.time,
      priority: s.priority,
      status: s.status,
      type: s.type,
      createdAt: createdAt,
      completedAt: s.status === 'completed' ? offsetKey(s.completedDaysAgo) + 'T' + s.time + ':00.000Z' : '',
      activity: [{ at: createdAt, text: 'Follow-up created and given to ' + employeeById(s.employeeId).name }]
    };
    if (s.status === 'completed') {
      item.activity.push({ at: item.completedAt, text: 'Marked as done' });
    }
    items.push(item);
  }
  return items;
}

/* a follow-up saved by an older version of the app may miss the new
   details. Fill them in, so nothing is ever lost. */
function upgrade(item) {
  if (!item.type) { item.type = item.channel || 'call'; }
  delete item.channel;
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
    var fresh = seedItems();
    Store.save(fresh);
    return fresh;
  },

  save: function (items) {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(items)); } catch (e) { /* full or blocked */ }
  },

  reset: function () {
    var fresh = seedItems();
    Store.save(fresh);
    return fresh;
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

/* ---------- 5. buckets and statistics ---------- */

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

/* one row of the "who is carrying what" list */
function workloadRow(person, items) {
  var mine = items.filter(function (i) { return (i.employeeId || '') === person.id; });
  var open = mine.filter(isOpen);
  return {
    employee: person,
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

  /* open work per person, busiest first */
  workload: function (items) {
    var rows = EMPLOYEES.map(function (emp) {
      return workloadRow(emp, items);
    });
    var loose = items.filter(function (i) { return !i.employeeId; });
    if (loose.length) { rows.push(workloadRow(NOBODY, items)); }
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
