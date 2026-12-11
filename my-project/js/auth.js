/* ============================================================
   ReachPilot AI — sign up, log in, log out, reset a password
   ------------------------------------------------------------
   A password is never saved as plain text. We mix it with a
   random "salt" and run it through PBKDF2 (a slow one-way hash),
   so the saved text cannot be turned back into the password.

   Reminder: this is still only a demo, because the data lives in
   the browser and not on a server.
   ============================================================ */

var Auth = (function () {

  var SESSION_DAYS = 7;
  var RESET_MINUTES = 15;
  var MIN_PASSWORD = 8;

  /* ---------- tiny helpers ---------- */

  function toHex(bytes) {
    return Array.prototype.map.call(bytes, function (b) {
      return ('0' + b.toString(16)).slice(-2);
    }).join('');
  }

  function randomHex(byteCount) {
    var bytes = new Uint8Array(byteCount);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (var i = 0; i < bytes.length; i++) { bytes[i] = Math.floor(Math.random() * 256); }
    }
    return toHex(bytes);
  }

  /* Used only if the browser has no crypto.subtle (for example
     when a page is opened straight from a file). Not safe. */
  function weakHash(text) {
    var a = 0x811c9dc5, b = 0x1000193;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      a = ((a ^ c) * 0x01000193) >>> 0;
      b = ((b + c * (i + 1)) * 0x85ebca6b) >>> 0;
    }
    return (a >>> 0).toString(16) + (b >>> 0).toString(16);
  }

  async function hashPassword(password, salt) {
    var text = salt + '::' + password;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      var enc = new TextEncoder();
      var key = await window.crypto.subtle.importKey(
        'raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']
      );
      var bits = await window.crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' },
        key, 256
      );
      return 'pbkdf2$' + toHex(new Uint8Array(bits));
    }
    return 'weak$' + weakHash(text);
  }

  function cleanEmail(email) {
    return String(email || '').trim().toLowerCase();
  }

  function looksLikeEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  }

  function firstName(name) {
    return String(name || '').trim().split(/\s+/)[0] || 'My';
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) { return '?'; }
    if (parts.length === 1) { return parts[0].slice(0, 2).toUpperCase(); }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  /* ---------- validation ---------- */

  function checkPassword(password) {
    if (!password || password.length < MIN_PASSWORD) {
      return 'Your password needs at least ' + MIN_PASSWORD + ' characters.';
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return 'Use at least one letter and one number in your password.';
    }
    return '';
  }

  /* ---------- sessions ---------- */

  function startSession(user) {
    var now = new Date();
    var ends = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    var session = {
      userId: user.id,
      token: randomHex(16),
      createdAt: now.toISOString(),
      expiresAt: ends.toISOString()
    };
    Store.setSession(session);
    return session;
  }

  function currentSession() {
    var session = Store.getSession();
    if (!session) { return null; }
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      Store.clearSession();
      return null;
    }
    if (!Store.findUserById(session.userId)) {
      Store.clearSession();
      return null;
    }
    return session;
  }

  function currentUser() {
    var session = currentSession();
    return session ? Store.findUserById(session.userId) : null;
  }

  function currentWorkspace() {
    var user = currentUser();
    return user ? Store.workspaceOfUser(user.id) : null;
  }

  /* ---------- the four things a user can do ---------- */

  async function signUp(name, email, password, confirm) {
    name = String(name || '').trim();
    email = cleanEmail(email);

    if (name.length < 2) { throw new Error('Please type your name.'); }
    if (!looksLikeEmail(email)) { throw new Error('That email address does not look right.'); }

    var weak = checkPassword(password);
    if (weak) { throw new Error(weak); }
    if (password !== confirm) { throw new Error('The two passwords are not the same.'); }
    if (Store.findUserByEmail(email)) {
      throw new Error('There is already an account with this email. Try logging in.');
    }

    var salt = randomHex(16);
    var passwordHash = await hashPassword(password, salt);

    var user = {
      id: Store.uid('usr'),
      name: name,
      email: email,
      salt: salt,
      passwordHash: passwordHash,
      createdAt: new Date().toISOString()
    };
    Store.addUser(user);

    var workspace = createWorkspace(user);
    startSession(user);
    return { user: user, workspace: workspace };
  }

  async function logIn(email, password) {
    email = cleanEmail(email);
    if (!looksLikeEmail(email)) { throw new Error('That email address does not look right.'); }

    var user = Store.findUserByEmail(email);
    var wrong = 'That email and password do not match.';

    if (!user) { throw new Error(wrong); }

    var attempt = await hashPassword(password, user.salt);
    if (attempt !== user.passwordHash) { throw new Error(wrong); }

    startSession(user);
    return user;
  }

  function logOut() {
    Store.clearSession();
  }

  /* Step 1 of a reset: make a 6 digit code for this account.
     A real app would email the code. We have no server and no
     email, so the page shows the code on the screen instead. */
  function askForResetCode(email) {
    var user = Store.findUserByEmail(email);
    if (!user) {
      /* A real app hides this, so nobody can guess who has an
         account. Here it is clearer for testing. */
      throw new Error('We could not find an account with that email.');
    }

    var code = String(Math.floor(100000 + Math.random() * 900000));
    user.resetCode = code;
    user.resetCodeEnds = new Date(Date.now() + RESET_MINUTES * 60 * 1000).toISOString();
    Store.updateUser(user);

    return { code: code, minutes: RESET_MINUTES };
  }

  /* Step 2 of a reset: check the code, then save the new password. */
  async function resetPassword(email, code, password, confirm) {
    var user = Store.findUserByEmail(email);
    if (!user) { throw new Error('We could not find an account with that email.'); }

    if (!user.resetCode) { throw new Error('Please ask for a new code first.'); }
    if (String(code || '').trim() !== user.resetCode) { throw new Error('That code is not right.'); }
    if (new Date(user.resetCodeEnds).getTime() < Date.now()) {
      throw new Error('That code has expired. Please ask for a new one.');
    }

    var weak = checkPassword(password);
    if (weak) { throw new Error(weak); }
    if (password !== confirm) { throw new Error('The two passwords are not the same.'); }

    user.salt = randomHex(16);
    user.passwordHash = await hashPassword(password, user.salt);
    delete user.resetCode;
    delete user.resetCodeEnds;
    Store.updateUser(user);

    Store.clearSession();
    return user;
  }

  /* ---------- the workspace every new user gets ---------- */

  function createWorkspace(user) {
    var workspace = {
      id: Store.uid('ws'),
      ownerId: user.id,
      name: firstName(user.name) + "'s Workspace",
      plan: 'Free',
      seats: 1,
      createdAt: new Date().toISOString()
    };
    return Store.addWorkspace(workspace);
  }

  /* ============================================================
     Wiring the forms on the pages. Each function quietly does
     nothing when its form is not on the page.
     ============================================================ */

  function showAlert(box, message, kind) {
    if (!box) { return; }
    box.textContent = message;
    box.className = 'form-alert ' + (kind === 'success' ? 'is-success' : 'is-error');
    box.hidden = false;
  }

  function hideAlert(box) {
    if (box) { box.hidden = true; }
  }

  function busy(button, isBusy, label) {
    if (!button) { return; }
    if (isBusy) {
      button.dataset.label = button.textContent;
      button.textContent = label || 'Please wait…';
      button.disabled = true;
    } else {
      button.textContent = button.dataset.label || button.textContent;
      button.disabled = false;
    }
  }

  function wireSignUp() {
    var form = document.getElementById('signupForm');
    if (!form) { return; }

    var alertBox = document.getElementById('signupAlert');
    var button = document.getElementById('signupButton');

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      hideAlert(alertBox);
      busy(button, true, 'Creating your workspace…');
      try {
        var result = await signUp(
          form.elements.fullName.value,
          form.elements.email.value,
          form.elements.password.value,
          form.elements.confirm.value
        );
        window.localStorage.setItem('reachpilot.justJoined', result.workspace.name);
        window.location.href = 'dashboard.html';
      } catch (error) {
        showAlert(alertBox, error.message);
        busy(button, false);
      }
    });
  }

  function wireLogIn() {
    var form = document.getElementById('loginForm');
    if (!form) { return; }

    var alertBox = document.getElementById('loginAlert');
    var button = document.getElementById('loginButton');

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      hideAlert(alertBox);
      busy(button, true, 'Signing in…');
      try {
        await logIn(form.elements.email.value, form.elements.password.value);
        window.location.href = 'dashboard.html';
      } catch (error) {
        showAlert(alertBox, error.message);
        busy(button, false);
      }
    });
  }

  function wireReset() {
    var stepOne = document.getElementById('resetStepOne');
    if (!stepOne) { return; }

    var stepTwo = document.getElementById('resetStepTwo');
    var alertBox = document.getElementById('resetAlert');
    var codeBox = document.getElementById('resetCodeBox');
    var codeText = document.getElementById('resetCodeText');
    var emailField = document.getElementById('resetEmail');
    var formOne = document.getElementById('resetFormOne');
    var formTwo = document.getElementById('resetFormTwo');
    var buttonOne = document.getElementById('resetButtonOne');
    var buttonTwo = document.getElementById('resetButtonTwo');

    formOne.addEventListener('submit', function (event) {
      event.preventDefault();
      hideAlert(alertBox);
      busy(buttonOne, true, 'Making a code…');
      try {
        var result = askForResetCode(emailField.value);
        codeText.textContent = result.code;
        codeBox.hidden = false;
        stepOne.hidden = true;
        stepTwo.hidden = false;
        document.getElementById('resetCode').focus();
        showAlert(alertBox, 'Code ready. It works for ' + result.minutes + ' minutes.', 'success');
      } catch (error) {
        showAlert(alertBox, error.message);
      }
      busy(buttonOne, false);
    });

    formTwo.addEventListener('submit', async function (event) {
      event.preventDefault();
      hideAlert(alertBox);
      busy(buttonTwo, true, 'Saving…');
      try {
        await resetPassword(
          emailField.value,
          formTwo.elements.code.value,
          formTwo.elements.password.value,
          formTwo.elements.confirm.value
        );
        showAlert(alertBox, 'Your password is changed. You can log in now.', 'success');
        formTwo.hidden = true;
        codeBox.hidden = true;
        var done = document.getElementById('resetDone');
        if (done) { done.hidden = false; }
      } catch (error) {
        showAlert(alertBox, error.message);
      }
      busy(buttonTwo, false);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    wireSignUp();
    wireLogIn();
    wireReset();
  });

  return {
    signUp: signUp,
    logIn: logIn,
    logOut: logOut,
    askForResetCode: askForResetCode,
    resetPassword: resetPassword,
    currentUser: currentUser,
    currentSession: currentSession,
    currentWorkspace: currentWorkspace,
    initials: initials,
    firstName: firstName
  };
})();
