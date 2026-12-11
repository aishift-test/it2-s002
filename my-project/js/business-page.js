/* ============================================================
   ReachPilot AI — the business profile page

   Shows everything collected during onboarding, one card for each
   step, and gives a way to edit any part of it. The questions
   themselves live in js/business.js, so this page never has to
   repeat them.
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

  var workspace = Auth.currentWorkspace();

  function $(id) { return document.getElementById(id); }

  var toastTimer = null;

  function toast(message) {
    var box = $('toast');
    box.textContent = message;
    box.classList.add('is-on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { box.classList.remove('is-on'); }, 2600);
  }

  /* ---------- a small helper for building elements ---------- */

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text !== undefined) { node.textContent = text; }
    return node;
  }

  /* ============================================================
     The summary card at the top
     ============================================================ */

  function renderHero(answers) {
    var blank = Business.isBlank(answers);
    var filled = Business.countFilled(answers);
    var totalFields = Business.totalFields();
    var started = Business.sectionsStarted(answers);
    var steps = Business.stepCount();
    var percent = Business.percent(answers);

    $('profileName').textContent = answers.business_name || 'Your business profile';

    $('profileLine').textContent = blank
      ? 'Answer a few questions and your business details live here.'
      : (answers.description || 'Your business details, ready to edit any time.');

    var status = $('profileStatus');
    if (blank) {
      status.textContent = 'Empty';
      status.className = 'badge';
    } else if (profile.completed) {
      status.textContent = 'Complete';
      status.className = 'badge is-live';
    } else {
      status.textContent = 'Draft';
      status.className = 'badge';
    }

    $('heroFill').style.width = percent + '%';
    $('heroBar').setAttribute('aria-valuenow', String(percent));
    $('heroText').textContent = filled + ' of ' + totalFields + ' answers filled · ' +
      started + ' of ' + steps + ' steps started';

    $('profileSub').textContent = blank
      ? 'Not started yet'
      : started + ' of ' + steps + ' steps started';

    $('linkedLine').textContent = workspace
      ? 'Linked to your workspace "' + workspace.name + '" (' + workspace.id + ')'
      : '';

    var action = $('heroAction');
    if (blank) {
      action.textContent = 'Start onboarding';
      action.href = 'onboarding.html';
    } else if (!profile.completed) {
      action.textContent = 'Continue onboarding';
      action.href = 'onboarding.html';
    } else {
      action.textContent = 'Edit my answers';
      action.href = 'onboarding.html?step=basics';
    }

    $('startOverButton').hidden = blank;
  }

  /* ============================================================
     One card for each of the eight steps
     ============================================================ */

  function renderSections(answers) {
    var box = $('profileSections');
    box.innerHTML = '';

    Business.sections().forEach(function (section) {
      var card = element('div', 'card section-card');

      var head = element('div', 'card-head');
      var text = element('div');
      text.appendChild(element('h3', null, section.title));
      text.appendChild(element('p', null, section.blurb));

      var edit = element('a', 'btn btn-quiet btn-sm', 'Edit');
      edit.href = 'onboarding.html?step=' + encodeURIComponent(section.key);

      head.appendChild(text);
      head.appendChild(edit);
      card.appendChild(head);

      var answered = section.fields.filter(function (field) {
        return Business.isFilled(field, answers[field.name]);
      });

      if (!answered.length) {
        var empty = element('p', 'small muted not-yet', 'Not answered yet.');
        card.appendChild(empty);
        box.appendChild(card);
        return;
      }

      var rows = element('dl', 'rows');

      answered.forEach(function (field) {
        var row = element('div', 'row');
        row.appendChild(element('dt', null, field.label));

        var dd = element('dd');
        var values = Business.displayValues(field, answers[field.name]);

        if (field.type === 'link') {
          var link = element('a', null, values[0]);
          link.href = Business.fullAddress(values[0]);
          link.target = '_blank';
          link.rel = 'noopener';
          dd.appendChild(link);
        } else if (values.length === 1) {
          dd.textContent = values[0];
        } else {
          var chips = element('span', 'tag-list');
          values.forEach(function (value) {
            chips.appendChild(element('span', 'tag', value));
          });
          dd.appendChild(chips);
        }

        row.appendChild(dd);
        rows.appendChild(row);
      });

      card.appendChild(rows);
      box.appendChild(card);
    });
  }

  /* ============================================================
     Start over
     ============================================================ */

  $('startOverButton').addEventListener('click', function () {
    var sure = window.confirm(
      'Start over?\n\nThis removes every answer in your business profile. Your account and your workspace stay as they are.'
    );
    if (!sure) { return; }

    profile = Business.clear();
    render();
    toast('Your business profile is empty again');
  });

  /* ============================================================
     Draw the page
     ============================================================ */

  function render() {
    var answers = profile.answers;
    var blank = Business.isBlank(answers);

    renderHero(answers);
    renderSections(answers);

    $('profileEmpty').hidden = !blank;
    $('profileSections').hidden = blank;
  }

  render();

  /* ---------- say hello after finishing or saving ---------- */

  var params = new URLSearchParams(window.location.search);

  if (params.get('done') === '1') {
    toast('Your business profile is saved');
  } else if (window.localStorage.getItem('reachpilot.savedDraft')) {
    window.localStorage.removeItem('reachpilot.savedDraft');
    toast('Your answers are saved. Continue any time.');
  }

});
