/* ============================================================
   ReachPilot AI — the numbers on the performance page (Stage 7)
   ------------------------------------------------------------
   There is no server here, so no platform can tell us how a post
   really did. This file makes the numbers up instead.

   The trick: the numbers come from the post's own id. The same
   post always gets the same likes and the same comments, so the
   page looks the same every time you open it. Nothing jumps
   around, and nothing is sent anywhere.

   This file has no drawing in it, so it can be tested on its own.
   ============================================================ */

var Analytics = (function () {

  /* ---------- the made up people ---------- */

  var AUTHORS = [
    'Priya S.', 'Tom R.', 'Aisha K.', 'Marco D.', 'Lena B.',
    'Sam W.', 'Nina P.', 'Owen T.', 'Grace L.', 'Daniel M.',
    'Hannah V.', 'Yusuf A.', 'Clara N.', 'Ben H.'
  ];

  /* Comments that ask something. These are the ones that need an
     answer, so they start as "waiting". */
  var QUESTIONS = [
    'How do I start with this?',
    'What does it cost?',
    'Do you work with {audience}?',
    'Is this part of {offer}?',
    'Can you say more about the second point?',
    'Where do I sign up?',
    'How long does it take to see a change?',
    'Do you have space for one more client?'
  ];

  /* Kind words. These do not need an answer, so they start as
     "answered". */
  var PRAISE = [
    'This is exactly what I needed today. Thank you.',
    'Saving this one.',
    'So true. I see this every week.',
    'Great post — shared it with my team.',
    'I needed to read this.',
    'This explains what I could never put into words.',
    'More posts like this please.',
    'Sent this to a friend who needs it.'
  ];

  /* Ideas for another post. They wait for an answer too. */
  var IDEAS = [
    'Would love a post about the first week.',
    'Could you write about what to do when it goes wrong?',
    'Can you do one on pricing?',
    'Please write about how to keep going when it is slow.'
  ];

  var WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                     'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* How much bigger the numbers are on each platform. */
  var PLATFORM_WEIGHT = {
    facebook: 1.0,
    linkedin: 0.6,
    instagram: 1.35,
    x: 0.5,
    tiktok: 1.6,
    youtube: 0.75
  };

  /* ---------- small helpers ---------- */

  function hash(text) {
    var h = 2166136261;
    var words = String(text || '');
    for (var i = 0; i < words.length; i++) {
      h = h ^ words.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h >>> 0;
  }

  /* A steady "random" number between 0 and 1, from a seed and a
     slot number. Same seed and slot, same number, always.
     The whole 32 bit number is used, so the small choices below
     do not fall into a pattern. */
  function rand(seed, slot) {
    return hash(String(seed) + '#' + slot) / 4294967296;
  }

  function between(seed, slot, low, high) {
    return low + rand(seed, slot) * (high - low);
  }

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function toKey(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function fromKey(key) {
    var parts = String(key || '').split('-');
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function todayKey() { return toKey(new Date()); }

  function addDays(key, days) {
    var date = fromKey(key);
    date.setDate(date.getDate() + Number(days || 0));
    return toKey(date);
  }

  /* "2026-12-05" becomes "Fri 5 Dec" */
  function dayLabel(key) {
    var date = fromKey(key);
    if (isNaN(date.getTime())) { return String(key || ''); }
    return WEEKDAY_SHORT[date.getDay()] + ' ' + date.getDate() + ' ' + MONTH_SHORT[date.getMonth()];
  }

  function longDayLabel(key) {
    var date = fromKey(key);
    if (isNaN(date.getTime())) { return String(key || ''); }
    return WEEKDAY[date.getDay()] + ' ' + date.getDate() + ' ' + MONTH_SHORT[date.getMonth()];
  }

  function weekdayOf(key) {
    var date = fromKey(key);
    return isNaN(date.getTime()) ? 0 : date.getDay();
  }

  /* 1,250 — a comma every three digits. */
  function number(value) {
    var n = Math.round(Number(value) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* 1,250 becomes 1.2K, for a tight space. */
  function compact(value) {
    var n = Math.round(Number(value) || 0);
    if (n >= 1000000) { return (Math.round(n / 100000) / 10) + 'M'; }
    if (n >= 10000) { return Math.round(n / 1000) + 'K'; }
    return number(n);
  }

  function percent(value) {
    return (Math.round(Number(value) * 10) / 10) + '%';
  }

  /* ---------- the numbers for one post ---------- */

  function numbersFor(workspaceId, entry) {
    var seed = String(workspaceId) + '|' + entry.postId + '|' + entry.platform;
    var weight = PLATFORM_WEIGHT[entry.platform] || 1;

    var likes = Math.round(between(seed, 1, 18, 260) * weight);
    var comments = clamp(Math.round(likes * between(seed, 2, 0.02, 0.11)), 0, 9);
    var shares = Math.round(likes * between(seed, 3, 0.01, 0.06));
    var saves = Math.round(likes * between(seed, 4, 0.02, 0.12));
    var reach = Math.round(likes * between(seed, 5, 5, 12));
    var clicks = Math.round(likes * between(seed, 6, 0.04, 0.14));

    return {
      likes: likes,
      comments: comments,
      shares: shares,
      saves: saves,
      reach: reach,
      clicks: clicks
    };
  }

  /* ---------- the made up comments on one post ---------- */

  function fillTemplate(text, context) {
    var out = String(text);
    var slots = ['audience', 'offer', 'business'];
    var missing = false;
    var used = false;

    slots.forEach(function (slot) {
      var value = context && context[slot] ? String(context[slot]) : '';
      if (out.indexOf('{' + slot + '}') !== -1) {
        if (!value) { missing = true; } else { used = true; }
      }
      out = out.split('{' + slot + '}').join(value);
    });

    return { text: missing ? '' : out, personal: used };
  }

  /* Pick a line for one comment. When the business profile gives us
     a word to use — the audience, or the name of the offer — the
     lines that use it are picked about half the time, so the
     comments feel like they are about this business. */
  function pickTemplate(list, seed, slot, context) {
    var usable = [];
    var personal = [];

    list.forEach(function (text) {
      var filled = fillTemplate(text, context);
      if (!filled.text) { return; }
      usable.push(filled.text);
      if (filled.personal) { personal.push(filled.text); }
    });

    if (!usable.length) { return ''; }
    var pool = (personal.length && rand(seed, slot + '|pick') < 0.5) ? personal : usable;
    return pool[Math.floor(rand(seed, slot + '|n') * pool.length)];
  }

  function kindFor(seed, index) {
    /* The first comment is usually a question, so there is almost
       always something waiting for an answer. */
    if (index === 0) {
      return rand(seed, 'first') < 0.78 ? 'question' : 'praise';
    }
    var r = rand(seed, 'kind' + index);
    if (r < 0.45) { return 'question'; }
    if (r < 0.8) { return 'praise'; }
    return 'idea';
  }

  function timeOfComment(entry, index, seed) {
    var base = entry.postedAt ? new Date(entry.postedAt).getTime() : fromKey(entry.date).getTime();
    if (isNaN(base)) { base = Date.now(); }
    var hours = between(seed, 'hour' + index, 0.5, 40);
    return new Date(base + Math.round(hours * 3600000)).toISOString();
  }

  function threadFor(workspaceId, entry, context) {
    var numbers = entry.numbers || numbersFor(workspaceId, entry);
    var seed = String(workspaceId) + '|' + entry.postId;
    var out = [];

    for (var i = 0; i < numbers.comments; i++) {
      var kind = kindFor(seed, i);
      var list = kind === 'question' ? QUESTIONS : kind === 'praise' ? PRAISE : IDEAS;
      var text = pickTemplate(list, seed, 'text' + i, context);
      if (!text) {
        kind = 'praise';
        text = pickTemplate(PRAISE, seed, 'text' + i, context);
      }

      out.push({
        id: 'cm_' + hash(seed + '|' + i).toString(16) + '_' + i,
        postId: entry.postId,
        platform: entry.platform,
        date: entry.date,
        author: AUTHORS[Math.floor(rand(seed, 'who' + i) * AUTHORS.length)],
        text: text,
        kind: kind,
        at: timeOfComment(entry, i, seed),
        /* Kind words are already answered. Questions and ideas are
           not — those are the ones waiting. */
        status: kind === 'praise' ? 'answered' : 'waiting',
        reply: '',
        answeredAt: kind === 'praise' ? timeOfComment(entry, i + 1, seed) : null,
        demo: true
      });
    }

    return out;
  }

  /* ---------- building the whole page of numbers ---------- */

  /* input = {
       workspaceId: 'ws_…',
       entries: [ { postId, packId, platform, date, postedAt, title, angle, packName } ],
       overrides: { commentId: { status, reply, at } },
       context: { audience, offer, business }
     } */
  function build(input) {
    var data = input || {};
    var workspaceId = data.workspaceId || '';
    var context = data.context || {};
    var overrides = data.overrides || {};

    var rows = (data.entries || []).map(function (entry) {
      var row = {
        postId: entry.postId,
        packId: entry.packId,
        packName: entry.packName || 'Content pack',
        platform: entry.platform,
        date: entry.date,
        postedAt: entry.postedAt || null,
        title: entry.title || 'A post',
        angle: entry.angle || ''
      };
      row.numbers = numbersFor(workspaceId, row);
      row.comments = mergeOverrides(threadFor(workspaceId, row, context), overrides);
      return row;
    });

    rows.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    return rows;
  }

  /* What the person did by hand — an answer typed in, or a comment
     marked as answered — sits on top of the made up comments. */
  function mergeOverrides(comments, overrides) {
    return comments.map(function (comment) {
      var change = overrides ? overrides[comment.id] : null;
      if (!change) { return comment; }
      var out = {};
      Object.keys(comment).forEach(function (key) { out[key] = comment[key]; });
      out.status = change.status || comment.status;
      out.reply = change.reply || '';
      out.answeredAt = change.at || comment.answeredAt;
      out.mine = true;
      return out;
    });
  }

  /* ---------- adding the numbers up ---------- */

  function emptyTotals() {
    return { posts: 0, likes: 0, comments: 0, shares: 0, saves: 0, reach: 0,
      clicks: 0, waiting: 0, answered: 0, engagement: 0 };
  }

  function totals(rows) {
    var out = emptyTotals();
    (rows || []).forEach(function (row) {
      out.posts += 1;
      out.likes += row.numbers.likes;
      out.comments += row.numbers.comments;
      out.shares += row.numbers.shares;
      out.saves += row.numbers.saves;
      out.reach += row.numbers.reach;
      out.clicks += row.numbers.clicks;
      row.comments.forEach(function (comment) {
        if (comment.status === 'waiting') { out.waiting += 1; } else { out.answered += 1; }
      });
    });
    out.engagement = out.reach ? (out.likes + out.comments + out.shares) / out.reach * 100 : 0;
    return out;
  }

  function byPlatform(rows) {
    var seen = {};
    var out = [];

    (rows || []).forEach(function (row) {
      var found = seen[row.platform];
      if (!found) {
        found = seen[row.platform] = {
          platform: row.platform, posts: 0, likes: 0, comments: 0,
          shares: 0, saves: 0, reach: 0, waiting: 0, best: null
        };
        out.push(found);
      }
      found.posts += 1;
      found.likes += row.numbers.likes;
      found.comments += row.numbers.comments;
      found.shares += row.numbers.shares;
      found.saves += row.numbers.saves;
      found.reach += row.numbers.reach;
      row.comments.forEach(function (comment) {
        if (comment.status === 'waiting') { found.waiting += 1; }
      });
      if (!found.best || row.numbers.likes > found.best.numbers.likes) { found.best = row; }
    });

    out.forEach(function (item) {
      item.likesEach = item.posts ? Math.round(item.likes / item.posts) : 0;
    });

    /* Biggest first: the bars share one baseline, so the eye can
       compare them. */
    out.sort(function (a, b) {
      return b.posts - a.posts || b.likes - a.likes ||
        String(a.platform).localeCompare(String(b.platform));
    });
    return out;
  }

  function byDay(rows) {
    var seen = {};
    var out = [];

    (rows || []).forEach(function (row) {
      var found = seen[row.date];
      if (!found) {
        found = seen[row.date] = { date: row.date, posts: 0, likes: 0, comments: 0, shares: 0 };
        out.push(found);
      }
      found.posts += 1;
      found.likes += row.numbers.likes;
      found.comments += row.numbers.comments;
      found.shares += row.numbers.shares;
    });

    out.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    return out;
  }

  /* The last N days, ending today. Days with nothing posted are
     kept, so the chart shows real time and not just busy days. */
  function lastDays(rows, count, endKey) {
    var days = Math.max(1, Number(count) || 14);
    var end = endKey || todayKey();
    var map = {};
    byDay(rows).forEach(function (day) { map[day.date] = day; });

    var out = [];
    for (var i = days - 1; i >= 0; i--) {
      var key = addDays(end, -i);
      out.push(map[key] || { date: key, posts: 0, likes: 0, comments: 0, shares: 0 });
    }
    return out;
  }

  function byWeekday(rows) {
    var out = WEEKDAY.map(function (name, index) {
      return { weekday: index, name: name, short: WEEKDAY_SHORT[index],
        posts: 0, likes: 0, comments: 0, average: 0 };
    });

    (rows || []).forEach(function (row) {
      var slot = out[weekdayOf(row.date)];
      slot.posts += 1;
      slot.likes += row.numbers.likes;
      slot.comments += row.numbers.comments;
    });

    out.forEach(function (slot) {
      slot.average = slot.posts ? Math.round(slot.likes / slot.posts) : 0;
    });
    return out;
  }

  /* The day of the week that does best on average. Only days with
     at least one post can win. */
  function bestWeekday(rows) {
    var list = byWeekday(rows).filter(function (slot) { return slot.posts > 0; });
    if (!list.length) { return null; }
    list.sort(function (a, b) {
      return b.average - a.average || b.likes - a.likes || a.weekday - b.weekday;
    });
    return list[0];
  }

  function bestPost(rows) {
    if (!rows || !rows.length) { return null; }
    var best = rows[0];
    rows.forEach(function (row) {
      if (row.numbers.likes > best.numbers.likes) { best = row; }
    });
    return best;
  }

  function busiestDay(rows) {
    var days = byDay(rows).filter(function (day) { return day.posts > 0; });
    if (!days.length) { return null; }
    days.sort(function (a, b) {
      return b.likes - a.likes || String(a.date).localeCompare(String(b.date));
    });
    return days[0];
  }

  /* Every comment that is still waiting for an answer, newest
     first, with the post it belongs to. */
  function waiting(rows) {
    var out = [];
    (rows || []).forEach(function (row) {
      row.comments.forEach(function (comment) {
        if (comment.status !== 'waiting') { return; }
        out.push({
          comment: comment,
          postId: row.postId,
          platform: row.platform,
          date: row.date,
          title: row.title,
          packName: row.packName
        });
      });
    });

    out.sort(function (a, b) {
      return String(b.comment.at).localeCompare(String(a.comment.at));
    });
    return out;
  }

  function waitingCount(rows) { return waiting(rows).length; }

  /* ---------- changing a comment by hand ---------- */

  function setStatus(overrides, commentId, status, reply, when) {
    var out = {};
    Object.keys(overrides || {}).forEach(function (key) { out[key] = overrides[key]; });
    if (!commentId) { return out; }

    out[commentId] = {
      status: status === 'answered' ? 'answered' : 'waiting',
      reply: String(reply || ''),
      at: status === 'answered'
        ? (typeof when === 'string' && when ? when : new Date().toISOString())
        : null
    };
    return out;
  }

  function isAnswered(overrides, commentId) {
    var found = overrides ? overrides[commentId] : null;
    return !!(found && found.status === 'answered');
  }

  /* ---------- everything as plain words ---------- */

  function toText(rows, options) {
    var opts = options || {};
    var sum = totals(rows);
    var platforms = byPlatform(rows);
    var lines = ['Performance overview — ReachPilot AI (demo)', ''];

    if (!rows || !rows.length) {
      lines.push('Nothing has been posted yet.');
      lines.push('');
      lines.push('These numbers are made up by the browser. They are not');
      lines.push('real likes or real comments from any platform.');
      return lines.join('\n');
    }

    lines.push('Posts published: ' + sum.posts);
    lines.push('Likes: ' + number(sum.likes));
    lines.push('Comments: ' + number(sum.comments) + ' (' + sum.waiting + ' waiting for an answer)');
    lines.push('Shares: ' + number(sum.shares) + '   Saves: ' + number(sum.saves));
    lines.push('Reach: ' + number(sum.reach) + '   Engagement: ' + percent(sum.engagement));
    lines.push('');

    lines.push('By platform');
    platforms.forEach(function (item) {
      lines.push('  ' + item.platform + ': ' + item.posts +
        (item.posts === 1 ? ' post' : ' posts') + ', ' + number(item.likes) + ' likes, ' +
        number(item.comments) + ' comments');
    });
    lines.push('');

    if (opts.weekday) {
      lines.push('Best day of the week: ' + opts.weekday.name +
        ' (' + number(opts.weekday.average) + ' likes on average)');
      lines.push('');
    }

    lines.push('Every published post');
    rows.forEach(function (row) {
      lines.push('  ' + dayLabel(row.date) + ' · ' + row.platform + ' · ' +
        number(row.numbers.likes) + ' likes · ' + number(row.numbers.comments) +
        ' comments · ' + row.title);
    });
    lines.push('');

    lines.push('These numbers are made up by the browser. They are not real');
    lines.push('likes or real comments from any platform.');
    return lines.join('\n');
  }

  return {
    build: build,
    mergeOverrides: mergeOverrides,
    numbersFor: numbersFor,
    threadFor: threadFor,
    totals: totals,
    emptyTotals: emptyTotals,
    byPlatform: byPlatform,
    byDay: byDay,
    lastDays: lastDays,
    byWeekday: byWeekday,
    bestWeekday: bestWeekday,
    bestPost: bestPost,
    busiestDay: busiestDay,
    waiting: waiting,
    waitingCount: waitingCount,
    setStatus: setStatus,
    isAnswered: isAnswered,
    toText: toText,
    number: number,
    compact: compact,
    percent: percent,
    dayLabel: dayLabel,
    longDayLabel: longDayLabel,
    weekdayOf: weekdayOf,
    todayKey: todayKey,
    toKey: toKey,
    addDays: addDays,
    fromKey: fromKey,
    weekdays: function () { return WEEKDAY.slice(); },
    weekdaysShort: function () { return WEEKDAY_SHORT.slice(); }
  };
})();
