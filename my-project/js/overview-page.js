/* ============================================================
   ReachPilot AI — the performance overview page (Stage 7)
   ------------------------------------------------------------
   This file joins the numbers in js/analytics.js to the drawing
   on overview.html.

   Where the numbers come from: the calendar entries you ticked
   off as posted. Every one of those becomes a row here, with
   made up likes and comments. Nothing is asked of any platform.
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {

  var workspace = Auth.currentWorkspace();
  if (!workspace) { window.location.replace('login.html'); return; }

  /* ---------- tiny helpers ---------- */

  function $(id) { return document.getElementById(id); }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text !== undefined && text !== null) { node.textContent = text; }
    return node;
  }

  function button(className, text, what) {
    var node = el('button', className, text);
    node.type = 'button';
    if (what) { node.setAttribute('data-do', what); }
    return node;
  }

  function clear(node) { while (node.firstChild) { node.removeChild(node.firstChild); } }

  var toastTimer = 0;
  function toast(message) {
    var box = $('toast');
    box.className = 'toast is-on';
    box.textContent = message;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { box.className = 'toast'; }, 3000);
  }

  function copyToClipboard(text, done) {
    function fallback() {
      var area = el('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); } catch (e) { /* nothing else to try */ }
      document.body.removeChild(area);
      done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  /* The little white picture inside a platform tile. */
  function platformMark(platformKey, small) {
    var platform = Connections.findPlatform(platformKey);
    var span = el('span', 'plat-mark' + (small ? ' is-sm' : ''));
    span.setAttribute('aria-hidden', 'true');
    span.style.background = platform ? platform.colour : '#6b7186';
    span.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      (platform ? platform.icon : '') + '</svg>';
    return span;
  }

  function platformName(platformKey) {
    var platform = Connections.findPlatform(platformKey);
    return platform ? platform.short : 'Account';
  }

  /* "Introverted software engineers who want to lead" becomes
     "introverted software engineers", so it fits inside a
     sentence in a comment. */
  function soften(text, words) {
    var parts = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) { return ''; }
    parts = parts.slice(0, words || 3);
    if (parts.length > 1 && /^[A-Z][a-z]+$/.test(parts[0]) && /^[a-z]/.test(parts[1])) {
      parts[0] = parts[0].toLowerCase();
    }
    return parts.join(' ').replace(/[,.;:]$/, '');
  }

  /* ---------- what we are working with ---------- */

  var profile = Business.current();
  var answers = (profile && profile.answers) || {};

  var context = {
    business: String(answers.business_name || '').trim(),
    offer: String(answers.main_offer || '').trim(),
    audience: soften(answers.niche, 3)
  };

  var record = Store.insightOfWorkspace(workspace.id);
  if (!record) {
    record = Store.addInsight({
      id: 'ins_' + Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-4),
      workspaceId: workspace.id,
      overrides: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }
  if (!record.overrides) { record.overrides = {}; }

  var today = Analytics.todayKey();
  var chosen = 'all';       /* the platform filter */
  var openReply = '';       /* the comment whose reply box is open */
  var allRows = [];
  var rows = [];

  /* Every post this workspace has really published: the calendar
     entries that were ticked off. */
  function publishedEntries() {
    var calendar = Store.calendarOfWorkspace(workspace.id);
    if (!calendar) { return []; }

    var out = [];
    (calendar.entries || []).forEach(function (entry) {
      if (!entry.posted) { return; }
      out.push({
        postId: entry.postId,
        packId: entry.packId,
        packName: entry.packName || 'Content pack',
        platform: entry.platform,
        date: entry.date,
        postedAt: entry.postedAt || null,
        title: entry.title || 'A post',
        angle: entry.angle || ''
      });
    });
    return out;
  }

  function load() {
    allRows = Analytics.build({
      workspaceId: workspace.id,
      entries: publishedEntries(),
      overrides: record.overrides,
      context: context
    });
    rows = chosen === 'all'
      ? allRows
      : allRows.filter(function (row) { return row.platform === chosen; });
  }

  function save() {
    record.updatedAt = new Date().toISOString();
    Store.updateInsight(record);
  }

  /* ============================================================
     The headline numbers
     ============================================================ */

  function tile(label, value, note, tone) {
    var box = el('div', 'stat');
    box.appendChild(el('div', 'label', label));
    box.appendChild(el('div', 'value', value));
    if (note) {
      var line = el('div', 'stat-note' + (tone ? ' is-' + tone : ''));
      if (tone === 'warn' || tone === 'good') {
        var mark = el('span', 'stat-dot');
        mark.setAttribute('aria-hidden', 'true');
        line.appendChild(mark);
      }
      line.appendChild(document.createTextNode(note));
      box.appendChild(line);
    }
    return box;
  }

  function paintKpis() {
    var sum = Analytics.totals(rows);
    var places = Analytics.byPlatform(rows).length;
    var grid = $('kpiGrid');
    clear(grid);

    grid.appendChild(tile('Posts published', Analytics.number(sum.posts),
      sum.posts === 1 ? 'one post' : 'across ' + places +
        (places === 1 ? ' platform' : ' platforms')));

    grid.appendChild(tile('Likes', Analytics.number(sum.likes),
      'on average ' + Analytics.number(sum.posts ? Math.round(sum.likes / sum.posts) : 0) +
      ' for each post'));

    grid.appendChild(tile('Comments', Analytics.number(sum.comments),
      sum.waiting + ' still waiting for an answer'));

    grid.appendChild(tile('Waiting for an answer', Analytics.number(sum.waiting),
      sum.waiting ? 'these are the ones below' : 'nothing is waiting',
      sum.waiting ? 'warn' : 'good'));

    grid.appendChild(tile('Engagement', Analytics.percent(sum.engagement),
      'likes, comments and shares out of reach'));
  }

  /* ============================================================
     Posts published, by platform
     ============================================================ */

  function paintPlatforms() {
    var list = Analytics.byPlatform(rows);
    var box = $('platChart');
    clear(box);

    var most = list.reduce(function (n, item) { return Math.max(n, item.posts); }, 0) || 1;

    list.forEach(function (item) {
      var row = el('div', 'mrow');

      var name = el('div', 'mrow-name');
      name.appendChild(platformMark(item.platform, true));
      name.appendChild(el('span', 'mrow-label', platformName(item.platform)));
      row.appendChild(name);

      var bar = el('div', 'mrow-bar');
      var fill = el('span', 'mrow-fill');
      fill.style.width = Math.max(6, Math.round(item.posts / most * 100)) + '%';
      bar.appendChild(fill);
      row.appendChild(bar);

      var figures = el('div', 'mrow-figs');
      figures.appendChild(figure(item.posts, item.posts === 1 ? 'post' : 'posts'));
      figures.appendChild(figure(Analytics.number(item.likes), item.likes === 1 ? 'like' : 'likes'));
      figures.appendChild(figure(Analytics.number(item.comments),
        item.comments === 1 ? 'comment' : 'comments'));
      if (item.waiting) {
        var waiting = el('span', 'fig is-warn');
        waiting.appendChild(el('span', 'stat-dot'));
        waiting.appendChild(document.createTextNode(item.waiting + ' waiting'));
        figures.appendChild(waiting);
      }
      row.appendChild(figures);

      box.appendChild(row);
    });

    var sum = Analytics.totals(rows);
    var best = list.length ? list[0] : null;
    $('platSub').textContent = !list.length
      ? 'Nothing to show for this platform yet.'
      : (sum.posts === 1
          ? platformName(best.platform) + ' has your only post so far.'
          : platformName(best.platform) + ' has the most: ' + best.posts + ' of ' + sum.posts +
            ' posts, and ' + Analytics.number(best.likes) + ' likes.');
  }

  function figure(value, label) {
    var span = el('span', 'fig');
    span.appendChild(el('b', null, String(value)));
    span.appendChild(document.createTextNode(' ' + label));
    return span;
  }

  /* ============================================================
     Likes by day
     ============================================================ */

  /* Round the top of the chart up to a friendly number, so the
     tallest column does not touch the ceiling. */
  /* The little card that follows the pointer over a day. It lives
     outside the chart and is placed by hand, so it can never push
     the page sideways on a narrow screen. */
  var tipColumn = null;

  function showTip(column) {
    var tip = $('dayTip');
    tip.textContent = column.getAttribute('data-tip') || '';
    tip.hidden = false;

    var rect = column.getBoundingClientRect();
    var half = tip.offsetWidth / 2;
    var left = rect.left + rect.width / 2;
    left = Math.max(10 + half, Math.min(window.innerWidth - 10 - half, left));

    var above = rect.top - tip.offsetHeight - 10 >= 8;
    tip.className = 'daytip' + (above ? '' : ' is-below');
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(above ? rect.top - 10 : rect.bottom + 10) + 'px';
  }

  function hideTip() {
    tipColumn = null;
    $('dayTip').hidden = true;
  }

  /* If the page moves under the pointer, the little card moves with
     it, instead of pointing at the wrong day. */
  function moveTip() { if (tipColumn) { showTip(tipColumn); } }

  window.addEventListener('scroll', moveTip, { passive: true });
  window.addEventListener('resize', moveTip);

  /* The top of the chart: the next friendly number above the
     tallest column, so the tallest one never touches the ceiling. */
  function niceMax(value) {
    if (value <= 0) { return 10; }
    var steps = [10, 20, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000];
    for (var i = 0; i < steps.length; i++) {
      if (value < steps[i]) { return steps[i]; }
    }
    return Math.ceil((value + 1) / 500) * 500;
  }

  function paintDays() {
    /* The window ends today, unless a post was ticked for a later
       day — then it ends on that day, so the newest post is always
       inside the picture. */
    var end = rows.reduce(function (key, row) {
      return row.date > key ? row.date : key;
    }, today);

    var days = Analytics.lastDays(rows, 14, end);
    var most = days.reduce(function (n, day) { return Math.max(n, day.likes); }, 0);
    var top = niceMax(most);
    var box = $('dayChart');
    var names = $('dayLabels');
    clear(box);
    clear(names);

    $('dayMax').textContent = Analytics.number(top);

    days.forEach(function (day) {
      var column = el('div', 'daycol');
      column.setAttribute('tabindex', '0');
      column.setAttribute('data-tip', Analytics.longDayLabel(day.date) + ' · ' +
        (day.posts
          ? day.posts + (day.posts === 1 ? ' post' : ' posts') + ' · ' +
            Analytics.number(day.likes) + ' likes · ' + Analytics.number(day.comments) + ' comments'
          : 'nothing posted'));
      column.setAttribute('aria-label', Analytics.longDayLabel(day.date) + ': ' +
        Analytics.number(day.likes) + ' likes, ' + Analytics.number(day.comments) + ' comments');
      if (day.posts) { column.className += ' has-posts'; }
      column.addEventListener('mouseenter', function () { tipColumn = column; showTip(column); });
      column.addEventListener('focus', function () { tipColumn = column; showTip(column); });
      column.addEventListener('mouseleave', hideTip);
      column.addEventListener('blur', hideTip);

      var plot = el('span', 'daycol-plot');
      var bar = el('span', 'daycol-bar');
      if (day.likes > 0) {
        bar.style.height = Math.max(4, Math.round(day.likes / top * 100)) + '%';
      } else {
        bar.className = 'daycol-bar is-empty';
      }
      plot.appendChild(bar);
      column.appendChild(plot);
      box.appendChild(column);

      var name = el('span', 'daylabel' + (day.posts ? ' has-posts' : ''),
        String(Analytics.fromKey(day.date).getDate()));
      names.appendChild(name);
    });

    var busy = Analytics.busiestDay(rows);
    var best = Analytics.bestWeekday(rows);
    $('daySub').textContent = Analytics.dayLabel(days[0].date) + ' to ' +
      Analytics.dayLabel(days[days.length - 1].date) + ' — the last fourteen days.';
    $('dayBadge').textContent = 'Last 14 days';

    var foot = [];
    if (busy) {
      foot.push('Your best day was ' + Analytics.longDayLabel(busy.date) + ' with ' +
        Analytics.number(busy.likes) + ' likes.');
    }
    if (best) {
      foot.push(best.name + 's do best on average — about ' +
        Analytics.number(best.average) + ' likes a post.');
    }
    $('dayFoot').textContent = foot.join(' ');
  }

  /* ============================================================
     Comments waiting for an answer
     ============================================================ */

  function commentCard(item, done) {
    var comment = item.comment;
    var box = el('article', 'cmt');
    box.setAttribute('data-comment', comment.id);

    var head = el('div', 'cmt-head');
    head.appendChild(el('span', 'avatar cmt-avatar', Auth.initials(comment.author)));

    var who = el('div', 'cmt-who');
    who.appendChild(el('p', 'cmt-author', comment.author));
    who.appendChild(el('p', 'cmt-meta', platformName(item.platform) + ' · ' +
      Analytics.dayLabel(item.date) + ' · on “' + item.title + '”'));
    head.appendChild(who);

    var state = el('span', 'badge ' + (done ? 'is-live' : 'is-warn'));
    var dot = el('span', 'badge-dot');
    state.appendChild(dot);
    state.appendChild(document.createTextNode(done ? 'Answered' : 'Waiting'));
    head.appendChild(state);
    box.appendChild(head);

    box.appendChild(el('p', 'cmt-text', comment.text));

    if (done) {
      if (comment.reply) {
        var reply = el('div', 'cmt-reply-shown');
        reply.appendChild(el('p', 'cmt-reply-label', 'You wrote'));
        reply.appendChild(el('p', 'cmt-reply-text', comment.reply));
        box.appendChild(reply);
      }
      var undo = button('btn btn-quiet btn-sm', 'Not answered after all', 'undo');
      undo.addEventListener('click', function () { setStatus(comment.id, 'waiting', ''); });
      var tools = el('div', 'cmt-actions');
      tools.appendChild(undo);
      box.appendChild(tools);
      return box;
    }

    var actions = el('div', 'cmt-actions');

    var answer = button('btn btn-primary btn-sm', 'Answer this', 'answer');
    answer.addEventListener('click', function () {
      openReply = openReply === comment.id ? '' : comment.id;
      paintComments();
    });
    actions.appendChild(answer);

    var mark = button('btn btn-quiet btn-sm', 'Mark as answered', 'mark');
    mark.addEventListener('click', function () { setStatus(comment.id, 'answered', ''); });
    actions.appendChild(mark);

    var open = el('a', 'btn btn-quiet btn-sm', 'See the post');
    open.href = 'content.html';
    actions.appendChild(open);

    box.appendChild(actions);

    if (openReply === comment.id) {
      var form = el('div', 'cmt-reply-box');

      var label = el('label', 'cmt-reply-label', 'Your answer');
      label.setAttribute('for', 'reply-' + comment.id);
      form.appendChild(label);

      var area = el('textarea', 'cmt-input');
      area.id = 'reply-' + comment.id;
      area.rows = 3;
      area.maxLength = 600;
      area.placeholder = 'Thank you for asking. Here is how to start…';
      form.appendChild(area);

      var row = el('div', 'cmt-reply-actions');

      var save = button('btn btn-primary btn-sm', 'Save my answer', 'save');
      save.addEventListener('click', function () {
        var text = area.value.trim();
        if (text.length < 2) {
          toast('Please write a few words first.');
          area.focus();
          return;
        }
        setStatus(comment.id, 'answered', text);
      });
      row.appendChild(save);

      var cancel = button('btn btn-quiet btn-sm', 'Cancel', 'cancel');
      cancel.addEventListener('click', function () {
        openReply = '';
        paintComments();
      });
      row.appendChild(cancel);

      form.appendChild(row);
      form.appendChild(el('p', 'hint',
        'Saved in this browser only. Copy it into the platform yourself when you are ready.'));
      box.appendChild(form);
    }

    return box;
  }

  function paintComments() {
    var waiting = Analytics.waiting(rows);
    var list = $('cmtList');
    clear(list);

    var badge = $('commentsBadge');

    if (!waiting.length) {
      badge.textContent = 'All clear';
      badge.className = 'badge is-live';
      $('commentsSub').textContent = rows.length
        ? 'Every comment has an answer. Well done.'
        : 'There is nothing published yet.';
      var empty = el('div', 'placeholder');
      empty.appendChild(el('p', 'empty-title', 'No comment is waiting'));
      empty.appendChild(el('p', null, rows.length
        ? 'When a new question comes in, it shows up here.'
        : 'Publish a post first, then come back.'));
      list.appendChild(empty);
    } else {
      badge.textContent = waiting.length + (waiting.length === 1 ? ' waiting' : ' waiting');
      badge.className = 'badge is-warn';
      $('commentsSub').textContent = waiting.length === 1
        ? 'One comment needs a reply from you.'
        : waiting.length + ' comments need a reply from you.';
      waiting.forEach(function (item) { list.appendChild(commentCard(item, false)); });
    }

    /* the ones already dealt with */
    var answered = [];
    rows.forEach(function (row) {
      row.comments.forEach(function (comment) {
        if (comment.mine) {
          answered.push({ comment: comment, platform: row.platform, date: row.date,
            title: row.title });
        }
      });
    });

    var doneBox = $('doneBox');
    doneBox.hidden = answered.length === 0;
    $('doneSummary').textContent = 'Comments you have answered (' + answered.length + ')';

    var doneList = $('doneList');
    clear(doneList);
    answered.forEach(function (item) { doneList.appendChild(commentCard(item, true)); });
  }

  function setStatus(commentId, status, reply) {
    record.overrides = Analytics.setStatus(record.overrides, commentId, status, reply, null);
    save();
    openReply = '';
    load();
    paintKpis();
    paintPlatforms();
    paintComments();
    toast(status === 'answered' ? 'Saved as answered' : 'Back on the waiting list');
  }

  /* ============================================================
     Every published post, as a table
     ============================================================ */

  function paintTable() {
    var body = $('postRows');
    clear(body);

    rows.forEach(function (row) {
      var tr = el('tr');

      var day = el('td', 'ptable-day');
      day.appendChild(el('span', 'ptable-date', Analytics.dayLabel(row.date)));
      day.appendChild(el('span', 'ptable-time', row.postedAt
        ? 'posted ' + new Date(row.postedAt).toLocaleTimeString([], {
            hour: '2-digit', minute: '2-digit' })
        : 'ticked off'));
      tr.appendChild(day);

      var platform = el('td');
      var wrap = el('span', 'ptable-plat');
      wrap.appendChild(platformMark(row.platform, true));
      wrap.appendChild(el('span', null, platformName(row.platform)));
      platform.appendChild(wrap);
      tr.appendChild(platform);

      var post = el('td', 'ptable-post');
      post.appendChild(el('span', 'ptable-title', row.title));
      if (row.comments.some(function (c) { return c.status === 'waiting'; })) {
        var flag = el('span', 'ptable-flag');
        flag.appendChild(el('span', 'stat-dot'));
        flag.appendChild(document.createTextNode('needs an answer'));
        post.appendChild(flag);
      }
      tr.appendChild(post);

      tr.appendChild(el('td', 'num', Analytics.number(row.numbers.likes)));
      tr.appendChild(el('td', 'num', Analytics.number(row.numbers.comments)));
      tr.appendChild(el('td', 'num', Analytics.number(row.numbers.shares)));

      body.appendChild(tr);
    });

    var sum = Analytics.totals(rows);
    $('tableSub').textContent = sum.posts === 1
      ? 'One post, newest first.'
      : sum.posts + ' posts, newest first.';
    $('tableFoot').textContent = 'Together: ' + Analytics.number(sum.likes) + ' likes · ' +
      Analytics.number(sum.comments) + ' comments · ' + Analytics.number(sum.shares) +
      ' shares · ' + Analytics.number(sum.saves) + ' saves · ' +
      Analytics.number(sum.reach) + ' people reached.';
  }

  /* ============================================================
     The filter, above everything it changes
     ============================================================ */

  function paintFilter() {
    var used = [];
    allRows.forEach(function (row) {
      if (used.indexOf(row.platform) === -1) { used.push(row.platform); }
    });

    var row = $('filterRow');
    row.hidden = used.length < 2;

    var nav = $('platformFilter');
    clear(nav);

    var all = el('button', 'pill' + (chosen === 'all' ? ' is-on' : ''), 'All platforms');
    all.type = 'button';
    all.setAttribute('aria-pressed', String(chosen === 'all'));
    all.addEventListener('click', function () { choose('all'); });
    nav.appendChild(all);

    used.forEach(function (key) {
      var pill = el('button', 'pill' + (chosen === key ? ' is-on' : ''), platformName(key));
      pill.type = 'button';
      pill.setAttribute('aria-pressed', String(chosen === key));
      pill.addEventListener('click', function () { choose(key); });
      nav.appendChild(pill);
    });
  }

  function choose(key) {
    chosen = key;
    openReply = '';
    load();
    paintAll();
  }

  /* ============================================================
     Drawing the whole page
     ============================================================ */

  function paintAll() {
    paintFilter();
    paintKpis();
    paintPlatforms();
    paintDays();
    paintComments();
    paintTable();

    var sum = Analytics.totals(rows);
    $('pageSub').textContent = sum.posts
      ? Analytics.number(sum.posts) + (sum.posts === 1 ? ' post published' : ' posts published') +
        ' · ' + Analytics.number(sum.likes) + ' likes · ' + sum.waiting + ' waiting'
      : 'Nothing published yet';
  }

  function paintReport() {
    load();
    var anything = allRows.length > 0;
    $('emptyState').hidden = anything;
    $('reportView').hidden = !anything;
    if (!anything) {
      $('pageSub').textContent = 'Nothing published yet';
      return;
    }
    paintAll();
  }

  /* ---------- the buttons ---------- */

  $('copyReportButton').addEventListener('click', function () {
    copyToClipboard(Analytics.toText(rows, { weekday: Analytics.bestWeekday(rows) }), function () {
      toast('The report is copied as text');
    });
  });

  /* ---------- go ---------- */

  paintReport();

});
