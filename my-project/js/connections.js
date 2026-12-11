/* ============================================================
   ReachPilot AI — the connected accounts rules (Stage 6)
   ------------------------------------------------------------
   This file knows two things:

     1. the list of social platforms this demo can "connect" to
     2. the small amount of maths for a demo connection

   There is no server here, so nothing is really connected. When
   somebody presses "Connect", this file makes a pretend account:
   a page name, a handle, and a made up number of followers. The
   numbers never change, so the page looks the same every time.

   This file has no drawing in it at all, so it can be tested on
   its own.
   ============================================================ */

var Connections = (function () {

  /* ---------- the platforms ---------- */

  /* "posts" is the Stage 4 name for the same platform, when there
     is one. It lets the page say "you have 3 posts ready". */
  var PLATFORMS = [
    {
      key: 'facebook',
      name: 'Facebook Page',
      short: 'Facebook',
      kind: 'Page',
      posts: 'facebook',
      colour: '#1877f2',
      handle: 'your page name',
      blurb: 'Still the best place for local customers to find you.',
      asks: ['See the name and the picture of your Page',
             'See the list of Pages you manage',
             'Publish posts to your Page'],
      icon: '<path fill="currentColor" stroke="none" d="M13.6 21v-7.4h2.5l.4-2.9h-2.9V8.8c0-.8.2-1.4 1.4-1.4h1.5V4.8c-.3 0-1.2-.1-2.2-.1-2.2 0-3.8 1.4-3.8 3.9v2.1H8v2.9h2.5V21z"/>'
    },
    {
      key: 'linkedin',
      name: 'LinkedIn Page',
      short: 'LinkedIn',
      kind: 'Page',
      posts: 'linkedin',
      colour: '#0a66c2',
      handle: 'your company page',
      blurb: 'Where business clients check that you are the real thing.',
      asks: ['See your name, photo and headline',
             'See the company pages you run',
             'Publish posts as your company page'],
      icon: '<path fill="currentColor" stroke="none" d="M4.6 9.1h3V20h-3zM6.1 4.4a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM10 9.1h2.9v1.5h.1a3.2 3.2 0 0 1 2.8-1.6c3 0 3.3 1.9 3.3 4.3V20h-3v-5.8c0-1.4-.4-2.3-1.6-2.3-1.1 0-1.7.7-1.9 1.4-.1.2-.1.6-.1.9V20h-3z"/>'
    },
    {
      key: 'instagram',
      name: 'Instagram',
      short: 'Instagram',
      kind: 'Profile',
      posts: null,
      colour: '#d6336c',
      handle: 'your @name',
      blurb: 'Short, bright posts that show the work behind the business.',
      asks: ['See your username and profile picture',
             'See the photos you have posted',
             'Publish photos and captions for you'],
      icon: '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5"/><circle cx="12" cy="12" r="3.7"/><path d="M16.9 7.1h.01"/>'
    },
    {
      key: 'x',
      name: 'X (Twitter)',
      short: 'X',
      kind: 'Account',
      posts: null,
      colour: '#14171c',
      handle: 'your @handle',
      blurb: 'Quick thoughts. Good for reaching people in your niche.',
      asks: ['See your username and profile picture',
             'Read your recent posts',
             'Post and reply for you'],
      icon: '<path fill="currentColor" stroke="none" d="M4.2 4h3.5l4.3 5.8L16.8 4h3.4l-6.2 7.5L20.5 20h-3.5l-4.6-6.2L7 20H3.6l6.5-7.8z"/>'
    },
    {
      key: 'tiktok',
      name: 'TikTok',
      short: 'TikTok',
      kind: 'Account',
      posts: null,
      colour: '#111318',
      handle: 'your @name',
      blurb: 'Short videos. The fastest way to be seen right now.',
      asks: ['See your username and profile picture',
             'See your videos and their numbers',
             'Upload videos for you'],
      icon: '<path fill="currentColor" stroke="none" d="M13.4 3.4h2.7a5.3 5.3 0 0 0 4.3 4.3v2.7a8 8 0 0 1-4.3-1.4v5.7a5.9 5.9 0 1 1-5.9-5.9c.3 0 .6 0 .9.1v2.8a3.1 3.1 0 1 0 2.3 3z"/>'
    },
    {
      key: 'youtube',
      name: 'YouTube',
      short: 'YouTube',
      kind: 'Channel',
      posts: null,
      colour: '#d92b2b',
      handle: 'your channel',
      blurb: 'Longer videos that answer the questions you hear every week.',
      asks: ['See your channel name and picture',
             'See your videos and their numbers',
             'Upload videos to your channel'],
      icon: '<rect x="2.6" y="5.6" width="18.8" height="12.8" rx="4"/><path d="M10.4 9.5 15.2 12l-4.8 2.5z"/>'
    }
  ];

  /* ---------- small helpers ---------- */

  /* Is this a real date? Checked this way, and not with
     "instanceof", so it still works when the page runs in a
     different part of the browser. */
  function isDate(value) {
    return !!value &&
      Object.prototype.toString.call(value) === '[object Date]' &&
      !isNaN(value.getTime());
  }

  function nowIso(when) {
    if (isDate(when)) { return when.toISOString(); }
    if (typeof when === 'string' && when) { return when; }
    return new Date().toISOString();
  }

  /* A number that always comes out the same for the same words. */
  function hash(text) {
    var h = 2166136261;
    var words = String(text || '');
    for (var i = 0; i < words.length; i++) {
      h = h ^ words.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h >>> 0;
  }

  /* "Stone Coaching" becomes "stonecoaching" */
  function slug(text) {
    var clean = String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 22);
    return clean || 'yourbusiness';
  }

  /* A short, friendly name for the business. */
  function shortName(text) {
    var clean = String(text || '').trim().replace(/\s+/g, ' ');
    if (!clean) { return 'Your business'; }
    return clean.length > 26 ? clean.slice(0, 25).trim() + '…' : clean;
  }

  /* ---------- the platform list ---------- */

  function platforms() { return PLATFORMS.slice(); }

  function platformKeys() {
    return PLATFORMS.map(function (p) { return p.key; });
  }

  function findPlatform(key) {
    var found = PLATFORMS.filter(function (p) { return p.key === key; });
    return found.length ? found[0] : null;
  }

  function platformName(key) {
    var platform = findPlatform(key);
    return platform ? platform.name : 'That platform';
  }

  function platformShort(key) {
    var platform = findPlatform(key);
    return platform ? platform.short : 'Account';
  }

  /* ---------- one record for each workspace ---------- */

  function blank(workspaceId) {
    var stamp = new Date().toISOString();
    return {
      id: 'con_' + Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-4),
      workspaceId: workspaceId,
      accounts: [],
      log: [],
      createdAt: stamp,
      updatedAt: stamp
    };
  }

  function accounts(record) {
    return (record && Array.isArray(record.accounts)) ? record.accounts : [];
  }

  function accountFor(record, platformKey) {
    var found = accounts(record).filter(function (a) { return a.platform === platformKey; });
    return found.length ? found[0] : null;
  }

  function isConnected(record, platformKey) {
    return !!accountFor(record, platformKey);
  }

  /* ---------- the pretend account ---------- */

  /* The page name is built from the business name in Stage 2, so
     the demo feels like it belongs to this person. */
  function demoPageName(platformKey, businessName) {
    var platform = findPlatform(platformKey);
    var who = shortName(businessName);
    if (!platform) { return who; }
    if (platform.key === 'facebook' || platform.key === 'linkedin') {
      return who + (platform.key === 'linkedin' ? ' · Company' : '');
    }
    if (platform.key === 'instagram' || platform.key === 'tiktok' || platform.key === 'x') {
      return '@' + slug(businessName);
    }
    if (platform.key === 'youtube') { return who + ' · Channel'; }
    return who;
  }

  function demoHandle(platformKey, businessName) {
    var platform = findPlatform(platformKey);
    var handle = '@' + slug(businessName);
    if (platform && platform.key === 'facebook') { return '/' + slug(businessName); }
    if (platform && platform.key === 'linkedin') { return '/company/' + slug(businessName); }
    if (platform && platform.key === 'youtube') { return '/@' + slug(businessName); }
    return handle;
  }

  /* A made up follower count. It never changes for the same
     platform and the same business, so nothing jumps around. */
  function demoFollowers(platformKey, seed) {
    var platform = findPlatform(platformKey);
    var base = platform ? { facebook: 1800, linkedin: 900, instagram: 3400,
      x: 1200, tiktok: 5200, youtube: 1400 }[platform.key] || 1000 : 1000;
    var spread = 0.35 + (hash(platformKey + '|' + seed) % 1000) / 1000 * 2.4;
    var number = Math.round(base * spread);
    if (number > 500) { number = Math.round(number / 50) * 50; }
    else if (number > 100) { number = Math.round(number / 10) * 10; }
    return number;
  }

  function followerLabel(number) {
    var n = Number(number) || 0;
    if (n >= 1000000) { return (Math.round(n / 100000) / 10) + 'M'; }
    if (n >= 10000) { return (Math.round(n / 1000)) + 'K'; }
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ---------- the diary of what happened ---------- */

  function logOf(record) {
    return (record && Array.isArray(record.log)) ? record.log : [];
  }

  function addLog(record, text, when) {
    if (!record) { return; }
    if (!Array.isArray(record.log)) { record.log = []; }
    record.log.unshift({ at: nowIso(when), text: text });
    if (record.log.length > 8) { record.log = record.log.slice(0, 8); }
    record.updatedAt = nowIso(when);
  }

  /* ---------- connecting and disconnecting ---------- */

  function connect(record, platformKey, options) {
    var opts = options || {};
    var platform = findPlatform(platformKey);
    if (!record || !platform) { return null; }

    var already = accountFor(record, platformKey);
    if (already) { return already; }

    var businessName = opts.businessName || 'Your business';
    var when = nowIso(opts.when);

    var account = {
      id: 'acc_' + platformKey + '_' + hash(record.id + platformKey).toString(16).slice(0, 6),
      platform: platformKey,
      name: demoPageName(platformKey, businessName),
      handle: demoHandle(platformKey, businessName),
      kind: platform.kind,
      followers: demoFollowers(platformKey, record.workspaceId + businessName),
      connectedAt: when,
      lastChecked: when,
      checks: 0,
      demo: true
    };

    if (!Array.isArray(record.accounts)) { record.accounts = []; }
    record.accounts.push(account);
    addLog(record, 'Connected ' + platform.name + ' as ' + account.name, when);
    return account;
  }

  function disconnect(record, platformKey, when) {
    if (!record || !Array.isArray(record.accounts)) { return false; }
    var account = accountFor(record, platformKey);
    if (!account) { return false; }
    record.accounts = record.accounts.filter(function (a) { return a.platform !== platformKey; });
    addLog(record, 'Disconnected ' + platformName(platformKey), when);
    return true;
  }

  /* A pretend "check": it looks at how many posts are waiting for
     that platform and reports them. Nothing leaves the browser. */
  function checkUp(record, platformKey, when, readyCount) {
    var account = accountFor(record, platformKey);
    if (!account) { return null; }
    account.lastChecked = nowIso(when);
    account.checks = (Number(account.checks) || 0) + 1;
    var ready = Number(readyCount) || 0;
    addLog(record, platformName(platformKey) + ' checked — ' +
      (ready ? ready + (ready === 1 ? ' post' : ' posts') + ' ready to publish'
             : 'nothing waiting yet'), when);
    return account;
  }

  /* ---------- the state of the whole page ---------- */

  function summary(record) {
    var list = accounts(record);
    var keys = list.map(function (a) { return a.platform; });
    var missing = PLATFORMS.filter(function (p) { return keys.indexOf(p.key) === -1; });
    var followers = list.reduce(function (n, a) { return n + (Number(a.followers) || 0); }, 0);
    return {
      connected: list.length,
      total: PLATFORMS.length,
      names: list.map(function (a) { return platformShort(a.platform); }),
      missingKeys: missing.map(function (p) { return p.key; }),
      missingNames: missing.map(function (p) { return p.short; }),
      followers: followers,
      followersLabel: followerLabel(followers),
      full: list.length >= PLATFORMS.length
    };
  }

  /* Which platform should we suggest next? */
  function nextPlatform(record) {
    var missing = summary(record).missingKeys;
    return missing.length ? findPlatform(missing[0]) : null;
  }

  /* How long ago was that, in plain words? */
  function timeAgo(iso, now) {
    if (!iso) { return 'never'; }
    var then = new Date(iso).getTime();
    if (isNaN(then)) { return 'never'; }
    var nowMs = isDate(now) ? now.getTime()
      : (typeof now === 'string' && now ? new Date(now).getTime() : Date.now());
    if (isNaN(nowMs)) { nowMs = Date.now(); }

    var seconds = Math.max(0, Math.round((nowMs - then) / 1000));
    if (seconds < 60) { return 'just now'; }
    var minutes = Math.round(seconds / 60);
    if (minutes < 60) { return minutes + (minutes === 1 ? ' minute ago' : ' minutes ago'); }
    var hours = Math.round(minutes / 60);
    if (hours < 24) { return hours + (hours === 1 ? ' hour ago' : ' hours ago'); }
    var days = Math.round(hours / 24);
    if (days < 30) { return days + (days === 1 ? ' day ago' : ' days ago'); }
    var months = Math.round(days / 30);
    return months + (months === 1 ? ' month ago' : ' months ago');
  }

  function joinedLabel(iso) {
    if (!iso) { return '—'; }
    var date = new Date(iso);
    if (isNaN(date.getTime())) { return '—'; }
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /* Everything on the page as plain words, for the copy button. */
  function toText(record) {
    var list = accounts(record);
    var lines = ['Connected accounts — ReachPilot AI (demo)', ''];

    if (!list.length) {
      lines.push('Nothing is connected yet.');
    } else {
      list.forEach(function (a) {
        lines.push(platformName(a.platform));
        lines.push('  Name:      ' + a.name);
        lines.push('  Handle:    ' + a.handle);
        lines.push('  Followers: ' + followerLabel(a.followers) + ' (made up)');
        lines.push('  Connected: ' + joinedLabel(a.connectedAt));
        lines.push('');
      });
      lines.push('Connected: ' + list.length + ' of ' + PLATFORMS.length + ' platforms.');
    }

    lines.push('');
    lines.push('This is a demo. Nothing here is a real connection, and');
    lines.push('nothing is ever posted for you.');
    return lines.join('\n');
  }

  return {
    platforms: platforms,
    platformKeys: platformKeys,
    findPlatform: findPlatform,
    platformName: platformName,
    platformShort: platformShort,
    blank: blank,
    accounts: accounts,
    accountFor: accountFor,
    isConnected: isConnected,
    demoPageName: demoPageName,
    demoHandle: demoHandle,
    demoFollowers: demoFollowers,
    followerLabel: followerLabel,
    slug: slug,
    shortName: shortName,
    logOf: logOf,
    addLog: addLog,
    connect: connect,
    disconnect: disconnect,
    checkUp: checkUp,
    summary: summary,
    nextPlatform: nextPlatform,
    timeAgo: timeAgo,
    joinedLabel: joinedLabel,
    toText: toText
  };
})();
