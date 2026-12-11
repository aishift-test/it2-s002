/* ============================================================
   ReachPilot AI — the connected accounts page (Stage 6)
   ------------------------------------------------------------
   This file joins the rules in js/connections.js to the buttons
   and the drawing on connections.html.

   It is a demo. Nothing is really connected and nothing is sent
   anywhere. When somebody presses "Connect", this file shows a
   pretend sign-in window, waits a moment, and then saves a made
   up account in this browser.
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
  function platformIcon(platform) {
    var span = el('span', 'plat-mark');
    span.setAttribute('aria-hidden', 'true');
    span.style.background = platform.colour;
    span.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      platform.icon + '</svg>';
    return span;
  }

  function badge(text, kind) {
    var node = el('span', 'badge' + (kind ? ' ' + kind : ''), text);
    return node;
  }

  /* ---------- what we are working with ---------- */

  var profile = Business.current();
  var businessName = (profile && profile.answers && profile.answers.business_name) ||
    workspace.name || 'Your business';

  var record = Store.connectionOfWorkspace(workspace.id);
  if (!record) {
    record = Store.addConnection(Connections.blank(workspace.id));
  }

  var busy = false;          /* true while the pretend sign-in is running */
  var timers = [];           /* so closing the popup stops the waiting */
  var popupPlatform = null;  /* which platform the popup is about */

  function save() {
    record.updatedAt = new Date().toISOString();
    Store.updateConnection(record);
  }

  function later(fn, ms) {
    var id = window.setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function stopTimers() {
    timers.forEach(function (id) { window.clearTimeout(id); });
    timers = [];
  }

  /* How many posts does this workspace have for that platform? */
  function postsFor(platformKey) {
    if (!platformKey) { return 0; }
    var total = 0;
    Store.contentsOfWorkspace(workspace.id).forEach(function (pack) {
      (pack.posts || []).forEach(function (post) {
        if (post.platform === platformKey) { total++; }
      });
    });
    return total;
  }

  function accountLine(account) {
    return Connections.platformName(account.platform) + ' · ' + account.name;
  }

  /* ============================================================
     Drawing the page
     ============================================================ */

  function paintSummary() {
    var info = Connections.summary(record);
    var box = $('connSummary');
    clear(box);

    var big = el('div', 'conn-count');
    big.appendChild(el('strong', null, String(info.connected)));
    big.appendChild(el('span', null, ' of ' + info.total + ' platforms connected'));
    box.appendChild(big);

    var row = el('div', 'conn-summary-row');
    Connections.platforms().forEach(function (platform) {
      var on = Connections.isConnected(record, platform.key);
      var chip = el('span', 'conn-chip' + (on ? ' is-on' : ''));
      var dot = el('i', 'dot');
      dot.style.background = on ? platform.colour : '';
      chip.appendChild(dot);
      chip.appendChild(document.createTextNode(platform.short));
      row.appendChild(chip);
    });
    box.appendChild(row);

    if (info.connected) {
      box.appendChild(el('p', 'conn-fine',
        'Together they show ' + info.followersLabel + ' followers. Those numbers are made up.'));
    }

    $('pageSub').textContent = info.connected
      ? info.connected + ' of ' + info.total + ' connected · ' + businessName
      : 'Nothing connected yet';

    var next = Connections.nextPlatform(record);
    var nextButton = $('connectNextButton');
    nextButton.textContent = next ? 'Connect ' + next.name : 'Connect an account';
    $('resetButton').hidden = info.connected === 0;
    $('profileNote').hidden = !!(profile && profile.answers && profile.answers.business_name);
  }

  function paintPostsLine(platform) {
    var line = el('p', 'plat-posts');
    if (!platform.posts) {
      line.className = 'plat-posts is-quiet';
      line.textContent = 'The post writer covers Facebook and LinkedIn. ' +
        'This platform is here for the demo.';
      return line;
    }

    var count = postsFor(platform.posts);
    if (count) {
      line.textContent = count + (count === 1 ? ' post is' : ' posts are') +
        ' ready for ' + platform.short + '. ';
      var link = el('a', null, 'Open my posts');
      link.href = 'content.html';
      line.appendChild(link);
    } else {
      line.className = 'plat-posts is-quiet';
      line.textContent = 'No posts written for ' + platform.short + ' yet. ';
      var write = el('a', null, 'Write my posts');
      write.href = 'content.html';
      line.appendChild(write);
    }
    return line;
  }

  function paintPlatform(platform) {
    var account = Connections.accountFor(record, platform.key);
    var card = el('article', 'plat-card' + (account ? ' is-connected' : ''));
    card.setAttribute('data-platform', platform.key);
    card.style.setProperty('--plat', platform.colour);

    var head = el('div', 'plat-card-head');
    head.appendChild(platformIcon(platform));

    var text = el('div', 'plat-card-text');
    text.appendChild(el('h3', null, platform.name));
    text.appendChild(el('p', 'plat-blurb', platform.blurb));
    head.appendChild(text);

    head.appendChild(account
      ? badge('Connected', 'is-live')
      : badge('Not connected'));
    card.appendChild(head);

    var body = el('div', 'plat-body');

    if (!account) {
      body.appendChild(el('p', 'conn-asks-label', 'This demo would ask for'));
      var asks = el('ul', 'conn-scopes');
      platform.asks.forEach(function (ask) { asks.appendChild(el('li', null, ask)); });
      body.appendChild(asks);

      body.appendChild(paintPostsLine(platform));

      var connect = button('btn btn-primary btn-sm', 'Connect ' + platform.short, 'connect');
      connect.addEventListener('click', function () { openConnect(platform.key); });
      var tools = el('div', 'plat-tools');
      tools.appendChild(connect);
      body.appendChild(tools);
    } else {
      var who = el('div', 'plat-account');
      var avatar = el('span', 'avatar plat-avatar', Auth.initials(businessName));
      avatar.style.background = platform.colour;
      who.appendChild(avatar);
      var whoText = el('div', 'plat-who');
      whoText.appendChild(el('p', 'plat-name', account.name));
      whoText.appendChild(el('p', 'plat-handle mono', account.handle));
      who.appendChild(whoText);
      body.appendChild(who);

      var rows = el('dl', 'rows plat-rows');
      var pairs = [
        ['Followers', Connections.followerLabel(account.followers) + ' (made up)'],
        ['Connected', Connections.joinedLabel(account.connectedAt)],
        ['Last check', Connections.timeAgo(account.lastChecked)],
        ['Checks run', String(account.checks || 0)]
      ];
      pairs.forEach(function (pair) {
        var row = el('div', 'row');
        row.appendChild(el('dt', null, pair[0]));
        row.appendChild(el('dd', null, pair[1]));
        rows.appendChild(row);
      });
      body.appendChild(rows);

      body.appendChild(paintPostsLine(platform));

      var tools2 = el('div', 'plat-tools');

      var check = button('btn btn-quiet btn-sm', 'Run a demo check', 'check');
      check.addEventListener('click', function () { runCheck(platform.key, check); });
      tools2.appendChild(check);

      var copy = button('btn btn-quiet btn-sm', 'Copy the details', 'copy');
      copy.addEventListener('click', function () {
        copyToClipboard(accountLine(account) + '\n' + account.handle + '\n' +
          Connections.followerLabel(account.followers) + ' followers (made up)\n' +
          'This is a demo connection.', function () {
          toast(Connections.platformShort(platform.key) + ' details copied');
        });
      });
      tools2.appendChild(copy);

      var drop = button('btn btn-danger btn-sm', 'Disconnect', 'disconnect');
      drop.addEventListener('click', function () { disconnect(platform.key); });
      tools2.appendChild(drop);

      body.appendChild(tools2);
    }

    card.appendChild(body);
    return card;
  }

  function paintGrid() {
    var grid = $('platGrid');
    clear(grid);
    Connections.platforms().forEach(function (platform) {
      grid.appendChild(paintPlatform(platform));
    });

    var info = Connections.summary(record);
    $('platSub').textContent = info.full
      ? 'All six platforms are connected. This is a demo, so none of them are real.'
      : 'Connect the ones you use. ' + info.missingNames.length +
        ' left to try: ' + info.missingNames.join(', ') + '.';

    var status = $('platBadge');
    status.textContent = info.connected + ' of ' + info.total;
    status.className = 'badge ' + (info.connected ? 'is-live' : '');
  }

  function paintLog() {
    var list = $('connLog');
    clear(list);

    var entries = Connections.logOf(record);
    if (!entries.length) {
      list.appendChild(el('li', 'conn-log-empty', 'Nothing has happened here yet.'));
      return;
    }

    entries.forEach(function (entry) {
      var item = el('li', 'conn-log-item');
      item.appendChild(el('span', 'conn-log-dot'));
      var text = el('div', 'conn-log-text');
      text.appendChild(el('p', null, entry.text));
      text.appendChild(el('p', 'conn-log-time', Connections.timeAgo(entry.at)));
      item.appendChild(text);
      list.appendChild(item);
    });
  }

  function paintAll() {
    paintSummary();
    paintGrid();
    paintLog();
  }

  /* ============================================================
     The pretend sign-in window
     ============================================================ */

  function openConnect(platformKey) {
    if (busy) { return; }
    var platform = Connections.findPlatform(platformKey);
    if (!platform) { return; }

    popupPlatform = platformKey;

    $('connUrl').textContent = 'demo-connect.reachpilot.app/' + platform.key + '/authorise';

    var mark = $('connMark');
    mark.style.background = platform.colour;
    mark.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      platform.icon + '</svg>';

    $('connTitle').textContent = 'Connect your ' + platform.name;
    $('connIntro').textContent = 'ReachPilot AI is asking to use your ' + platform.name +
      '. In a real product you would sign in to ' + platform.short +
      ' here. In this demo the window is only a picture.';

    var scopes = $('connScopes');
    clear(scopes);
    platform.asks.forEach(function (ask) { scopes.appendChild(el('li', null, ask)); });

    $('connAccount').textContent = 'You would be connected as “' +
      Connections.demoPageName(platform.key, businessName) + '” — that name is made up from ' +
      'your business name.';
    $('connGo').textContent = 'Continue as ' + Connections.shortName(businessName);

    showStep('connAsk');
    $('connectPop').hidden = false;
    document.body.classList.add('is-locked');
    $('connGo').focus();
  }

  function showStep(which) {
    ['connAsk', 'connWork', 'connDone'].forEach(function (id) {
      $(id).hidden = id !== which;
    });
  }

  function closeConnect() {
    if (busy) { return; }
    stopTimers();
    $('connectPop').hidden = true;
    document.body.classList.remove('is-locked');
    popupPlatform = null;
  }

  /* The three lines that appear while it pretends to work. */
  function runConnectSteps(platform) {
    var list = $('connSteps');
    clear(list);

    var lines = [
      'Opening the demo window for ' + platform.short + '…',
      'Asking for permission…',
      'Saving the account in this browser…'
    ];

    lines.forEach(function (line, index) {
      later(function () {
        var item = el('li', 'is-on');
        item.appendChild(el('span', 'conn-step-tick', '✓'));
        item.appendChild(document.createTextNode(line));
        list.appendChild(item);
      }, 260 + index * 420);
    });

    later(function () {
      var account = Connections.connect(record, platform.key, { businessName: businessName });
      save();
      busy = false;

      var ring = $('connRing');
      ring.classList.remove('is-on');
      void ring.offsetWidth;
      ring.classList.add('is-on');

      $('connDoneTitle').textContent = 'Connected!';
      $('connDoneText').textContent = platform.name + ' is connected as ' + account.name +
        '. It is saved in this browser only.';
      showStep('connDone');
      paintAll();
    }, 260 + lines.length * 420 + 340);
  }

  $('connGo').addEventListener('click', function () {
    var platform = Connections.findPlatform(popupPlatform);
    if (!platform || busy) { return; }
    busy = true;
    $('connWorkTitle').textContent = 'Connecting to ' + platform.short + '…';
    showStep('connWork');
    runConnectSteps(platform);
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-conn="close"]'), function (node) {
    node.addEventListener('click', closeConnect);
  });

  $('connUndo').addEventListener('click', function () {
    var platformKey = popupPlatform;
    closeConnect();
    if (platformKey) { disconnect(platformKey); }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !$('connectPop').hidden) { closeConnect(); }
  });

  /* ============================================================
     The small actions
     ============================================================ */

  function runCheck(platformKey, node) {
    var platform = Connections.findPlatform(platformKey);
    if (!platform || node.disabled) { return; }

    node.disabled = true;
    node.textContent = 'Checking…';

    later(function () {
      var ready = postsFor(platform.posts);
      Connections.checkUp(record, platformKey, null, ready);
      save();
      node.disabled = false;
      node.textContent = 'Run a demo check';
      paintAll();
      toast(platform.short + ' checked — ' + (ready
        ? ready + (ready === 1 ? ' post is' : ' posts are') + ' ready to publish'
        : 'nothing waiting yet'));
    }, 700);
  }

  function disconnect(platformKey) {
    var platform = Connections.findPlatform(platformKey);
    if (!platform) { return; }
    if (!window.confirm('Disconnect ' + platform.name +
      '? This only removes the demo account from this browser.')) { return; }

    Connections.disconnect(record, platformKey, null);
    save();
    paintAll();
    toast(platform.short + ' disconnected');
  }

  $('connectNextButton').addEventListener('click', function () {
    var next = Connections.nextPlatform(record);
    if (next) { openConnect(next.key); }
    else { toast('All six platforms are connected'); }
  });

  $('copyAccountsButton').addEventListener('click', function () {
    copyToClipboard(Connections.toText(record), function () {
      toast('Your accounts copied as text');
    });
  });

  $('clearLogButton').addEventListener('click', function () {
    if (!Connections.logOf(record).length) { toast('Nothing to clear'); return; }
    if (!window.confirm('Clear the list of demo activity? Your connected accounts stay.')) { return; }
    record.log = [];
    save();
    paintLog();
    toast('The demo activity list is empty');
  });

  $('resetButton').addEventListener('click', function () {
    if (!window.confirm('Disconnect every demo account? Your posts and your calendar are not touched.')) {
      return;
    }
    record.accounts = [];
    Connections.addLog(record, 'Disconnected every demo account');
    save();
    paintAll();
    toast('All demo accounts disconnected');
  });

  /* ---------- go ---------- */

  paintAll();

  /* The first time somebody lands here, say what this page is. */
  if (!Connections.accounts(record).length) {
    window.setTimeout(function () {
      toast('Pick a platform and press Connect to try the demo');
    }, 700);
  }

});
