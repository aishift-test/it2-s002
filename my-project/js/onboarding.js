/* ============================================================
   ReachPilot AI — the onboarding wizard

   Eight short steps that collect the business details. The answers
   are saved after every change, so a person can close the page and
   come back later, on the same browser.

   The shape of the steps lives in js/business.js. This file is only
   the behaviour of the page.
   ============================================================ */

document.addEventListener('DOMContentLoaded', function () {

  var user = Auth.currentUser();
  if (!user) { window.location.replace('login.html'); return; }

  var profile;
  try {
    profile = Business.ensure();
  } catch (error) {
    window.location.replace('login.html');
    return;
  }

  /* ---------- look up the pieces of the page ---------- */

  function $(id) { return document.getElementById(id); }

  var form        = $('onboardingForm');
  var sections    = Array.prototype.slice.call(form.querySelectorAll('.step'));
  var steps       = Business.sections();
  var total       = steps.length;
  var alertBox    = $('stepAlert');
  var wizardBody  = $('wizardBody');
  var doneScreen  = $('doneScreen');
  var current     = 0;

  function showAlert(message) {
    alertBox.textContent = message;
    alertBox.className = 'form-alert is-error';
    alertBox.hidden = false;
  }

  function hideAlert() { alertBox.hidden = true; }

  /* ============================================================
     Reading the form and putting saved answers back into it
     ============================================================ */

  function readChips(name) {
    var group = form.querySelector('.chips[data-chips="' + name + '"]');
    if (!group) { return []; }
    return Array.prototype.map.call(group.querySelectorAll('.chip.is-on'), function (chip) {
      return chip.getAttribute('data-value');
    });
  }

  function writeChips(name, values) {
    var group = form.querySelector('.chips[data-chips="' + name + '"]');
    if (!group) { return; }
    var wanted = Array.isArray(values) ? values : [];
    Array.prototype.forEach.call(group.querySelectorAll('.chip'), function (chip) {
      var on = wanted.indexOf(chip.getAttribute('data-value')) !== -1;
      chip.classList.toggle('is-on', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function readServiceRows() {
    return Array.prototype.map.call($('serviceRows').querySelectorAll('.list-row'), function (row) {
      return {
        name: row.querySelector('[data-service="name"]').value,
        detail: row.querySelector('[data-service="detail"]').value
      };
    });
  }

  function readAnswers() {
    var answers = {};
    steps.forEach(function (step) {
      step.fields.forEach(function (field) {
        if (field.type === 'list') {
          answers[field.name] = readServiceRows();
        } else if (field.type === 'chips') {
          answers[field.name] = readChips(field.name);
        } else {
          var el = form.elements[field.name];
          answers[field.name] = el ? el.value : '';
        }
      });
    });
    return answers;
  }

  function writeAnswers(answers) {
    steps.forEach(function (step) {
      step.fields.forEach(function (field) {
        if (field.type === 'list') {
          buildServiceRows(answers[field.name]);
        } else if (field.type === 'chips') {
          writeChips(field.name, answers[field.name]);
        } else {
          var el = form.elements[field.name];
          if (el) { el.value = answers[field.name] || ''; }
        }
      });
    });
  }

  /* ============================================================
     The little list of services
     ============================================================ */

  var MAX_SERVICES = 8;
  var rowsBox      = $('serviceRows');
  var rowTemplate  = $('serviceRowTemplate');
  var addButton    = $('addServiceButton');

  function syncServiceRows() {
    var rows = rowsBox.querySelectorAll('.list-row');

    Array.prototype.forEach.call(rows, function (row, index) {
      row.querySelector('.list-row-num').textContent = String(index + 1);
    });

    $('serviceCount').textContent = rows.length + ' added';
    addButton.disabled = rows.length >= MAX_SERVICES;
    addButton.textContent = rows.length >= MAX_SERVICES
      ? 'That is the most for now'
      : 'Add a service';
  }

  function addServiceRow(values) {
    var row = rowTemplate.content.firstElementChild.cloneNode(true);

    if (values) {
      row.querySelector('[data-service="name"]').value = values.name || '';
      row.querySelector('[data-service="detail"]').value = values.detail || '';
    }

    row.querySelector('[data-remove]').addEventListener('click', function () {
      row.remove();
      if (!rowsBox.querySelector('.list-row')) { addServiceRow(null); }
      syncServiceRows();
      changed();
    });

    rowsBox.appendChild(row);
    syncServiceRows();
    return row;
  }

  function buildServiceRows(list) {
    rowsBox.innerHTML = '';
    var rows = Array.isArray(list) ? list : [];
    if (!rows.length) { rows = [{}]; }
    rows.slice(0, MAX_SERVICES).forEach(function (row) { addServiceRow(row); });
    syncServiceRows();
  }

  addButton.addEventListener('click', function () {
    addServiceRow(null);
    changed();
    var rows = rowsBox.querySelectorAll('.list-row');
    var last = rows[rows.length - 1];
    if (last) { last.querySelector('[data-service="name"]').focus(); }
  });

  /* ============================================================
     The chips: pick any number of them
     ============================================================ */

  Array.prototype.forEach.call(form.querySelectorAll('.chips[data-chips]'), function (group) {
    group.addEventListener('click', function (event) {
      var chip = event.target.closest ? event.target.closest('.chip') : null;
      if (!chip || !group.contains(chip)) { return; }

      var on = !chip.classList.contains('is-on');
      chip.classList.toggle('is-on', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      changed();
    });
  });

  /* ============================================================
     Saving. This runs by itself, so nobody has to press Save.
     ============================================================ */

  var saveTimer = null;

  function saveNow() {
    window.clearTimeout(saveTimer);
    profile = Business.save(readAnswers(), current);
    var at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    var state = $('saveState');
    state.className = 'save-state';
    state.textContent = 'Saved at ' + at;
  }

  function changed() {
    var state = $('saveState');
    state.className = 'save-state is-busy';
    state.textContent = 'Saving…';
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveNow, 700);
  }

  form.addEventListener('input', function (event) {
    if (event.target.removeAttribute) { event.target.removeAttribute('aria-invalid'); }
    changed();
  });
  form.addEventListener('change', changed);

  /* Save one last time if the tab is closed. */
  window.addEventListener('pagehide', function () {
    try { saveNow(); } catch (error) { /* nothing we can do here */ }
  });

  /* ============================================================
     Moving between the steps
     ============================================================ */

  function clearFieldErrors() {
    Array.prototype.forEach.call(form.querySelectorAll('[aria-invalid]'), function (el) {
      el.removeAttribute('aria-invalid');
    });
  }

  function showStep(index) {
    current = Math.max(0, Math.min(total - 1, index));

    sections.forEach(function (section, i) { section.hidden = i !== current; });

    var step = steps[current];
    var label = 'Step ' + (current + 1) + ' of ' + total;

    $('stepCount').textContent = label;
    $('progressText').textContent = label;
    $('stepTitle').textContent = step.title;
    $('stepBlurb').textContent = step.blurb;
    document.title = step.title + ' · ReachPilot AI';

    var percent = Math.round(((current + 1) / total) * 100);
    $('progressFill').style.width = percent + '%';
    $('progressBar').setAttribute('aria-valuenow', String(percent));

    $('backButton').disabled = current === 0;
    $('nextButton').textContent = current === total - 1 ? 'Finish onboarding' : 'Next';

    hideAlert();
    clearFieldErrors();
    window.scrollTo(0, 0);

    var first = sections[current].querySelector('input, textarea, select');
    if (first) { first.focus({ preventScroll: true }); }
  }

  /* The short name of a question, for the error message. */
  function questionFor(el) {
    var label = el.id ? form.querySelector('label[for="' + el.id + '"]') : null;
    if (!label) { return 'this question'; }
    return label.textContent.replace(/optional/gi, '').replace(/\s+/g, ' ').trim();
  }

  function validateStep(index) {
    var missing = [];

    Array.prototype.forEach.call(sections[index].querySelectorAll('[required]'), function (el) {
      if (!String(el.value || '').trim()) {
        missing.push(el);
        el.setAttribute('aria-invalid', 'true');
      }
    });

    if (!missing.length) { return true; }

    var names = missing.map(questionFor);
    showAlert(names.length === 1
      ? 'Please answer this question first: ' + names[0]
      : 'Please answer these questions first: ' + names.join(' '));
    missing[0].focus();
    return false;
  }

  function firstIncompleteStep() {
    for (var i = 0; i < total; i++) {
      var bad = Array.prototype.some.call(
        sections[i].querySelectorAll('[required]'),
        function (el) { return !String(el.value || '').trim(); }
      );
      if (bad) { return i; }
    }
    return -1;
  }

  function goNext() {
    if (!validateStep(current)) { return; }
    saveNow();

    if (current < total - 1) {
      showStep(current + 1);
    } else {
      finishOnboarding();
    }
  }

  $('nextButton').addEventListener('click', goNext);

  $('backButton').addEventListener('click', function () {
    if (current === 0) { return; }
    saveNow();
    showStep(current - 1);
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    goNext();
  });

  /* The "save and finish later" link saves first, then leaves. */
  $('saveLaterButton').addEventListener('click', function () {
    saveNow();
    window.localStorage.setItem('reachpilot.savedDraft', '1');
  });

  /* ============================================================
     Finishing
     ============================================================ */

  function finishOnboarding() {
    var incomplete = firstIncompleteStep();

    if (incomplete !== -1) {
      showStep(incomplete);
      validateStep(incomplete);
      return;
    }

    profile = Business.finish(readAnswers());
    showDoneScreen();
  }

  function showDoneScreen() {
    var answers = profile.answers;
    var workspace = Auth.currentWorkspace();

    wizardBody.hidden = true;
    doneScreen.hidden = false;
    $('saveLaterButton').hidden = true;

    $('doneText').textContent = 'Saved to ' + (workspace ? workspace.name : 'your workspace') +
      '. You can change any answer later from your business profile.';

    var rows = [
      { label: 'Business',     value: answers.business_name },
      { label: 'Who you help', value: answers.niche },
      { label: 'Main offer',   value: answers.main_offer },
      { label: 'Main goal',    value: answers.main_goal }
    ];

    $('doneRows').innerHTML = '';
    rows.forEach(function (item) {
      var wrap = document.createElement('div');
      wrap.className = 'row';

      var dt = document.createElement('dt');
      dt.textContent = item.label;

      var dd = document.createElement('dd');
      dd.textContent = item.value || '—';

      wrap.appendChild(dt);
      wrap.appendChild(dd);
      $('doneRows').appendChild(wrap);
    });

    window.scrollTo(0, 0);
  }

  /* ============================================================
     Starting up: fill the form, then pick the right step
     ============================================================ */

  writeAnswers(profile.answers);

  var params = new URLSearchParams(window.location.search);
  var wanted = params.get('step');
  var startAt = 0;

  if (wanted && Business.indexOfStep(wanted) !== -1) {
    startAt = Business.indexOfStep(wanted);
  } else if (profile.completed) {
    $('resumeNote').textContent =
      'Your business profile is finished. You can change any answer here, then press Finish onboarding again.';
    $('resumeNote').hidden = false;
  } else if (profile.currentStep > 0) {
    startAt = profile.currentStep;
    $('resumeNote').textContent = 'Welcome back. You left off on step ' + (startAt + 1) +
      ' of ' + total + ': ' + steps[startAt].title + '.';
    $('resumeNote').hidden = false;
  }

  showStep(startAt);

});
