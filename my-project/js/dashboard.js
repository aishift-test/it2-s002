/* ============================================================
   ReachPilot AI — the dashboard

   The page guard has already checked that someone is signed in.
   This file fills the page with that person's own details and
   their own private workspace.
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {

  var user = Auth.currentUser();
  var workspace = Auth.currentWorkspace();

  /* The guard should have sent a signed-out visitor away already.
     This is a second check, just in case. */
  if (!user) {
    window.location.replace('login.html');
    return;
  }

  /* ---------- small helpers ---------- */

  function $(id) { return document.getElementById(id); }

  function prettyDate(iso) {
    if (!iso) { return '—'; }
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric', month: 'long', day: 'numeric'
    });
  }

  function toast(message) {
    var box = $('toast');
    if (!box) { return; }
    box.textContent = message;
    box.classList.add('is-on');
    window.setTimeout(function () { box.classList.remove('is-on'); }, 2200);
  }

  /* ---------- fill in the person ---------- */

  var first = Auth.firstName(user.name);

  $('userName').textContent = user.name;
  $('userEmail').textContent = user.email;
  $('userInitials').textContent = Auth.initials(user.name);
  $('greeting').textContent = 'Welcome back, ' + first;
  $('accountName').textContent = user.name;
  $('accountEmail').textContent = user.email;
  $('accountSince').textContent = prettyDate(user.createdAt);
  $('accountInitials').textContent = Auth.initials(user.name);

  /* ---------- fill in the workspace ---------- */

  if (workspace) {
    $('workspaceName').textContent = workspace.name;
    $('workspaceBadge').textContent = workspace.name;
    $('workspaceId').textContent = workspace.id;
    $('workspacePlan').textContent = workspace.plan;
    $('workspaceCreated').textContent = prettyDate(workspace.createdAt);
    $('workspaceSeats').textContent = workspace.seats + ' (just you)';
    $('renameInput').value = workspace.name;

    document.title = workspace.name + ' · ReachPilot AI';

    /* A little welcome the first time, right after signing up. */
    var justJoined = window.localStorage.getItem('reachpilot.justJoined');
    if (justJoined) {
      window.localStorage.removeItem('reachpilot.justJoined');
      window.setTimeout(function () {
        toast('Your workspace "' + justJoined + '" is ready');
      }, 400);
    }
  }

  /* ---------- the business profile card (Stage 2) ---------- */

  function paintBusinessCard() {
    var profile = Business.current();
    var answers = profile ? profile.answers : Business.emptyAnswers();
    var steps = Business.stepCount();
    var percent = Business.percent(answers);

    $('businessFill').style.width = percent + '%';
    $('businessBar').setAttribute('aria-valuenow', String(percent));
    $('businessText').textContent = Business.countFilled(answers) + ' of ' +
      Business.totalFields() + ' answers filled · ' +
      Business.sectionsStarted(answers) + ' of ' + steps + ' steps started';

    var status = $('businessStatus');
    var line = $('businessLine');
    var action = $('businessAction');

    if (Business.isBlank(answers)) {
      status.textContent = 'Not started';
      status.className = 'badge';
      line.textContent = 'Answer eight short steps about your business.';
      action.textContent = 'Start onboarding';
      action.href = 'onboarding.html';
    } else if (profile.completed) {
      status.textContent = 'Complete';
      status.className = 'badge is-live';
      line.textContent = 'Your business details are saved. Open them any time to edit.';
      action.textContent = 'Open business profile';
      action.href = 'business.html';
    } else {
      status.textContent = 'Draft';
      status.className = 'badge';
      line.textContent = 'You left off on step ' + (profile.currentStep + 1) + ' of ' + steps + '.';
      action.textContent = 'Continue onboarding';
      action.href = 'onboarding.html';
    }
  }

  paintBusinessCard();

  /* ---------- the marketing strategy card (Stage 3) ---------- */

  function paintStrategyCard() {
    var workspace = Auth.currentWorkspace();
    var profile = Business.current();
    var ready = !!(profile && !Business.isBlank(profile.answers));

    var status = $('strategyStatus');
    var line = $('strategyLine');
    var text = $('strategyText');
    var action = $('strategyAction');

    if (!workspace) { return; }

    var list = Store.strategiesOfWorkspace(workspace.id).slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    if (!list.length) {
      status.textContent = 'Not built';
      status.className = 'badge';
      line.textContent = ready
        ? 'Your business profile is ready. Build your strategy from it.'
        : 'Answer the onboarding steps first, then build your strategy.';
      text.textContent = 'No strategy yet.';
      action.textContent = ready ? 'Build my strategy' : 'Start with your business profile';
      action.href = ready ? 'strategy.html' : 'onboarding.html';
      return;
    }

    var newest = list[0];
    var edited = Strategy.countEdited(newest);

    status.textContent = edited ? edited + ' edited' : 'Ready';
    status.className = 'badge ' + (edited ? 'is-warn' : 'is-live');
    line.textContent = list.length > 1
      ? 'You have ' + list.length + ' saved strategies. Newest: ' + newest.name + '.'
      : 'Built from your business profile. Open it to read, edit or rebuild.';
    text.textContent = 'Last saved ' +
      new Date(newest.updatedAt || newest.createdAt).toLocaleString([], {
        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
      });
    action.textContent = 'Open my strategy';
    action.href = 'strategy.html';
  }

  paintStrategyCard();

  /* ---------- the lead generation card (Stage 4) ---------- */

  function paintContentCard() {
    var workspace = Auth.currentWorkspace();
    if (!workspace) { return; }

    var profile = Business.current();
    var ready = !!(profile && !Business.isBlank(profile.answers));
    var strategies = Store.strategiesOfWorkspace(workspace.id);

    var status = $('contentStatus');
    var line = $('contentLine');
    var text = $('contentText');
    var action = $('contentAction');

    var packs = Store.contentsOfWorkspace(workspace.id).slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    if (!packs.length) {
      status.textContent = 'Nothing yet';
      status.className = 'badge';
      line.textContent = ready
        ? 'Posts for Facebook and LinkedIn, written from your profile.'
        : 'Answer the onboarding steps first, then write your posts.';
      text.textContent = 'No posts written yet.';
      action.textContent = ready ? 'Write my posts' : 'Start with your business profile';
      action.href = ready ? 'content.html' : 'onboarding.html';
      return;
    }

    var newest = packs[0];
    var posts = newest.posts || [];
    var facebook = posts.filter(function (p) { return p.platform === 'facebook'; }).length;
    var linkedin = posts.filter(function (p) { return p.platform === 'linkedin'; }).length;
    var used = posts.filter(function (p) { return p.status === 'used'; }).length;

    status.textContent = posts.length + (posts.length === 1 ? ' post' : ' posts');
    status.className = 'badge is-live';
    line.textContent = packs.length > 1
      ? 'You have ' + packs.length + ' packs. Newest: ' + newest.name + '.'
      : newest.name + ' is ready to publish.';
    text.textContent = facebook + ' for Facebook · ' + linkedin + ' for LinkedIn · ' +
      used + ' marked as used' + (strategies.length ? '' : ' · no strategy yet');
    action.textContent = 'Open my posts';
    action.href = 'content.html';
  }

  paintContentCard();

  /* ---------- the content calendar card (Stage 5) ---------- */

  function paintCalendarCard() {
    var workspace = Auth.currentWorkspace();
    if (!workspace) { return; }

    var status = $('calendarStatus');
    var line = $('calendarLine');
    var text = $('calendarText');
    var action = $('calendarAction');

    var packs = Store.contentsOfWorkspace(workspace.id);
    var posts = packs.reduce(function (n, p) {
      return n + ((p.posts || []).length || 0);
    }, 0);
    var hasPosts = posts > 0;

    var calendar = Store.calendarOfWorkspace(workspace.id);

    if (!calendar) {
      status.textContent = 'Not set up';
      status.className = 'badge';
      line.textContent = hasPosts
        ? 'Pick three days a week and the calendar plans your posts for you.'
        : 'Write your posts first, then plan them here.';
      text.textContent = 'No calendar yet.';
      action.textContent = hasPosts ? 'Set up my calendar' : 'Write my posts first';
      action.href = hasPosts ? 'calendar.html' : 'content.html';
      return;
    }

    var today = Calendar.todayKey();
    var counts = Calendar.counts(calendar, today);

    if (counts.due) {
      status.textContent = counts.due + ' to post today';
      status.className = 'badge is-warn';
      line.textContent = 'Today is one of your posting days.';
    } else if (counts.late) {
      status.textContent = counts.late + ' waiting';
      status.className = 'badge is-warn';
      line.textContent = 'You have posts from earlier that are still to publish.';
    } else if (counts.left) {
      status.textContent = 'All clear today';
      status.className = 'badge is-live';
      line.textContent = 'Your next post is on the way. Nothing to do today.';
    } else {
      status.textContent = 'All posted';
      status.className = 'badge is-live';
      line.textContent = 'Everything planned has been posted.';
    }

    var run = Calendar.streak(calendar, today);
    text.textContent = Calendar.daysLabel(calendar.days) + ' · ' +
      counts.posted + ' posted · ' + counts.left + ' to go' +
      (run >= 2 ? ' · ' + run + ' posting days in a row' : '');

    action.textContent = counts.due ? 'Post today’s content' : 'Open my calendar';
    action.href = 'calendar.html';

    /* A gentle nudge when they sign in on a posting day. */
    if (counts.due || counts.late) {
      window.setTimeout(function () {
        toast(counts.due
          ? 'It is a posting day — ' + counts.due +
            (counts.due === 1 ? ' post is' : ' posts are') + ' waiting for you'
          : counts.late + ' post' + (counts.late === 1 ? ' is' : 's are') +
            ' still waiting from earlier');
      }, 900);
    }
  }

  paintCalendarCard();

  /* ---------- the connected accounts card (Stage 6) ---------- */

  function paintConnectCard() {
    var workspace = Auth.currentWorkspace();
    if (!workspace) { return; }

    var status = $('connectStatus');
    var line = $('connectLine');
    var text = $('connectText');
    var action = $('connectAction');

    var record = Store.connectionOfWorkspace(workspace.id);
    var info = Connections.summary(record);

    if (!info.connected) {
      status.textContent = 'Nothing connected';
      status.className = 'badge';
      line.textContent = 'Connect the platforms you post on. This is a demo — nothing is really linked.';
      text.textContent = 'No accounts connected yet.';
      action.textContent = 'Connect my accounts';
      action.href = 'connections.html';
      return;
    }

    status.textContent = info.connected + ' of ' + info.total;
    status.className = 'badge ' + (info.full ? 'is-live' : 'is-warn');
    line.textContent = info.full
      ? 'All six platforms are connected. This is a demo, so none of them are real.'
      : 'Connect the rest whenever you like — ' + info.missingNames.length + ' left to try.';
    text.textContent = info.names.join(' · ') + ' · ' +
      info.followersLabel + ' followers in total (made up)';
    action.textContent = 'Open connected accounts';
    action.href = 'connections.html';
  }

  paintConnectCard();

  /* ---------- the performance card (Stage 7) ---------- */

  function paintInsightCard() {
    var workspace = Auth.currentWorkspace();
    if (!workspace) { return; }

    var status = $('insightStatus');
    var line = $('insightLine');
    var text = $('insightText');
    var action = $('insightAction');

    var calendar = Store.calendarOfWorkspace(workspace.id);
    var entries = [];
    ((calendar && calendar.entries) || []).forEach(function (entry) {
      if (!entry.posted) { return; }
      entries.push({
        postId: entry.postId, packId: entry.packId, packName: entry.packName,
        platform: entry.platform, date: entry.date, postedAt: entry.postedAt,
        title: entry.title, angle: entry.angle
      });
    });

    if (!entries.length) {
      status.textContent = 'Nothing posted';
      status.className = 'badge';
      line.textContent = 'Tick a post off in your calendar and its numbers show up here.';
      text.textContent = 'No post has been published yet.';
      action.textContent = 'Open my calendar';
      action.href = 'calendar.html';
      return;
    }

    var profile = Business.current();
    var answers = (profile && profile.answers) || {};
    var record = Store.insightOfWorkspace(workspace.id);
    var rows = Analytics.build({
      workspaceId: workspace.id,
      entries: entries,
      overrides: (record && record.overrides) || {},
      context: {
        business: String(answers.business_name || '').trim(),
        offer: String(answers.main_offer || '').trim(),
        audience: String(answers.niche || '').trim()
      }
    });

    var sum = Analytics.totals(rows);
    status.textContent = sum.posts + (sum.posts === 1 ? ' post' : ' posts');
    status.className = 'badge ' + (sum.waiting ? 'is-warn' : 'is-live');
    line.textContent = sum.waiting
      ? sum.waiting + (sum.waiting === 1 ? ' comment is' : ' comments are') +
        ' waiting for your answer.'
      : 'Every comment has an answer. These numbers are a demo.';
    text.textContent = Analytics.number(sum.likes) + ' likes · ' +
      Analytics.number(sum.comments) + ' comments · ' + Analytics.number(sum.shares) +
      ' shares · ' + Analytics.byPlatform(rows).length + ' platforms (made up)';
    action.textContent = 'See my numbers';
    action.href = 'overview.html';
  }

  paintInsightCard();

  /* A short hello when somebody chose "save and finish later". */
  if (window.localStorage.getItem('reachpilot.savedDraft')) {
    window.localStorage.removeItem('reachpilot.savedDraft');
    window.setTimeout(function () {
      toast('Your answers are saved. Continue any time.');
    }, 400);
  }

  /* ---------- moving between the panels ---------- */

  var links = document.querySelectorAll('.side-link[data-panel]');
  var panels = document.querySelectorAll('.panel');

  function showPanel(name) {
    Array.prototype.forEach.call(panels, function (panel) {
      panel.hidden = panel.id !== 'panel-' + name;
    });
    Array.prototype.forEach.call(links, function (link) {
      link.classList.toggle('is-active', link.getAttribute('data-panel') === name);
    });
    $('pageTitle').textContent = name === 'overview' ? 'Overview'
      : name === 'workspace' ? 'Workspace'
      : 'Account';
    window.scrollTo(0, 0);
    closeSidebar();
  }

  Array.prototype.forEach.call(links, function (link) {
    link.addEventListener('click', function () {
      showPanel(link.getAttribute('data-panel'));
    });
  });

  document.querySelectorAll('[data-goto]').forEach(function (button) {
    button.addEventListener('click', function () {
      showPanel(button.getAttribute('data-goto'));
    });
  });

  /* ---------- the sidebar on a small screen ---------- */

  var sidebar = $('sidebar');
  var scrim = $('scrim');

  function openSidebar() {
    sidebar.classList.add('is-open');
    scrim.hidden = false;
  }
  function closeSidebar() {
    sidebar.classList.remove('is-open');
    scrim.hidden = true;
  }

  $('menuButton').addEventListener('click', function () {
    if (sidebar.classList.contains('is-open')) { closeSidebar(); } else { openSidebar(); }
  });
  scrim.addEventListener('click', closeSidebar);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') { closeSidebar(); }
  });

  /* ---------- rename the workspace ---------- */

  var renameForm = $('renameForm');
  if (renameForm && workspace) {
    renameForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var newName = renameForm.elements.workspaceName.value.trim();
      if (newName.length < 2) {
        toast('Please use at least 2 letters.');
        return;
      }
      workspace.name = newName;
      Store.updateWorkspace(workspace);
      $('workspaceName').textContent = workspace.name;
      $('workspaceBadge').textContent = workspace.name;
      document.title = workspace.name + ' · ReachPilot AI';
      toast('Workspace name saved');
    });
  }

  /* ---------- copy the workspace id ---------- */

  var copyButton = $('copyIdButton');
  if (copyButton && workspace) {
    copyButton.addEventListener('click', function () {
      function done() { toast('Workspace ID copied'); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(workspace.id).then(done, fallback);
      } else {
        fallback();
      }
      function fallback() {
        var range = document.createRange();
        range.selectNodeContents($('workspaceId'));
        var selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        toast('Workspace ID selected — press Ctrl+C');
      }
    });
  }

  /* ---------- signing out ---------- */

  function signOut() {
    Auth.logOut();
    window.location.replace('login.html');
  }

  $('signOutButton').addEventListener('click', signOut);
  $('signOutButtonTop').addEventListener('click', signOut);
  $('signOutButtonAccount').addEventListener('click', signOut);

});
