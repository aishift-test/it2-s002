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
