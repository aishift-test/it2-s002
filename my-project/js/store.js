/* ============================================================
   ReachPilot AI — where the data lives
   ------------------------------------------------------------
   This project is HTML, CSS and JavaScript only. There is no
   server. So all of the data is kept inside this browser, under
   the browser's "localStorage".

   Read this before you show the project to anyone:
   the data stays on the one computer and the one browser that
   made it. It is a demo. Anyone who uses that browser can open
   the browser tools and read it. Never use a real password.
   ============================================================ */

var Store = (function () {

  var KEYS = {
    users:      'reachpilot.users',
    workspaces: 'reachpilot.workspaces',
    profiles:   'reachpilot.businessProfiles',
    strategies: 'reachpilot.strategies',
    contents:   'reachpilot.leadContent',
    calendars:  'reachpilot.calendars',
    connections:'reachpilot.connections',
    insights:   'reachpilot.insights',
    session:    'reachpilot.session'
  };

  /* ---------- small helpers ---------- */

  function read(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) { return fallback; }
      var value = JSON.parse(raw);
      return value === null || value === undefined ? fallback : value;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    window.localStorage.setItem(key, JSON.stringify(value));
  }

  function uid(prefix) {
    var bytes = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < bytes.length; i++) { bytes[i] = Math.floor(Math.random() * 256); }
    }
    var hex = Array.prototype.map.call(bytes, function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
    return prefix + '_' + hex;
  }

  /* ---------- users ---------- */

  function allUsers() { return read(KEYS.users, []); }

  function saveUsers(list) { write(KEYS.users, list); }

  function findUserByEmail(email) {
    var wanted = String(email || '').trim().toLowerCase();
    var found = allUsers().filter(function (u) { return u.email === wanted; });
    return found.length ? found[0] : null;
  }

  function findUserById(id) {
    var found = allUsers().filter(function (u) { return u.id === id; });
    return found.length ? found[0] : null;
  }

  function addUser(user) {
    var list = allUsers();
    list.push(user);
    saveUsers(list);
    return user;
  }

  function updateUser(user) {
    var list = allUsers().map(function (u) { return u.id === user.id ? user : u; });
    saveUsers(list);
    return user;
  }

  /* ---------- workspaces ---------- */

  function allWorkspaces() { return read(KEYS.workspaces, []); }

  function saveWorkspaces(list) { write(KEYS.workspaces, list); }

  function workspaceOfUser(userId) {
    var found = allWorkspaces().filter(function (w) { return w.ownerId === userId; });
    return found.length ? found[0] : null;
  }

  function addWorkspace(workspace) {
    var list = allWorkspaces();
    list.push(workspace);
    saveWorkspaces(list);
    return workspace;
  }

  function updateWorkspace(workspace) {
    var list = allWorkspaces().map(function (w) { return w.id === workspace.id ? workspace : w; });
    saveWorkspaces(list);
    return workspace;
  }

  /* ---------- business profiles ----------
     One business profile for each workspace. Every profile points
     at its workspace with "workspaceId", which is how the two are
     linked together. A real database would use the same idea. */

  function allProfiles() { return read(KEYS.profiles, []); }

  function saveProfiles(list) { write(KEYS.profiles, list); }

  function profileOfWorkspace(workspaceId) {
    var found = allProfiles().filter(function (p) { return p.workspaceId === workspaceId; });
    return found.length ? found[0] : null;
  }

  function addProfile(profile) {
    var list = allProfiles();
    list.push(profile);
    saveProfiles(list);
    return profile;
  }

  function updateProfile(profile) {
    var list = allProfiles().map(function (p) { return p.id === profile.id ? profile : p; });
    saveProfiles(list);
    return profile;
  }

  function removeProfile(id) {
    saveProfiles(allProfiles().filter(function (p) { return p.id !== id; }));
  }

  /* ---------- marketing strategies ----------
     A workspace can keep more than one strategy. Each one points
     at its workspace, and remembers which business profile it was
     built from. */

  function allStrategies() { return read(KEYS.strategies, []); }

  function saveStrategies(list) { write(KEYS.strategies, list); }

  function strategiesOfWorkspace(workspaceId) {
    return allStrategies().filter(function (s) { return s.workspaceId === workspaceId; });
  }

  function findStrategy(id) {
    var found = allStrategies().filter(function (s) { return s.id === id; });
    return found.length ? found[0] : null;
  }

  function addStrategy(strategy) {
    var list = allStrategies();
    list.push(strategy);
    saveStrategies(list);
    return strategy;
  }

  function updateStrategy(strategy) {
    var list = allStrategies().map(function (s) { return s.id === strategy.id ? strategy : s; });
    saveStrategies(list);
    return strategy;
  }

  function removeStrategy(id) {
    saveStrategies(allStrategies().filter(function (s) { return s.id !== id; }));
  }

  /* ---------- lead generation content packs ----------
     A pack holds the posts for one workspace: some for Facebook,
     some for LinkedIn. Like a strategy, each pack points at its
     workspace and remembers the profile and strategy it came from. */

  function allContents() { return read(KEYS.contents, []); }

  function saveContents(list) { write(KEYS.contents, list); }

  function contentsOfWorkspace(workspaceId) {
    return allContents().filter(function (c) { return c.workspaceId === workspaceId; });
  }

  function findContent(id) {
    var found = allContents().filter(function (c) { return c.id === id; });
    return found.length ? found[0] : null;
  }

  function addContent(pack) {
    var list = allContents();
    list.push(pack);
    saveContents(list);
    return pack;
  }

  function updateContent(pack) {
    var list = allContents().map(function (c) { return c.id === pack.id ? pack : c; });
    saveContents(list);
    return pack;
  }

  function removeContent(id) {
    saveContents(allContents().filter(function (c) { return c.id !== id; }));
  }

  /* ---------- the content calendar ----------
     One calendar for each workspace. It remembers which days of the
     week this person posts on, and what is planned for each date. */

  function allCalendars() { return read(KEYS.calendars, []); }

  function saveCalendars(list) { write(KEYS.calendars, list); }

  function calendarOfWorkspace(workspaceId) {
    var found = allCalendars().filter(function (c) { return c.workspaceId === workspaceId; });
    return found.length ? found[0] : null;
  }

  function addCalendar(calendar) {
    var list = allCalendars();
    list.push(calendar);
    saveCalendars(list);
    return calendar;
  }

  function updateCalendar(calendar) {
    var list = allCalendars().map(function (c) { return c.id === calendar.id ? calendar : c; });
    saveCalendars(list);
    return calendar;
  }

  function removeCalendar(id) {
    saveCalendars(allCalendars().filter(function (c) { return c.id !== id; }));
  }

  /* ---------- the connected social accounts (Stage 6) ----------
     One record for each workspace. It holds a list of demo
     accounts: which platform, the page name, and when it was
     "connected". Nothing here is a real connection. It is a demo,
     so it only lives in this browser, like everything else. */

  function allConnections() { return read(KEYS.connections, []); }

  function saveConnections(list) { write(KEYS.connections, list); }

  function connectionOfWorkspace(workspaceId) {
    var found = allConnections().filter(function (c) { return c.workspaceId === workspaceId; });
    return found.length ? found[0] : null;
  }

  function addConnection(record) {
    var list = allConnections();
    list.push(record);
    saveConnections(list);
    return record;
  }

  function updateConnection(record) {
    var list = allConnections().map(function (c) { return c.id === record.id ? record : c; });
    saveConnections(list);
    return record;
  }

  function removeConnection(id) {
    saveConnections(allConnections().filter(function (c) { return c.id !== id; }));
  }

  /* ---------- the performance page (Stage 7) ----------
     One record for each workspace. It holds the answers this
     person typed for the made up comments. The numbers themselves
     are worked out again each time, from the post ids. */

  function allInsights() { return read(KEYS.insights, []); }

  function saveInsights(list) { write(KEYS.insights, list); }

  function insightOfWorkspace(workspaceId) {
    var found = allInsights().filter(function (i) { return i.workspaceId === workspaceId; });
    return found.length ? found[0] : null;
  }

  function addInsight(record) {
    var list = allInsights();
    list.push(record);
    saveInsights(list);
    return record;
  }

  function updateInsight(record) {
    var list = allInsights().map(function (i) { return i.id === record.id ? record : i; });
    saveInsights(list);
    return record;
  }

  function removeInsight(id) {
    saveInsights(allInsights().filter(function (i) { return i.id !== id; }));
  }

  /* ---------- the signed-in session ---------- */

  function getSession() { return read(KEYS.session, null); }

  function setSession(session) { write(KEYS.session, session); }

  function clearSession() { window.localStorage.removeItem(KEYS.session); }

  return {
    uid: uid,
    allUsers: allUsers,
    findUserByEmail: findUserByEmail,
    findUserById: findUserById,
    addUser: addUser,
    updateUser: updateUser,
    allWorkspaces: allWorkspaces,
    workspaceOfUser: workspaceOfUser,
    addWorkspace: addWorkspace,
    updateWorkspace: updateWorkspace,
    allProfiles: allProfiles,
    profileOfWorkspace: profileOfWorkspace,
    addProfile: addProfile,
    updateProfile: updateProfile,
    removeProfile: removeProfile,
    allStrategies: allStrategies,
    strategiesOfWorkspace: strategiesOfWorkspace,
    findStrategy: findStrategy,
    addStrategy: addStrategy,
    updateStrategy: updateStrategy,
    removeStrategy: removeStrategy,
    allContents: allContents,
    contentsOfWorkspace: contentsOfWorkspace,
    findContent: findContent,
    addContent: addContent,
    updateContent: updateContent,
    removeContent: removeContent,
    allCalendars: allCalendars,
    calendarOfWorkspace: calendarOfWorkspace,
    addCalendar: addCalendar,
    updateCalendar: updateCalendar,
    removeCalendar: removeCalendar,
    allConnections: allConnections,
    connectionOfWorkspace: connectionOfWorkspace,
    addConnection: addConnection,
    updateConnection: updateConnection,
    removeConnection: removeConnection,
    allInsights: allInsights,
    insightOfWorkspace: insightOfWorkspace,
    addInsight: addInsight,
    updateInsight: updateInsight,
    removeInsight: removeInsight,
    getSession: getSession,
    setSession: setSession,
    clearSession: clearSession
  };
})();
