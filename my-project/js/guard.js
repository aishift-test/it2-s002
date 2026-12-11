/* ============================================================
   ReachPilot AI — the door on each page

   Every page says what it is on the <html> tag:
     data-guard="protected"  only for signed-in users
     data-guard="guest"      only for signed-out users
     data-guard="root"       go to the right page for you

   This file runs in the <head>, before the page is drawn, so a
   signed-out visitor never sees the dashboard.
   ============================================================ */

(function () {
  var mode = document.documentElement.getAttribute('data-guard');
  if (!mode || !window.Auth) { return; }

  var signedIn = !!Auth.currentUser();
  var goTo = '';

  if (mode === 'protected' && !signedIn) {
    goTo = 'login.html';
  } else if (mode === 'guest' && signedIn) {
    goTo = 'dashboard.html';
  } else if (mode === 'root') {
    goTo = signedIn ? 'dashboard.html' : 'login.html';
  }

  if (goTo) {
    document.documentElement.style.visibility = 'hidden';
    window.location.replace(goTo);
  }
})();
