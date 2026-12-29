/* ============================================================
   FollowUp Hub — the page
   ------------------------------------------------------------
   One file does the work:
     1. the state (what the page is showing right now)
     2. small helpers
     3. the sidebar, the top bar and the views
     4. the drawer, the form and the toasts
     5. the events

   The data comes from js/data.js. Nothing is sent anywhere.
   ============================================================ */

(function () {
  'use strict';

  /* ---------- 1. the state ---------- */

  var state = {
    items: [],
    view: 'dashboard',
    search: '',
    targetId: 'all',
    priority: 'all',
    status: 'all',
    sort: 'due',
    openId: '',
    editingId: '',
    user: ''
  };

  var VIEWS = [
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { key: 'today', label: 'Today', icon: 'calendar-check', bucket: 'today' },
    { key: 'upcoming', label: 'Upcoming', icon: 'calendar-clock', bucket: 'upcoming' },
    { key: 'overdue', label: 'Overdue', icon: 'alert-triangle', bucket: 'overdue' },
    { key: 'completed', label: 'Completed', icon: 'check-circle', bucket: 'completed' },
    { key: 'all', label: 'All follow-ups', icon: 'list' },
    { key: 'who', label: 'Who it is with', icon: 'users' }
  ];

  var TITLES = {
    dashboard: ['Dashboard', 'Everything that needs a follow-up today.'],
    today: ['Due today', 'These are promised for today.'],
    upcoming: ['Upcoming', 'Planned for the next days and weeks.'],
    overdue: ['Overdue', 'These went past their date. Do these first.'],
    completed: ['Completed', 'Everything you have finished.'],
    all: ['All follow-ups', 'Every follow-up in your list.'],
    who: ['Who it is with', 'Every team, client and person you follow up with.']
  };

  /* ---------- 2. small helpers ---------- */

  function $(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text === undefined || text === null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function initialsOf(name) {
    var parts = String(name || '').trim().split(/\s+/);
    if (!parts[0]) { return '—'; }
    if (parts.length === 1) { return parts[0].slice(0, 2).toUpperCase(); }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function viewInfo(key) {
    for (var i = 0; i < VIEWS.length; i++) { if (VIEWS[i].key === key) { return VIEWS[i]; } }
    return VIEWS[0];
  }

  function priorityPill(key) {
    var p = priorityInfo(key);
    return '<span class="pill prio-' + p.key + '">' + Icons.svg(p.icon, 13) + p.label + '</span>';
  }

  function statusPill(key) {
    var s = statusInfo(key);
    return '<span class="pill state-' + s.key + '">' + Icons.svg(s.icon, 13) + s.label + '</span>';
  }

  function dueChip(item) {
    var line = dueLine(item);
    var icon = item.status === 'completed' ? 'check' : (line.tone === 'bad' ? 'alert-triangle' : 'clock');
    return '<span class="chip due-' + line.tone + '">' + Icons.svg(icon, 14) + line.text + '</span>';
  }

  function toast(message) {
    var box = $('toasts');
    var node = document.createElement('div');
    node.className = 'toast';
    node.innerHTML = Icons.svg('check', 16) + '<span>' + esc(message) + '</span>';
    box.appendChild(node);
    window.setTimeout(function () {
      node.classList.add('is-going');
      window.setTimeout(function () { if (node.parentNode) { node.parentNode.removeChild(node); } }, 300);
    }, 2600);
  }

  /* ---------- 3a. the sidebar ---------- */

  function renderNav() {
    var counts = Stats.counts(state.items);
    var html = '';
    for (var i = 0; i < VIEWS.length; i++) {
      var v = VIEWS[i];
      var n = v.bucket ? counts[v.bucket] : 0;
      var isOn = state.view === v.key;
      html += '<button type="button" class="nav-item' + (isOn ? ' is-on' : '') + '" data-view="' + v.key + '">' +
        Icons.svg(v.icon, 18) +
        '<span class="nav-label">' + esc(v.label) + '</span>' +
        (v.bucket ? '<span class="nav-count' + (v.bucket === 'overdue' && n ? ' is-bad' : '') + '">' + n + '</span>' : '') +
        '</button>';
    }
    $('navList').innerHTML = html;
  }

  /* ---------- 3b. the top bar ---------- */

  function renderTopbar() {
    var t = TITLES[state.view] || TITLES.dashboard;
    $('pageTitle').textContent = t[0];
    $('pageSub').textContent = t[1];
    $('searchInput').value = state.search;
    $('searchClear').hidden = !state.search;
  }

  /* ---------- 3c. the views ---------- */

  function baseList() {
    switch (state.view) {
      case 'today': return Buckets.today(state.items);
      case 'upcoming': return Buckets.upcoming(state.items);
      case 'overdue': return Buckets.overdue(state.items);
      case 'completed': return Buckets.completed(state.items);
      case 'all': return state.items.slice();
      default: return [];
    }
  }

  function matches(item, q) {
    var hay = [item.title, item.description, item.ref, item.client.name, item.client.company,
      item.client.email, item.ticketId, item.asanaId, item.notes,
      targetById(item.targetId).name].join(' ').toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function sortList(list) {
    var copy = list.slice();
    if (state.sort === 'priority') {
      copy.sort(function (a, b) { return priorityRank(a.priority) - priorityRank(b.priority) || byDue(a, b); });
    } else if (state.sort === 'client') {
      copy.sort(function (a, b) { return a.client.company.localeCompare(b.client.company); });
    } else if (state.sort === 'newest') {
      copy.sort(function (a, b) { return (b.createdAt || '') < (a.createdAt || '') ? -1 : 1; });
    } else {
      copy.sort(byDue);
    }
    return copy;
  }

  function visible() {
    var list = baseList();
    var q = state.search.trim().toLowerCase();
    if (q) { list = list.filter(function (i) { return matches(i, q); }); }
    if (state.targetId === 'none') {
      list = list.filter(function (i) { return !i.targetId; });
    } else if (state.targetId !== 'all') {
      list = list.filter(function (i) { return i.targetId === state.targetId; });
    }
    if (state.priority !== 'all') {
      list = list.filter(function (i) { return i.priority === state.priority; });
    }
    if (state.status !== 'all') {
      list = list.filter(function (i) { return i.status === state.status; });
    }
    return sortList(list);
  }

  /* one follow-up, as a card */
  function cardHtml(item) {
    var who = targetById(item.targetId);
    var kind = typeInfo(item.type);
    var isDone = item.status === 'completed';
    return '' +
      '<article class="fu prio-bar-' + item.priority + (isDone ? ' is-done' : '') + '" data-open="' + item.id + '" tabindex="0">' +
        '<div class="fu-head">' +
          '<span class="fu-company">' + Icons.svg('building', 14) + esc(item.client.company) + '</span>' +
          '<span class="fu-ref">' + esc(item.ref) + '</span>' +
          '<span class="fu-state">' + statusPill(item.status) + '</span>' +
        '</div>' +
        '<h3 class="fu-title">' + esc(item.title) + '</h3>' +
        '<p class="fu-desc">' + esc(item.description) + '</p>' +
        '<div class="fu-meta">' +
          '<span class="chip">' + Icons.avatar(who, 20) + esc(who.name) + '</span>' +
          '<span class="chip">' + Icons.svg(kind.icon, 14) + esc(kind.label) + '</span>' +
          dueChip(item) +
          priorityPill(item.priority) +
        '</div>' +
        '<div class="fu-foot">' +
          '<span class="fu-client">' + esc(item.client.name) + '</span>' +
          '<span class="fu-actions">' +
            (item.link
              ? '<button type="button" class="icon-btn" data-do="open-link" data-id="' + item.id + '" title="Open the related link">' + Icons.svg('external-link', 16) + '</button>'
              : '') +
            (isDone
              ? '<button type="button" class="icon-btn" data-do="reopen" data-id="' + item.id + '" title="Move back to today">' + Icons.svg('rotate-ccw', 16) + '</button>'
              : '<button type="button" class="icon-btn is-good" data-do="done" data-id="' + item.id + '" title="Mark as done">' + Icons.svg('check', 16) + '</button>') +
            '<button type="button" class="icon-btn" data-do="edit" data-id="' + item.id + '" title="Edit">' + Icons.svg('pencil', 16) + '</button>' +
            '<button type="button" class="icon-btn is-danger" data-do="delete" data-id="' + item.id + '" title="Delete">' + Icons.svg('trash-2', 16) + '</button>' +
          '</span>' +
        '</div>' +
      '</article>';
  }

  function emptyHtml(icon, title, text) {
    return '<div class="empty">' + Icons.svg(icon, 30) +
      '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></div>';
  }

  /* the toolbar above a list */
  function toolbarHtml(count) {
    var whoOptions = '<option value="all">Anyone</option>' +
      '<option value="none"' + (state.targetId === 'none' ? ' selected' : '') + '>' + esc(NOT_SET.name) + '</option>';
    for (var i = 0; i < TARGETS.length; i++) {
      whoOptions += '<option value="' + TARGETS[i].id + '"' +
        (state.targetId === TARGETS[i].id ? ' selected' : '') + '>' + esc(TARGETS[i].name) + '</option>';
    }
    var prioOptions = '<option value="all">Any priority</option>';
    for (var j = 0; j < PRIORITIES.length; j++) {
      prioOptions += '<option value="' + PRIORITIES[j].key + '"' +
        (state.priority === PRIORITIES[j].key ? ' selected' : '') + '>' + esc(PRIORITIES[j].label) + '</option>';
    }
    var statusOptions = '<option value="all">Any status</option>';
    for (var s = 0; s < STATUSES.length; s++) {
      statusOptions += '<option value="' + STATUSES[s].key + '"' +
        (state.status === STATUSES[s].key ? ' selected' : '') + '>' + esc(STATUSES[s].label) + '</option>';
    }
    var sortOptions = '';
    var sorts = [['due', 'Due date'], ['priority', 'Priority'], ['client', 'Client'], ['newest', 'Newest']];
    for (var k = 0; k < sorts.length; k++) {
      sortOptions += '<option value="' + sorts[k][0] + '"' +
        (state.sort === sorts[k][0] ? ' selected' : '') + '>' + esc(sorts[k][1]) + '</option>';
    }
    return '<div class="toolbar">' +
      '<span class="toolbar-count">' + count + (count === 1 ? ' follow-up' : ' follow-ups') + '</span>' +
      '<div class="toolbar-picks">' +
        '<label class="pick">' + Icons.svg('users', 15) +
          '<select id="targetFilter">' + whoOptions + '</select></label>' +
        '<label class="pick">' + Icons.svg('flag', 15) +
          '<select id="prioFilter">' + prioOptions + '</select></label>' +
        '<label class="pick">' + Icons.svg('circle', 15) +
          '<select id="statusFilter">' + statusOptions + '</select></label>' +
        '<label class="pick">' + Icons.svg('filter', 15) +
          '<select id="sortPick">' + sortOptions + '</select></label>' +
      '</div>' +
    '</div>';
  }

  function listViewHtml() {
    var list = visible();
    var anyFilters = state.search || state.targetId !== 'all' || state.priority !== 'all' || state.status !== 'all';
    if (!list.length) {
      var v = viewInfo(state.view);
      if (anyFilters) {
        return toolbarHtml(0) + emptyHtml('search', 'Nothing matches those filters',
          'Try another word, or set the filters back to everyone, any priority and any status.');
      }
      var lines = {
        today: ['A clear day', 'Nothing is promised for today. Add a follow-up if something comes up.'],
        upcoming: ['Nothing planned yet', 'The next days are free. Add a follow-up to fill them.'],
        overdue: ['Nothing is late', 'Every follow-up is on time. Well done.'],
        completed: ['Nothing finished yet', 'Tick a follow-up off and it will show up here.'],
        all: ['No follow-ups yet', 'Use the New follow-up button to add the first one.']
      };
      var line = lines[state.view] || lines.all;
      return emptyHtml(v.icon, line[0], line[1]);
    }
    var html = toolbarHtml(list.length) + '<div class="fu-list">';
    for (var i = 0; i < list.length; i++) { html += cardHtml(list[i]); }
    return html + '</div>';
  }

  /* --- the dashboard --- */

  function kpiHtml(icon, tone, label, value, note) {
    return '<div class="kpi tone-' + tone + '">' +
      '<span class="kpi-icon">' + Icons.svg(icon, 18) + '</span>' +
      '<div class="kpi-body"><span class="kpi-label">' + esc(label) + '</span>' +
      '<span class="kpi-value">' + value + '</span>' +
      '<span class="kpi-note">' + esc(note) + '</span></div>' +
    '</div>';
  }

  /* the biggest number on the chart's side, rounded up to something easy to read */
  function niceMax(value) {
    var steps = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 75, 100];
    for (var i = 0; i < steps.length; i++) { if (value <= steps[i]) { return steps[i]; } }
    return Math.ceil(value / 50) * 50;
  }

  function chartHtml() {
    var days = Stats.completedLastWeek(state.items);
    var most = 0;
    for (var i = 0; i < days.length; i++) { if (days[i].count > most) { most = days[i].count; } }
    var top = most > 0 ? niceMax(most) : 0;
    var bars = '';
    var labels = '';
    for (var j = 0; j < days.length; j++) {
      var d = days[j];
      var pct = top ? Math.round((d.count / top) * 100) : 0;
      var name = DAY_NAMES[keyToDate(d.key).getDay()].slice(0, 3);
      var tip = longDate(d.key) + ' — ' + (d.count === 0 ? 'nothing finished' : d.count + (d.count === 1 ? ' follow-up finished' : ' follow-ups finished'));
      bars += '<div class="bar-col" tabindex="0" data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '">' +
        '<span class="bar-plot"><span class="bar' + (d.count ? '' : ' is-empty') + '"' +
        (d.count ? ' style="height:' + Math.max(6, pct) + '%"' : '') + '></span></span></div>';
      labels += '<span class="bar-label' + (d.count ? ' is-on' : '') + '">' + name + '</span>';
    }
    var table = '<table class="mini-table"><thead><tr><th>Day</th><th>Finished</th></tr></thead><tbody>';
    for (var k = 0; k < days.length; k++) {
      table += '<tr><td>' + esc(shortDate(days[k].key)) + '</td><td>' + days[k].count + '</td></tr>';
    }
    table += '</tbody></table>';

    return '<div class="card">' +
      '<div class="card-head"><div><h2>Follow-ups finished</h2>' +
      '<p class="card-sub">The last seven days.</p></div>' +
      '<span class="pill is-soft">' + Icons.svg('check-check', 13) + 'Last 7 days</span></div>' +
      '<div class="chart">' +
        '<div class="chart-axis"><span class="axis-top">' + top + '</span><span class="axis-zero">0</span></div>' +

        '<div class="chart-bars">' + bars + '</div>' +
      '</div>' +
      '<div class="chart-labels">' + labels + '</div>' +
      '<details class="table-view"><summary>See these numbers as a table</summary>' + table + '</details>' +
    '</div>';
  }

  function workloadHtml() {
    var rows = Stats.byTarget(state.items);
    var most = 1;
    for (var i = 0; i < rows.length; i++) { if (rows[i].open > most) { most = rows[i].open; } }
    var html = '<div class="card"><div class="card-head"><div><h2>Who it is with</h2>' +
      '<p class="card-sub">Open follow-ups for each team and person.</p></div></div><div class="work-list">';
    for (var j = 0; j < rows.length; j++) {
      var r = rows[j];
      var pct = Math.round((r.open / most) * 100);
      html += '<div class="work-row">' +
        '<span class="work-who">' + Icons.avatar(r.target, 28) +
          '<span class="work-name">' + esc(r.target.name) +
          '<span class="work-role">' + esc(r.target.role) + '</span></span></span>' +
        '<span class="work-bar"><span class="work-fill" style="width:' + (r.open ? Math.max(6, pct) : 0) + '%"></span></span>' +
        '<span class="work-figs"><strong>' + r.open + '</strong> open' +
          (r.overdue ? ' · <span class="is-bad">' + r.overdue + ' late</span>' : '') + '</span>' +
      '</div>';
    }
    return html + '</div></div>';
  }

  function attentionHtml() {
    var list = Stats.attention(state.items).slice(0, 4);
    var html = '<div class="card"><div class="card-head"><div><h2>Needs attention first</h2>' +
      '<p class="card-sub">Late work, then what is due today.</p></div>' +
      (state.items.length
        ? '<button type="button" class="btn btn-quiet btn-sm" data-view="overdue">See all late' +
          Icons.svg('arrow-right', 15) + '</button>'
        : '') + '</div>';
    if (!state.items.length) {
      return html + '<p class="card-note">' + Icons.svg('sparkles', 16) +
        'Your list is empty. Click New follow-up to add the first one.</p></div>';
    }
    if (!list.length) {
      return html + '<p class="card-note">' + Icons.svg('sparkles', 16) +
        'Nothing is late and nothing is due today. Enjoy the quiet.</p></div>';
    }
    html += '<div class="fu-list is-tight">';
    for (var i = 0; i < list.length; i++) { html += cardHtml(list[i]); }
    return html + '</div></div>';
  }

  function feedHtml() {
    var rows = [];
    for (var i = 0; i < state.items.length; i++) {
      var item = state.items[i];
      for (var j = 0; j < (item.activity || []).length; j++) {
        rows.push({ at: item.activity[j].at, text: item.activity[j].text, item: item });
      }
    }
    rows.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    rows = rows.slice(0, 6);
    var html = '<div class="card"><div class="card-head"><div><h2>Latest activity</h2>' +
      '<p class="card-sub">What you did, newest first.</p></div></div>';
    if (!rows.length) { return html + '<p class="card-note">Nothing has happened yet.</p></div>'; }
    html += '<ul class="feed">';
    for (var k = 0; k < rows.length; k++) {
      var r = rows[k];
      var who = targetById(r.item.targetId);
      html += '<li class="feed-row">' + Icons.avatar(who, 28) +
        '<span class="feed-text"><strong>' + esc(who.name) + '</strong> — ' + esc(r.text) +
        '<span class="feed-when">' + esc(stamp(r.at)) + ' · ' + esc(r.item.ref) + '</span></span></li>';
    }
    return html + '</ul></div>';
  }

  function dashboardHtml() {
    var c = Stats.counts(state.items);
    var rate = Stats.completionRate(state.items);
    var lateNote = c.overdue ? c.overdue + (c.overdue === 1 ? ' needs a call' : ' need a call') : 'nothing is late';
    return '' +
      '<div class="kpi-grid">' +
        kpiHtml('calendar-check', 'primary', 'Due today', c.today, c.today ? 'work through these first' : 'nothing promised today') +
        kpiHtml('calendar-clock', 'soon', 'Upcoming', c.upcoming, 'planned for later') +
        kpiHtml('alert-triangle', 'bad', 'Overdue', c.overdue, lateNote) +
        kpiHtml('check-circle', 'good', 'Completed', c.completed, rate + '% of everything') +
      '</div>' +
      attentionHtml() +
      '<div class="two-col">' + chartHtml() + workloadHtml() + '</div>' +
      feedHtml();
  }

  /* --- who it is with --- */

  function whoHtml() {
    var rows = Stats.byTarget(state.items);
    var html = '<div class="team-grid">';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var mine = state.items.filter(function (x) { return (x.targetId || '') === r.target.id; });
      var next = Buckets.open(mine).sort(byDue)[0];
      html += '<div class="card team-card">' +
        '<div class="team-head">' + Icons.avatar(r.target, 44) +
          '<div><h3>' + esc(r.target.name) + '</h3><p>' + esc(r.target.role) + '</p></div>' +
        '</div>' +
        '<div class="team-figs">' +
          '<span class="team-fig"><strong>' + r.open + '</strong><span>Open</span></span>' +
          '<span class="team-fig' + (r.overdue ? ' is-bad' : '') + '"><strong>' + r.overdue + '</strong><span>Late</span></span>' +
          '<span class="team-fig is-good"><strong>' + r.done + '</strong><span>Done</span></span>' +
        '</div>' +
        (next
          ? '<p class="team-next">' + Icons.svg('arrow-right', 15) + '<span>Next: <strong>' + esc(next.title) +
            '</strong> with ' + esc(next.client.company) + ' · ' + esc(dueLine(next).text) + '</span></p>'
          : '<p class="team-next">' + Icons.svg('sparkles', 15) + '<span>No open follow-ups.</span></p>') +
        '<button type="button" class="btn btn-quiet btn-sm" data-see="' + (r.target.id || 'none') + '">See the list' +
          Icons.svg('arrow-right', 15) + '</button>' +
      '</div>';
    }
    return html + '</div>';
  }

  function renderContent() {
    var html;
    if (state.view === 'dashboard') { html = dashboardHtml(); }
    else if (state.view === 'who') { html = whoHtml(); }
    else { html = listViewHtml(); }
    $('content').innerHTML = html;
  }

  function render() {
    renderNav();
    renderTopbar();
    renderContent();
  }

  /* ---------- 4a. the drawer ---------- */

  function drawerHtml(item) {
    var who = targetById(item.targetId);
    var kind = typeInfo(item.type);
    var isDone = item.status === 'completed';
    var url = safeUrl(item.link);
    var rows = [
      ['users', 'Follow-up with', esc(who.name) + ' · ' + esc(who.role)],
      ['calendar', 'Reminder', esc(longDate(item.due)) + ' at ' + esc(item.time || '—')],
      ['flag', 'Priority', esc(priorityInfo(item.priority).label)],
      ['circle', 'Status', esc(statusInfo(item.status).label)],
      [kind.icon, 'Follow-up type', esc(kind.label)],
      ['hash', 'Reference', esc(item.ref)]
    ];
    if (item.ticketId) { rows.push(['ticket', 'Ticket ID', esc(item.ticketId)]); }
    if (item.asanaId) { rows.push(['clipboard', 'Asana ID', esc(item.asanaId)]); }
    rows.push(['clock', 'Added', esc(stamp(item.createdAt))]);
    var facts = '';
    for (var i = 0; i < rows.length; i++) {
      facts += '<div class="fact"><span class="fact-key">' + Icons.svg(rows[i][0], 14) + esc(rows[i][1]) +
        '</span><span class="fact-value">' + rows[i][2] + '</span></div>';
    }
    var linkBox = '';
    if (url) {
      linkBox = '<div class="link-box">' +
        '<span class="link-icon">' + Icons.svg('link', 18) + '</span>' +
        '<span class="link-text"><span class="link-label">Related link</span>' +
        '<a class="link-url" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="link-url-text">' + esc(shortLink(url)) + '</span>' + Icons.svg('external-link', 13) + '</a></span>' +
        '<button type="button" class="btn btn-quiet btn-sm" data-do="open-link" data-id="' + item.id + '">Open' +
        Icons.svg('arrow-right', 15) + '</button>' +
      '</div>';
    }
    var notesBox = item.notes
      ? '<h3 class="drawer-h3">Notes</h3><p class="drawer-notes">' + esc(item.notes) + '</p>'
      : '';
    /* only show an email or a phone number if there is one */
    var clientLines = '';
    if (item.client.email) {
      clientLines += '<a href="mailto:' + esc(item.client.email) + '">' + Icons.svg('mail', 14) + esc(item.client.email) + '</a>';
    }
    if (item.client.phone) {
      clientLines += '<span>' + Icons.svg('phone', 14) + esc(item.client.phone) + '</span>';
    }
    var steps = '';
    var acts = (item.activity || []).slice().sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    for (var j = 0; j < acts.length; j++) {
      steps += '<li class="step"><span class="step-dot"></span><span class="step-text">' + esc(acts[j].text) +
        '<span class="step-when">' + esc(stamp(acts[j].at)) + '</span></span></li>';
    }
    return '' +
      '<div class="drawer-head">' +
        '<div><span class="drawer-ref">' + esc(item.ref) + '</span>' +
        '<h2>' + esc(item.title) + '</h2></div>' +
        '<button type="button" class="icon-btn" data-do="close-drawer" title="Close">' + Icons.svg('x', 18) + '</button>' +
      '</div>' +
      '<div class="drawer-body">' +
        '<div class="client-box">' + Icons.avatar({ initials: initialsOf(item.client.name), tone: 'slate' }, 44) +
          '<div><strong>' + esc(item.client.name) + '</strong>' +
          '<span class="client-co">' + Icons.svg('building', 14) + esc(item.client.company) + '</span>' +
          '<span class="client-lines">' + clientLines + '</span></div>' +
        '</div>' +
        '<p class="drawer-desc">' + esc(item.description) + '</p>' +
        '<div class="drawer-tags">' + statusPill(item.status) + priorityPill(item.priority) + dueChip(item) + '</div>' +
        linkBox +
        '<div class="facts">' + facts + '</div>' +
        notesBox +
        '<h3 class="drawer-h3">History</h3>' +
        '<ul class="steps">' + steps + '</ul>' +
      '</div>' +
      '<div class="drawer-foot">' +
        (isDone
          ? '<button type="button" class="btn btn-quiet" data-do="reopen" data-id="' + item.id + '">' + Icons.svg('rotate-ccw', 16) + 'Reopen</button>'
          : '<button type="button" class="btn btn-primary" data-do="done" data-id="' + item.id + '">' + Icons.svg('check', 16) + 'Mark as done</button>') +
        '<button type="button" class="btn btn-quiet" data-do="edit" data-id="' + item.id + '">' + Icons.svg('pencil', 16) + 'Edit</button>' +
        '<button type="button" class="btn btn-quiet is-danger" data-do="delete" data-id="' + item.id + '">' + Icons.svg('trash-2', 16) + 'Delete</button>' +
      '</div>';
  }

  function openDrawer(id) {
    var item = null;
    for (var i = 0; i < state.items.length; i++) { if (state.items[i].id === id) { item = state.items[i]; } }
    if (!item) { return; }
    state.openId = id;
    $('drawer').innerHTML = drawerHtml(item);
    $('drawerWrap').hidden = false;
    $('scrim').classList.remove('is-menu');
    $('scrim').hidden = false;
    void $('drawerWrap').offsetWidth;   /* let the browser draw it once, so it can slide in */
    $('drawerWrap').classList.add('is-open');
  }

  function hideScrim() {
    $('scrim').hidden = true;
    $('scrim').classList.remove('is-menu');
  }

  function closeDrawer() {
    state.openId = '';
    $('drawerWrap').classList.remove('is-open');
    if ($('modalWrap').hidden) { hideScrim(); }
    window.setTimeout(function () { $('drawerWrap').hidden = true; }, 220);
  }

  /* ---------- 4b. the form ---------- */

  /* who the follow-up is with. "Not set" comes first. */
  function targetOptions(chosen) {
    var html = '<option value=""' + (chosen ? '' : ' selected') + '>' +
      esc(NOT_SET.name) + ' — ' + esc(NOT_SET.role) + '</option>';
    for (var i = 0; i < TARGETS.length; i++) {
      html += '<option value="' + TARGETS[i].id + '"' + (TARGETS[i].id === chosen ? ' selected' : '') + '>' +
        esc(TARGETS[i].name) + ' — ' + esc(TARGETS[i].role) + '</option>';
    }
    return html;
  }

  function typePicks(chosen) {
    var html = '';
    for (var i = 0; i < TYPES.length; i++) {
      var t = TYPES[i];
      html += '<input type="radio" name="type" id="ty-' + t.key + '" value="' + t.key + '"' +
        (t.key === chosen ? ' checked' : '') + '><label for="ty-' + t.key + '">' + Icons.svg(t.icon, 15) + esc(t.label) + '</label>';
    }
    return html;
  }

  function radioPicks(name, list, chosen, prefix) {
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      html += '<input type="radio" name="' + name + '" id="' + prefix + o.key + '" value="' + o.key + '"' +
        (o.key === chosen ? ' checked' : '') + '><label for="' + prefix + o.key + '">' + Icons.svg(o.icon, 15) + esc(o.label) + '</label>';
    }
    return html;
  }

  function openForm(id) {
    state.editingId = id || '';
    var item = null;
    for (var i = 0; i < state.items.length; i++) { if (state.items[i].id === id) { item = state.items[i]; } }
    var isNew = !item;
    var blank = {
      client: { name: '', company: '', email: '', phone: '' },
      title: '', description: '', targetId: '',
      due: todayKey(), time: '09:00', priority: 'medium', status: 'pending', type: 'call',
      ticketId: '', asanaId: '', link: '', notes: ''
    };
    var f = item || blank;

    $('formTitle').textContent = isNew ? 'New follow-up' : 'Edit follow-up · ' + f.ref;
    $('formSub').textContent = isNew
      ? 'Write down who to contact, about what, and by when.'
      : 'Change anything and save.';

    $('formBody').innerHTML = '' +
      '<p class="form-error" id="formError" hidden></p>' +
      '<h3 class="form-section">' + Icons.svg('users', 15) + 'Client details</h3>' +
      '<div class="form-grid">' +
        '<label class="field"><span>Client name <b class="req">*</b></span>' +
          '<input id="f-name" type="text" value="' + esc(f.client.name) + '" placeholder="e.g. Hannah Wells" autocomplete="off"></label>' +
        '<label class="field"><span>Company <b class="req">*</b></span>' +
          '<input id="f-company" type="text" value="' + esc(f.client.company) + '" placeholder="e.g. Northwind Traders" autocomplete="off"></label>' +
        '<label class="field"><span>Email</span>' +
          '<input id="f-email" type="email" value="' + esc(f.client.email) + '" placeholder="name@example.com" autocomplete="off"></label>' +
        '<label class="field"><span>Phone</span>' +
          '<input id="f-phone" type="text" value="' + esc(f.client.phone) + '" placeholder="+1 555 0100" autocomplete="off"></label>' +
      '</div>' +

      '<h3 class="form-section">' + Icons.svg('clipboard', 15) + 'The follow-up</h3>' +
      '<div class="field"><span>Follow-up type <b class="req">*</b></span><div class="seg">' + typePicks(f.type) + '</div></div>' +
      '<label class="field"><span>What is this follow-up about? <b class="req">*</b></span>' +
        '<input id="f-title" type="text" value="' + esc(f.title) + '" placeholder="e.g. Send the updated proposal" autocomplete="off"></label>' +
      '<label class="field"><span>Description <b class="req">*</b></span>' +
        '<textarea id="f-desc" rows="3" placeholder="What was said, what they asked for, what to bring.">' + esc(f.description) + '</textarea></label>' +

      '<h3 class="form-section">' + Icons.svg('calendar', 15) + 'When</h3>' +
      '<div class="form-grid">' +
        '<label class="field"><span>Reminder date <b class="req">*</b></span>' +
          '<input id="f-due" type="date" value="' + esc(f.due) + '"></label>' +
        '<label class="field"><span>Time <b class="req">*</b></span>' +
          '<input id="f-time" type="time" value="' + esc(f.time) + '"></label>' +
      '</div>' +
      '<div class="field"><span>Priority <b class="req">*</b></span><div class="seg">' +
        radioPicks('priority', PRIORITIES, f.priority, 'pr-') + '</div></div>' +
      '<div class="field"><span>Status <b class="req">*</b></span><div class="seg">' +
        radioPicks('status', STATUSES, f.status, 'st-') + '</div></div>' +
      '<label class="field"><span>Who is this follow-up with?</span>' +
        '<select id="f-target">' + targetOptions(f.targetId) + '</select></label>' +

      '<h3 class="form-section">' + Icons.svg('link', 15) + 'Extra details <em>(all optional)</em></h3>' +
      '<div class="form-grid">' +
        '<label class="field"><span>Ticket ID</span>' +
          '<input id="f-ticket" type="text" value="' + esc(f.ticketId) + '" placeholder="e.g. TCK-4820" autocomplete="off"></label>' +
        '<label class="field"><span>Asana ID</span>' +
          '<input id="f-asana" type="text" value="' + esc(f.asanaId) + '" placeholder="e.g. ASN-1200" autocomplete="off"></label>' +
      '</div>' +
      '<label class="field"><span>Related link</span>' +
        '<input id="f-link" type="text" value="' + esc(f.link) + '" placeholder="portal.example.com/thread/1040" autocomplete="off"></label>' +
      '<label class="field"><span>Notes</span>' +
        '<textarea id="f-notes" rows="2" placeholder="Anything else the team should know.">' + esc(f.notes) + '</textarea></label>';

    $('modalWrap').hidden = false;
    $('scrim').classList.remove('is-menu');
    $('scrim').hidden = false;
    void $('modalWrap').offsetWidth;
    $('modalWrap').classList.add('is-open');
    $('f-name').focus();
  }

  function closeForm() {
    state.editingId = '';
    $('modalWrap').classList.remove('is-open');
    if ($('drawerWrap').hidden) { hideScrim(); }
    window.setTimeout(function () { $('modalWrap').hidden = true; }, 200);
  }

  function pickedRadio(name) {
    var node = document.querySelector('input[name="' + name + '"]:checked');
    return node ? node.value : '';
  }

  function saveForm() {
    var error = $('formError');
    var name = $('f-name').value.trim();
    var company = $('f-company').value.trim();
    var title = $('f-title').value.trim();
    var description = $('f-desc').value.trim();
    var due = $('f-due').value;
    var time = $('f-time').value;

    /* everything marked with a * must be filled in */
    var missing = [];
    if (!name) { missing.push('the client name'); }
    if (!company) { missing.push('the company'); }
    if (!title) { missing.push('what the follow-up is about'); }
    if (!description) { missing.push('the description'); }
    if (!due) { missing.push('the reminder date'); }
    if (!time) { missing.push('the time'); }
    if (!pickedRadio('type')) { missing.push('the follow-up type'); }
    if (missing.length) {
      error.innerHTML = Icons.svg('alert-triangle', 16) + '<span></span>';
      error.lastChild.textContent = 'Please fill in ' + missing.join(', ') + '.';
      error.hidden = false;
      var first = !name ? 'f-name' : (!company ? 'f-company' : (!title ? 'f-title' : (!description ? 'f-desc' : (!due ? 'f-due' : 'f-time'))));
      var node = $(first);
      if (node) { node.focus(); node.scrollIntoView({ block: 'center' }); }
      return;
    }
    error.hidden = true;

    var fields = {
      client: {
        name: name,
        company: company,
        email: $('f-email').value.trim(),
        phone: $('f-phone').value.trim()
      },
      title: title,
      description: description,
      targetId: $('f-target').value,
      due: due,
      time: time,
      priority: pickedRadio('priority'),
      status: pickedRadio('status'),
      type: pickedRadio('type'),
      ticketId: $('f-ticket').value.trim(),
      asanaId: $('f-asana').value.trim(),
      link: safeUrl($('f-link').value),
      notes: $('f-notes').value.trim()
    };

    if (state.editingId) {
      for (var i = 0; i < state.items.length; i++) {
        var old = state.items[i];
        if (old.id === state.editingId) {
          var wasDone = old.status === 'completed';
          for (var key in fields) { if (fields.hasOwnProperty(key)) { old[key] = fields[key]; } }
          if (fields.status === 'completed' && !wasDone) { old.completedAt = new Date().toISOString(); }
          if (fields.status !== 'completed') { old.completedAt = ''; }
          old.activity = old.activity || [];
          old.activity.push({ at: new Date().toISOString(), text: 'Details updated' });
        }
      }
      toast('Follow-up updated');
    } else {
      var ref = Store.nextRef(state.items);
      state.items.push({
        id: 'fu_' + Date.now(),
        ref: ref,
        client: fields.client,
        title: fields.title,
        description: fields.description,
        targetId: fields.targetId,
        due: fields.due,
        time: fields.time,
        priority: fields.priority,
        status: fields.status,
        type: fields.type,
        ticketId: fields.ticketId,
        asanaId: fields.asanaId,
        link: fields.link,
        notes: fields.notes,
        createdAt: new Date().toISOString(),
        completedAt: fields.status === 'completed' ? new Date().toISOString() : '',
        activity: [{ at: new Date().toISOString(), text: 'Follow-up created — with ' + targetById(fields.targetId).name }]
      });
      toast(ref + ' added');
    }
    Store.save(state.items);
    closeForm();
    render();
  }

  /* ---------- 4c. the actions ---------- */

  function findItem(id) {
    for (var i = 0; i < state.items.length; i++) { if (state.items[i].id === id) { return state.items[i]; } }
    return null;
  }

  function markDone(id) {
    var item = findItem(id);
    if (!item) { return; }
    item.status = 'completed';
    item.completedAt = new Date().toISOString();
    item.activity = item.activity || [];
    item.activity.push({ at: item.completedAt, text: 'Marked as done' });
    Store.save(state.items);
    toast(item.ref + ' is done');
    afterChange(id);
  }

  function reopen(id) {
    var item = findItem(id);
    if (!item) { return; }
    item.status = 'pending';
    item.completedAt = '';
    item.activity = item.activity || [];
    item.activity.push({ at: new Date().toISOString(), text: 'Reopened and put back on the list' });
    Store.save(state.items);
    toast(item.ref + ' is open again');
    afterChange(id);
  }

  /* open the related link in a new tab. Only http and https links work. */
  function openLink(id) {
    var item = findItem(id);
    if (!item) { return; }
    var url = safeUrl(item.link);
    if (!url) { toast('This follow-up has no related link'); return; }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function removeItem(id) {
    var item = findItem(id);
    if (!item) { return; }
    if (!window.confirm('Delete ' + item.ref + ' (' + item.title + ')? This cannot be undone.')) { return; }
    state.items = state.items.filter(function (i) { return i.id !== id; });
    Store.save(state.items);
    toast(item.ref + ' deleted');
    if (state.openId === id) { closeDrawer(); }
    render();
  }

  /* after a change: keep the drawer in step with the list */
  function afterChange(id) {
    render();
    if (state.openId === id) { openDrawer(id); }
  }

  /* ---------- 4d. the chart tooltip ---------- */

  var tipOwner = null;

  function showTip(node) {
    var tip = $('tip');
    tip.textContent = node.getAttribute('data-tip');
    tip.hidden = false;
    var box = node.getBoundingClientRect();
    var mine = tip.getBoundingClientRect();
    var left = box.left + (box.width / 2) - (mine.width / 2);
    left = Math.max(10, Math.min(left, window.innerWidth - mine.width - 10));
    var top = box.top - mine.height - 10;
    tip.classList.toggle('is-below', top < 8);
    if (top < 8) { top = box.bottom + 10; }
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function hideTip() {
    tipOwner = null;
    $('tip').hidden = true;
  }

  function moveTip() {
    if (tipOwner && document.body.contains(tipOwner)) { showTip(tipOwner); } else { hideTip(); }
  }

  /* ---------- 5. the events ---------- */

  function bind() {
    /* the sidebar */
    $('navList').addEventListener('click', function (event) {
      var node = event.target.closest('[data-view]');
      if (!node) { return; }
      goTo(node.getAttribute('data-view'));
    });

    $('menuButton').addEventListener('click', function () {
      $('sidebar').classList.add('is-open');
      $('scrim').classList.add('is-menu');
      $('scrim').hidden = false;
    });

    $('scrim').addEventListener('click', function () {
      $('sidebar').classList.remove('is-open');
      hideScrim();
      closeDrawer();
      closeForm();
    });

    /* the top bar */
    $('newButton').addEventListener('click', function () { openForm(''); });
    $('resetButton').addEventListener('click', function () {
      if (!window.confirm('Delete every follow-up? This cannot be undone.')) { return; }
      state.items = Store.reset();
      state.openId = '';
      closeDrawer();
      render();
      toast('All follow-ups deleted');
    });
    $('signOutButton').addEventListener('click', signOut);

    $('searchInput').addEventListener('input', function () {
      state.search = this.value;
      $('searchClear').hidden = !state.search;
      renderContent();
    });
    $('searchClear').addEventListener('click', function () {
      state.search = '';
      $('searchInput').value = '';
      $('searchClear').hidden = true;
      renderContent();
      $('searchInput').focus();
    });

    /* the content: filters, cards, buttons */
    $('content').addEventListener('click', function (event) {
      var pick = event.target.closest('[data-view]');
      if (pick && !event.target.closest('.nav-item')) { goTo(pick.getAttribute('data-view')); return; }

      var see = event.target.closest('[data-see]');
      if (see) {
        state.targetId = see.getAttribute('data-see');
        state.view = 'all';
        render();
        return;
      }

      var action = event.target.closest('[data-do]');
      if (action) {
        event.stopPropagation();
        var id = action.getAttribute('data-id');
        var what = action.getAttribute('data-do');
        if (what === 'done') { markDone(id); }
        if (what === 'reopen') { reopen(id); }
        if (what === 'edit') { openForm(id); }
        if (what === 'delete') { removeItem(id); }
        if (what === 'open-link') { openLink(id); }
        return;
      }

      var card = event.target.closest('[data-open]');
      if (card) { openDrawer(card.getAttribute('data-open')); }
    });

    $('content').addEventListener('change', function (event) {
      var node = event.target;
      if (node.id === 'targetFilter') { state.targetId = node.value; renderContent(); }
      if (node.id === 'prioFilter') { state.priority = node.value; renderContent(); }
      if (node.id === 'statusFilter') { state.status = node.value; renderContent(); }
      if (node.id === 'sortPick') { state.sort = node.value; renderContent(); }
    });

    $('content').addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') { return; }
      var card = event.target.closest('[data-open]');
      if (card) { openDrawer(card.getAttribute('data-open')); }
    });

    /* the drawer */
    $('drawer').addEventListener('click', function (event) {
      var action = event.target.closest('[data-do]');
      if (!action) { return; }
      var id = action.getAttribute('data-id');
      var what = action.getAttribute('data-do');
      if (what === 'close-drawer') { closeDrawer(); }
      if (what === 'done') { markDone(id); }
      if (what === 'reopen') { reopen(id); }
      if (what === 'edit') { closeDrawer(); openForm(id); }
      if (what === 'delete') { removeItem(id); }
      if (what === 'open-link') { openLink(id); }
    });

    /* the form */
    $('formSave').addEventListener('click', saveForm);
    $('formCancel').addEventListener('click', closeForm);
    $('formClose').addEventListener('click', closeForm);
    $('formBody').addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && event.target.tagName === 'INPUT') { saveForm(); }
    });

    /* the chart tooltip */
    $('content').addEventListener('mouseover', function (event) {
      var col = event.target.closest('[data-tip]');
      if (col) { tipOwner = col; showTip(col); }
    });
    $('content').addEventListener('mouseout', function (event) {
      if (event.target.closest('[data-tip]')) { hideTip(); }
    });
    $('content').addEventListener('focusin', function (event) {
      var col = event.target.closest('[data-tip]');
      if (col) { tipOwner = col; showTip(col); }
    });
    $('content').addEventListener('focusout', function (event) {
      if (event.target.closest('[data-tip]')) { hideTip(); }
    });

    /* the keyboard */
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') { return; }
      if (!$('modalWrap').hidden) { closeForm(); return; }
      if (!$('drawerWrap').hidden) { closeDrawer(); return; }
      $('sidebar').classList.remove('is-open');
      hideScrim();
    });

    window.addEventListener('resize', moveTip);
    window.addEventListener('scroll', moveTip, true);
  }

  function goTo(view) {
    state.view = view;
    $('sidebar').classList.remove('is-open');
    hideScrim();
    window.scrollTo(0, 0);
    render();
  }

  /* ---------- 6. the sign in ----------
     There is no server here, so this is not a real password
     check. The password is never saved and never sent
     anywhere. Only the name is kept, in this browser. */

  var USER_KEY = 'followuphub.user.v1';

  function readUser() {
    var raw = null;
    try { raw = window.localStorage.getItem(USER_KEY); } catch (e) { raw = null; }
    if (!raw) { return ''; }
    try {
      var parsed = JSON.parse(raw);
      return parsed && parsed.name ? String(parsed.name) : '';
    } catch (e) { return ''; }
  }

  function saveUser(name) {
    try { window.localStorage.setItem(USER_KEY, JSON.stringify({ name: name })); } catch (e) { /* blocked */ }
  }

  function showUser() {
    var name = state.user;
    $('sideName').textContent = name;
    $('sideAvatar').textContent = initialsOf(name);
  }

  function signIn() {
    var name = $('loginName').value.trim();
    var error = $('loginError');
    if (!name) {
      error.textContent = 'Please write your name first.';
      error.hidden = false;
      $('loginName').focus();
      return;
    }
    error.hidden = true;
    $('loginPass').value = '';       /* the password is thrown away, never saved */
    state.user = name;
    saveUser(name);
    showUser();
    $('loginScreen').hidden = true;
    document.body.classList.remove('is-locked');
    render();
  }

  function signOut() {
    if (!window.confirm('Sign out? Your follow-ups stay saved in this browser.')) { return; }
    closeDrawer();
    closeForm();
    state.user = '';
    try { window.localStorage.removeItem(USER_KEY); } catch (e) { /* blocked */ }
    $('loginName').value = '';
    $('loginPass').value = '';
    $('loginError').hidden = true;
    $('loginScreen').hidden = false;
    document.body.classList.add('is-locked');
    $('loginName').focus();
  }

  /* ---------- 7. start ---------- */

  function start() {
    state.items = Store.all();
    state.user = readUser();
    bind();
    $('loginForm').addEventListener('submit', function (event) {
      event.preventDefault();
      signIn();
    });
    if (state.user) {
      showUser();
      $('loginScreen').hidden = true;
      document.body.classList.remove('is-locked');
    } else {
      document.body.classList.add('is-locked');
      $('loginScreen').hidden = false;
      $('loginName').focus();
    }
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
