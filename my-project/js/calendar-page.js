/* ============================================================
   ReachPilot AI — the content calendar page (Stage 5)
   ------------------------------------------------------------
   This file joins the calendar rules in js/calendar.js to the
   buttons and the drawing on calendar.html.

   There are three views:
     setupView     — no calendar yet, pick your three days
     calendarView  — the reminder, the week, the month, the day
     the popup     — the tick, once a post is really published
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

  /* ---------- what we are working with ---------- */

  var profile = Business.current();
  var calendar = Store.calendarOfWorkspace(workspace.id);
  var chosenDays = calendar ? calendar.days.slice() : [1, 3, 5];
  var today = Calendar.todayKey();
  var view = (function () {
    var d = Calendar.fromKey(today);
    return { year: d.getFullYear(), month: d.getMonth() };
  })();
  var selected = today;
  var lastTicked = null;
  var showSettings = false;

  /* All the posts this workspace has, ready for the calendar. */
  function allPosts() {
    var out = [];
    Store.contentsOfWorkspace(workspace.id).forEach(function (pack) {
      (pack.posts || []).forEach(function (post) {
        out.push({
          packId: pack.id,
          packName: pack.name || 'Content pack',
          postId: post.id,
          platform: post.platform,
          angle: post.angle,
          title: post.hook || post.title || 'A post',
          used: post.status === 'used'
        });
      });
    });
    return out;
  }

  function postFor(entry) {
    var pack = Store.findContent(entry.packId);
    if (!pack) { return null; }
    var found = (pack.posts || []).filter(function (p) { return p.id === entry.postId; });
    return found.length ? found[0] : null;
  }

  function packNameOf(id) {
    var pack = Store.findContent(id);
    return pack ? (pack.name || 'Content pack') : 'a pack that is gone';
  }

  function saveCalendar() {
    if (!calendar) { return; }
    calendar.days = Calendar.sortDays(calendar.days);
    calendar.weekly = calendar.days.length;
    calendar.updatedAt = new Date().toISOString();
    Store.updateCalendar(calendar);
  }

  function postsLeft() {
    var posts = allPosts();
    return posts.filter(function (p) {
      if (p.used) { return false; }
      return !Calendar.entryFor(calendar, p.packId, p.postId);
    });
  }

  /* ============================================================
     The day chips (used in two places, so it takes a container)
     ============================================================ */

  function paintDayChips(container, hint) {
    clear(container);
    var names = Calendar.DAY_SHORT;

    for (var i = 0; i < 7; i++) {
      var day = (i + Calendar.WEEK_START) % 7;   /* start the row on Monday */
      (function (day) {
        var on = chosenDays.indexOf(day) !== -1;
        var chip = el('button', 'chip' + (on ? ' is-on' : ''), names[day]);
        chip.type = 'button';
        chip.setAttribute('data-day', String(day));
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
        chip.addEventListener('click', function () {
          var at = chosenDays.indexOf(day);
          if (at === -1) { chosenDays.push(day); } else { chosenDays.splice(at, 1); }
          chosenDays = Calendar.sortDays(chosenDays);
          paintAllChips();
        });
        container.appendChild(chip);
      })(day);
    }

    if (hint) {
      var count = chosenDays.length;
      if (!count) {
        hint.textContent = 'Pick the days you want to post on. Three days a week works well.';
        hint.className = 'hint is-warn';
      } else if (count === 3) {
        hint.textContent = 'Three days a week — ' + Calendar.daysLabel(chosenDays) + '. Good.';
        hint.className = 'hint is-good';
      } else {
        hint.textContent = count + ' day' + (count === 1 ? '' : 's') + ' a week — ' +
          Calendar.daysLabel(chosenDays) + '. Three is the usual.';
        hint.className = 'hint is-warn';
      }
    }
  }

  /* The chips are only a choice until "Save my days" is pressed,
     so this paints them and nothing else. */
  function paintAllChips() {
    paintDayChips($('dayChips'), $('dayHint'));
    paintDayChips($('dayChipsEdit'), $('dayHintEdit'));
    paintPresets();
  }

  function paintPresets() {
    var box = $('presetChips');
    clear(box);
    Calendar.PRESETS.forEach(function (preset) {
      var same = preset.days.join(',') === Calendar.sortDays(chosenDays).join(',');
      var chip = el('button', 'chip' + (same ? ' is-on' : ''), preset.title);
      chip.type = 'button';
      chip.setAttribute('data-preset', preset.key);
      chip.setAttribute('aria-pressed', same ? 'true' : 'false');
      chip.addEventListener('click', function () {
        chosenDays = preset.days.slice();
        paintAllChips();
      });
      box.appendChild(chip);
    });
  }

  /* ============================================================
     View 1 — setting the calendar up
     ============================================================ */

  function paintSetup() {
    $('setupView').hidden = false;
    $('calendarView').hidden = true;
    paintAllChips();
    $('noPostsNote').hidden = allPosts().length > 0;
    $('pageSub').textContent = 'Three posts a week, planned for you';
  }

  /* ============================================================
     The reminder at the top
     ============================================================ */

  function paintReminder() {
    var card = $('remindCard');
    var info = Calendar.reminder(calendar, today);
    var actions = $('remindActions');
    clear(actions);

    var title = $('remindTitle');
    var text = $('remindText');
    var mark = $('remindMark');

    mark.classList.remove('is-done', 'is-late');

    if (info.kind === 'today') {
      title.textContent = info.due.length === 1
        ? 'Today is a posting day. One post is waiting.'
        : 'Today is a posting day. ' + info.due.length + ' posts are waiting.';
      text.textContent = info.due[0].title;
      actions.appendChild(button('btn btn-primary btn-sm', 'Mark it as posted', 'tick-first'));
      if (info.due.length > 1) {
        actions.appendChild(button('btn btn-quiet btn-sm', 'See all of today', 'see-today'));
      }
    } else if (info.kind === 'late') {
      mark.classList.add('is-late');
      title.textContent = info.late.length === 1
        ? 'One post from earlier is still waiting'
        : info.late.length + ' posts from earlier are still waiting';
      text.textContent = Calendar.label(info.late[0].date) + ' · ' + info.late[0].title;
      actions.appendChild(button('btn btn-primary btn-sm', 'Mark the first one posted', 'tick-first'));
      actions.appendChild(button('btn btn-quiet btn-sm', 'See that day', 'see-late'));
    } else if (info.kind === 'next') {
      mark.classList.add('is-done');
      title.textContent = 'You are all clear today';
      text.textContent = 'The next post goes out ' +
        Calendar.distanceLabel(info.next.date, today) + ', on ' +
        Calendar.longLabel(info.next.date) + '.';
      actions.appendChild(button('btn btn-quiet btn-sm', 'See that day', 'see-next'));
    } else {
      mark.classList.add('is-done');
      title.textContent = 'You are all clear';
      text.textContent = 'Everything planned has been posted. Fill the calendar again for more.';
      actions.appendChild(button('btn btn-quiet btn-sm', 'Fill my calendar', 'fill'));
    }

    card.hidden = false;
  }

  /* ============================================================
     The week strip
     ============================================================ */

  function paintWeek() {
    var strip = $('weekStrip');
    clear(strip);

    var week = Calendar.weekOf(today);
    var planned = 0, done = 0;

    week.forEach(function (cell) {
      var entries = Calendar.entriesOn(calendar, cell.key);
      var posting = calendar.days.indexOf(cell.weekday) !== -1;
      var items = entries.length;

      planned += items;
      done += entries.filter(function (e) { return e.posted; }).length;

      var box = el('button', 'week-day');
      box.type = 'button';
      box.setAttribute('data-date', cell.key);
      if (cell.key === today) { box.className += ' is-today'; }
      if (posting) { box.className += ' is-posting'; }
      if (items && entries.every(function (e) { return e.posted; })) {
        box.className += ' is-done';
      }
      box.appendChild(el('span', 'week-name', Calendar.dayShort(cell.weekday).slice(0, 3)));
      box.appendChild(el('span', 'week-num', String(cell.day)));

      var marks = el('span', 'week-marks');
      if (!items) {
        marks.appendChild(el('span', 'week-none', posting ? '·' : ''));
      } else {
        entries.slice(0, 3).forEach(function (e) {
          marks.appendChild(el('i', 'dot' + (e.posted ? ' is-posted' : '')));
        });
      }
      box.appendChild(marks);

      box.addEventListener('click', function () {
        selected = cell.key;
        paintMonth();
        paintDay();
        scrollToDay();
      });

      strip.appendChild(box);
    });

    var first = Calendar.label(week[0].key);
    var last = Calendar.label(week[6].key);
    $('weekSub').textContent = first + ' to ' + last + ' · ' +
      Calendar.daysLabel(calendar.days);

    var badge = $('streakBadge');
    var run = Calendar.streak(calendar, today);
    if (run >= 2) {
      badge.textContent = run + ' in a row';
      badge.className = 'badge is-live';
    } else {
      badge.textContent = done + ' of ' + planned + ' done';
      badge.className = 'badge' + (planned && done === planned ? ' is-live' : '');
    }
  }

  /* ============================================================
     The month
     ============================================================ */

  function paintMonth() {
    var title = Calendar.monthName(view.month) + ' ' + view.year;
    $('monthTitle').textContent = title;

    /* the day names across the top */
    var head = $('monthHead');
    clear(head);
    for (var i = 0; i < 7; i++) {
      var weekday = (i + Calendar.WEEK_START) % 7;
      var name = el('span', 'month-head-day', Calendar.dayShort(weekday));
      if (weekday === 0 || weekday === 6) { name.className += ' is-weekend'; }
      head.appendChild(name);
    }

    var grid = $('monthGrid');
    clear(grid);

    var cells = Calendar.monthCells(view.year, view.month);
    var planned = 0, posted = 0;

    cells.forEach(function (cell) {
      var entries = Calendar.entriesOn(calendar, cell.key);
      var posting = calendar.days.indexOf(cell.weekday) !== -1;
      if (cell.inMonth) {
        planned += entries.length;
        posted += entries.filter(function (e) { return e.posted; }).length;
      }

      var box = el('button', 'cal-cell');
      box.type = 'button';
      box.setAttribute('data-date', cell.key);
      if (!cell.inMonth) { box.className += ' is-out'; }
      if (cell.isWeekend) { box.className += ' is-weekend'; }
      if (posting) { box.className += ' is-posting'; }
      if (cell.key === today) { box.className += ' is-today'; }
      if (cell.key === selected) { box.className += ' is-picked'; }
      if (entries.length) { box.className += ' has-posts'; }
      if (entries.length && entries.every(function (e) { return e.posted; })) {
        box.className += ' is-done';
      }

      box.appendChild(el('span', 'cal-num', String(cell.day)));

      var dots = el('span', 'cal-dots');
      entries.slice(0, 3).forEach(function (e) {
        var late = !e.posted && e.date < today;
        dots.appendChild(el('i', 'dot' + (e.posted ? ' is-posted' : (late ? ' is-late' : ''))));
      });
      box.appendChild(dots);

      box.setAttribute('aria-label', Calendar.longLabel(cell.key) +
        (entries.length ? ', ' + entries.length + ' post' + (entries.length === 1 ? '' : 's') : '') +
        (posting ? ', a posting day' : ''));

      box.addEventListener('click', function () {
        selected = cell.key;
        paintMonth();
        paintDay();
        scrollToDay();
      });

      grid.appendChild(box);
    });

    $('monthSub').textContent = planned
      ? planned + ' post' + (planned === 1 ? '' : 's') + ' planned this month · ' +
        posted + ' posted'
      : 'Nothing planned this month yet.';
  }

  /* ============================================================
     The day you picked
     ============================================================ */

  function entryRow(entry) {
    var item = el('div', 'day-item');
    item.setAttribute('data-entry', entry.id);

    var head = el('div', 'day-item-head');
    head.appendChild(el('span', 'plat is-' + entry.platform,
      Calendar.platformTitle(entry.platform)));
    if (entry.angle) {
      head.appendChild(el('span', 'angle-tag', String(entry.angle).toUpperCase()));
    }
    if (entry.posted) {
      head.appendChild(el('span', 'tag is-used', 'Posted'));
    } else if (entry.date < today) {
      head.appendChild(el('span', 'tag is-late', 'Missed'));
    }
    head.appendChild(el('span', 'day-item-pack', packNameOf(entry.packId)));
    item.appendChild(head);

    var post = postFor(entry);
    if (!post) {
      item.appendChild(el('p', 'muted small',
        'The post this was planned from has gone. Remove it, or add another one.'));
    } else {
      var everyLine = Content.postLines(post);
      var lines = el('div', 'day-lines');
      everyLine.forEach(function (line, i) {
        var cls = 'post-line';
        if (i === 0) { cls += ' post-hook'; }
        if (i === everyLine.length - 1) { cls += ' post-ask'; }
        lines.appendChild(el('p', cls, line));
      });
      item.appendChild(lines);

      var tags = el('p', 'post-hashtags', (post.hashtags || []).join(' '));
      if (!post.hashtags || !post.hashtags.length) { tags.hidden = true; }
      item.appendChild(tags);
    }

    var tools = el('div', 'day-item-tools');
    if (entry.posted) {
      tools.appendChild(button('btn btn-quiet btn-sm', 'Posted ✓', 'undo'));
    } else {
      tools.appendChild(button('btn btn-primary btn-sm', 'Mark as posted', 'tick'));
    }
    if (post) {
      tools.appendChild(button('btn btn-quiet btn-sm', 'Copy the post', 'copy'));
    }
    tools.appendChild(button('btn btn-quiet btn-sm', 'Remove from the plan', 'remove'));
    item.appendChild(tools);

    return item;
  }

  function paintDay() {
    var entries = Calendar.entriesOn(calendar, selected);
    var posting = calendar.days.indexOf(Calendar.fromKey(selected).getDay()) !== -1;

    $('dayTitle').textContent = Calendar.relativeLabel(selected, today) === Calendar.label(selected)
      ? Calendar.longLabel(selected)
      : Calendar.relativeLabel(selected, today) + ' · ' + Calendar.longLabel(selected);
    $('daySub').textContent = posting
      ? 'A posting day. ' + (entries.length
          ? entries.length + ' post' + (entries.length === 1 ? '' : 's') + ' planned.'
          : 'Nothing planned for this day yet.')
      : 'Not one of your posting days. You can still add a post here.';

    var badge = $('dayBadge');
    if (!entries.length) {
      badge.textContent = 'Empty';
      badge.className = 'badge';
    } else if (entries.every(function (e) { return e.posted; })) {
      badge.textContent = 'All posted';
      badge.className = 'badge is-live';
    } else if (selected < today) {
      badge.textContent = 'Missed';
      badge.className = 'badge is-warn';
    } else if (selected === today) {
      badge.textContent = 'Due today';
      badge.className = 'badge is-warn';
    } else {
      badge.textContent = 'Coming up';
      badge.className = 'badge';
    }

    var list = $('dayList');
    clear(list);
    if (!entries.length) {
      var empty = el('div', 'placeholder');
      empty.appendChild(el('p', 'empty-title', 'Nothing on this day'));
      empty.appendChild(el('p', '', 'Pick another day, or add a post below.'));
      list.appendChild(empty);
    } else {
      entries.forEach(function (entry) { list.appendChild(entryRow(entry)); });
    }

    paintAdd();
  }

  function paintAdd() {
    var box = $('dayAdd');
    var select = $('addSelect');
    var left = postsLeft();

    clear(select);

    if (!left.length) {
      box.hidden = true;
      return;
    }
    box.hidden = false;

    left.forEach(function (p) {
      var option = el('option', null,
        p.packName + ' · ' + Calendar.platformTitle(p.platform) + ' — ' + p.title);
      option.value = p.packId + '::' + p.postId;
      select.appendChild(option);
    });

    $('addHint').textContent = left.length + ' post' + (left.length === 1 ? '' : 's') +
      ' not planned yet.';
  }

  function scrollToDay() {
    var card = $('dayCard');
    if (card && card.scrollIntoView) { card.scrollIntoView({ block: 'start' }); }
  }

  /* ============================================================
     View 2 — the calendar
     ============================================================ */

  function paintCalendar() {
    $('setupView').hidden = true;
    $('calendarView').hidden = false;

    if (!calendar.days.length) { calendar.days = chosenDays.slice(); }

    $('pageSub').textContent = Calendar.daysLabel(calendar.days) +
      ' · ' + Calendar.counts(calendar, today).planned + ' posts planned';

    $('settingsCard').hidden = !showSettings;

    paintReminder();
    paintWeek();
    paintPlanNote();
    paintMonth();
    paintDay();
    paintAllChips();
    paintNotify();
  }

  /* How far ahead the calendar is planned, and what is still free. */
  function paintPlanNote() {
    var note = $('planNote');
    var left = postsLeft().length;

    if (!calendar.entries.length) {
      note.textContent = 'Nothing is planned yet. Press "Fill my calendar".';
      return;
    }
    if (left) {
      note.textContent = left + ' post' + (left === 1 ? ' is' : 's are') +
        ' not on the calendar yet. Press "Fill my calendar" to add ' +
        (left === 1 ? 'it' : 'them') + '.';
      return;
    }

    var latest = calendar.entries.reduce(function (max, e) {
      return e.date > max ? e.date : max;
    }, today);
    var weeks = Math.max(1, Math.round(
      (Calendar.fromKey(latest) - Calendar.fromKey(today)) / (7 * 86400000)));

    note.textContent = 'Every post you have written is planned, about ' + weeks +
      ' week' + (weeks === 1 ? '' : 's') + ' ahead. Write more posts to plan further.';
  }

  function paintAll() {
    if (calendar) { paintCalendar(); } else { paintSetup(); }
  }

  /* ============================================================
     Doing things
     ============================================================ */

  function startCalendar() {
    if (!chosenDays.length) { toast('Pick at least one day first.'); return; }
    calendar = Calendar.blank(workspace.id);
    calendar.days = Calendar.sortDays(chosenDays);
    calendar.weekly = calendar.days.length;
    Store.addCalendar(calendar);
    fillCalendar(true);
    paintAll();
    window.scrollTo(0, 0);
    toast('Your calendar is ready — ' + Calendar.daysLabel(calendar.days) + '.');
  }

  function fillCalendar(quiet) {
    var plan = Calendar.autoPlan(allPosts(), calendar, {
      from: today, weeks: 4, days: calendar.days
    });

    if (!plan.added.length) {
      if (!quiet) {
        toast(Calendar.counts(calendar, today).planned
          ? 'The next four weeks are already full.'
          : 'Write some posts first, then fill the calendar.');
      }
      return;
    }

    calendar.entries = calendar.entries.concat(plan.added);
    saveCalendar();

    if (!quiet) {
      toast(plan.added.length + ' post' + (plan.added.length === 1 ? '' : 's') +
        ' planned. ' + (plan.left
          ? plan.left + ' more are waiting — fill again for the next weeks.'
          : 'That is every post you have written.'));
    }
  }

  /* Mark a post as really published. This is the whole point of
     the calendar, so it also ticks the post on the Stage 4 page. */
  /* Give the post in the pack the same "used" mark the Stage 4 page
     shows, so the two pages always agree. */
  function setPostUsed(packId, postId, used) {
    var pack = Store.findContent(packId);
    if (!pack) { return null; }
    var post = (pack.posts || []).filter(function (p) { return p.id === postId; })[0];
    if (!post) { return null; }
    post.status = used ? 'used' : 'new';
    pack.updatedAt = new Date().toISOString();
    Store.updateContent(pack);
    return post;
  }

  function markPosted(entry, quietPopup) {
    var post = postFor(entry);
    entry.wasUsed = !!(post && post.status === 'used');
    entry.posted = true;
    entry.postedAt = new Date().toISOString();
    saveCalendar();
    if (post) { setPostUsed(entry.packId, entry.postId, true); }

    lastTicked = entry.id;
    paintCalendar();
    if (!quietPopup) { showDone(entry); }
  }

  function undoPosted(entry) {
    entry.posted = false;
    entry.postedAt = null;
    saveCalendar();
    /* only take the mark off if the calendar put it there */
    if (entry.wasUsed === false) { setPostUsed(entry.packId, entry.postId, false); }

    hideDone();
    paintCalendar();
    toast('The tick is off again.');
  }

  function removeEntry(entry) {
    calendar.entries = calendar.entries.filter(function (e) { return e.id !== entry.id; });
    saveCalendar();
    paintCalendar();
    toast('Taken off the calendar.');
  }

  function firstWaiting() {
    var info = Calendar.reminder(calendar, today);
    if (info.due.length) { return info.due[0]; }
    if (info.late.length) { return info.late[0]; }
    return null;
  }

  /* ============================================================
     The popup with the tick
     ============================================================ */

  function showDone(entry) {
    $('doneText').textContent = Calendar.platformTitle(entry.platform) + ' · ' +
      Calendar.longLabel(entry.date) + ' · ' + entry.title;

    var week = Calendar.weekOf(today).map(function (c) { return c.key; });
    var inWeek = calendar.entries.filter(function (e) { return week.indexOf(e.date) !== -1; });
    var done = inWeek.filter(function (e) { return e.posted; }).length;
    var run = Calendar.streak(calendar, today);

    var left = Calendar.counts(calendar, today).left;
    var line = inWeek.length
      ? done + ' of ' + inWeek.length + ' done this week'
      : 'Well done';
    if (run >= 2) { line += ' · ' + run + ' posting days in a row'; }
    line += left
      ? '. ' + left + ' more planned.'
      : '. Nothing left to post — time to write more.';

    $('doneCount').textContent = line;

    var pop = $('donePop');
    pop.hidden = false;
    document.body.classList.add('is-locked');

    /* restart the drawing of the tick every time */
    var ring = document.querySelector('.done-ring');
    ring.classList.remove('is-on');
    /* eslint-disable no-unused-expressions */
    void ring.offsetWidth;
    ring.classList.add('is-on');

    window.setTimeout(function () { $('doneClose').focus(); }, 30);
  }

  function hideDone() {
    $('donePop').hidden = true;
    document.body.classList.remove('is-locked');
  }

  /* ============================================================
     Browser reminders (only if the browser allows them)
     ============================================================ */

  function notifySupported() {
    return typeof window.Notification === 'function';
  }

  function paintNotify() {
    var btn = $('notifyButton');
    var line = $('notifyLine');
    if (!notifySupported()) { btn.hidden = true; line.hidden = true; return; }

    if (window.Notification.permission === 'granted') {
      btn.hidden = true;
      line.hidden = false;
      line.textContent = 'Browser reminders are on. While this page is open, ' +
        'the browser will tell you when a post is due.';
    } else if (window.Notification.permission === 'denied') {
      btn.hidden = true;
      line.hidden = false;
      line.textContent = 'This browser is not allowing reminders. ' +
        'The reminder on this page will still show.';
    } else {
      btn.hidden = false;
      line.hidden = true;
    }
  }

  function maybeNotify() {
    if (!notifySupported() || window.Notification.permission !== 'granted') { return; }
    var info = Calendar.reminder(calendar, today);
    if (!info.due.length) { return; }

    var key = 'reachpilot.notified.' + today + '.' + workspace.id;
    if (window.localStorage.getItem(key)) { return; }
    window.localStorage.setItem(key, '1');

    try {
      new window.Notification('Time to post', {
        body: info.due[0].title + ' — for ' +
          Calendar.platformTitle(info.due[0].platform) + '. Open ReachPilot to tick it off.'
      });
    } catch (e) { /* some browsers say no; the page reminder is still there */ }
  }

  /* ============================================================
     Clicks
     ============================================================ */

  $('startButton').addEventListener('click', startCalendar);

  $('fillButton').addEventListener('click', function () {
    fillCalendar(false);
    paintCalendar();
  });

  $('copyPlanButton').addEventListener('click', function () {
    copyToClipboard(Calendar.toText(calendar), function () {
      toast('The plan is copied.');
    });
  });

  $('settingsButton').addEventListener('click', function () {
    showSettings = !showSettings;
    $('settingsCard').hidden = !showSettings;
    if (showSettings) { $('settingsCard').scrollIntoView({ block: 'start' }); }
  });

  $('closeSettings').addEventListener('click', function () {
    showSettings = false;
    $('settingsCard').hidden = true;
  });

  $('saveDaysButton').addEventListener('click', function () {
    if (!chosenDays.length) { toast('Pick at least one day.'); return; }
    calendar.days = Calendar.sortDays(chosenDays);
    calendar.weekly = calendar.days.length;
    saveCalendar();
    showSettings = false;
    paintCalendar();
    toast('Saved. You post on ' + Calendar.daysLabel(calendar.days) + '.');
  });

  $('clearButton').addEventListener('click', function () {
    if (!window.confirm('Take every post off the calendar? The posts themselves stay in Lead generation.')) {
      return;
    }
    calendar.entries = [];
    saveCalendar();
    paintCalendar();
    toast('The calendar is clear.');
  });

  $('notifyButton').addEventListener('click', function () {
    if (!notifySupported()) { return; }
    var answer = window.Notification.requestPermission();
    function after(result) {
      paintNotify();
      toast(result === 'granted'
        ? 'Browser reminders are on.'
        : 'This browser did not allow reminders. The reminder on this page still works.');
    }
    if (answer && answer.then) { answer.then(after, function () { after('denied'); }); }
    else { /* older browsers call back instead */ }
  });

  $('prevMonth').addEventListener('click', function () {
    view = Calendar.addMonths(view.year, view.month, -1);
    paintMonth();
  });
  $('nextMonth').addEventListener('click', function () {
    view = Calendar.addMonths(view.year, view.month, 1);
    paintMonth();
  });
  $('todayMonth').addEventListener('click', function () {
    var d = Calendar.fromKey(today);
    view = { year: d.getFullYear(), month: d.getMonth() };
    selected = today;
    paintMonth();
    paintDay();
  });

  $('addButton').addEventListener('click', function () {
    var value = $('addSelect').value;
    if (!value) { return; }
    var parts = value.split('::');
    var packId = parts[0], postId = parts[1];
    var post = null;
    var pack = Store.findContent(packId);
    if (pack) {
      post = (pack.posts || []).filter(function (p) { return p.id === postId; })[0] || null;
    }
    if (!post) { toast('That post has gone.'); return; }

    calendar.entries.push({
      id: Store.uid('ce'),
      date: selected,
      platform: post.platform,
      angle: post.angle,
      title: post.hook || '',
      packId: packId,
      packName: pack.name || 'Content pack',
      postId: postId,
      posted: false,
      postedAt: null,
      addedAt: new Date().toISOString()
    });
    saveCalendar();
    paintCalendar();
    toast('Added to ' + Calendar.label(selected) + '.');
  });

  /* every button inside a day item */
  $('dayList').addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest('[data-do]') : null;
    if (!btn) { return; }
    var item = btn.closest('.day-item');
    if (!item) { return; }
    var id = item.getAttribute('data-entry');
    var found = calendar.entries.filter(function (e) { return e.id === id; });
    if (!found.length) { return; }
    var entry = found[0];
    var what = btn.getAttribute('data-do');

    if (what === 'tick') { markPosted(entry, false); }
    else if (what === 'undo') { undoPosted(entry); }
    else if (what === 'remove') { removeEntry(entry); }
    else if (what === 'copy') {
      var post = postFor(entry);
      if (!post) { toast('That post has gone.'); return; }
      copyToClipboard(Content.toPostText(post), function () {
        toast('The post is copied — paste it into ' +
          Calendar.platformTitle(entry.platform) + '.');
      });
    }
  });

  /* the buttons in the reminder */
  $('remindActions').addEventListener('click', function (event) {
    var btn = event.target.closest ? event.target.closest('[data-do]') : null;
    if (!btn) { return; }
    var what = btn.getAttribute('data-do');
    var info = Calendar.reminder(calendar, today);

    if (what === 'tick-first') {
      var entry = firstWaiting();
      if (entry) { markPosted(entry, false); }
    } else if (what === 'see-today') {
      selected = today;
      paintMonth(); paintDay(); scrollToDay();
    } else if (what === 'see-late') {
      selected = info.late[0].date;
      view = (function (d) { return { year: d.getFullYear(), month: d.getMonth() }; })(
        Calendar.fromKey(selected));
      paintMonth(); paintDay(); scrollToDay();
    } else if (what === 'see-next') {
      selected = info.next.date;
      view = (function (d) { return { year: d.getFullYear(), month: d.getMonth() }; })(
        Calendar.fromKey(selected));
      paintMonth(); paintDay(); scrollToDay();
    } else if (what === 'fill') {
      fillCalendar(false);
      paintCalendar();
    }
  });

  /* the popup */
  $('doneClose').addEventListener('click', hideDone);
  $('doneUndo').addEventListener('click', function () {
    var found = calendar.entries.filter(function (e) { return e.id === lastTicked; });
    if (found.length) { undoPosted(found[0]); } else { hideDone(); }
  });
  $('donePop').addEventListener('click', function (event) {
    var node = event.target.closest ? event.target.closest('[data-done]') : null;
    if (node) { hideDone(); }
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !$('donePop').hidden) { hideDone(); }
  });

  /* ============================================================
     Starting it all up
     ============================================================ */

  if (!profile || Business.isBlank(profile.answers)) {
    $('noProfile').hidden = false;
    $('pageSub').textContent = 'Loading…';
    return;
  }

  paintAll();
  maybeNotify();
});
