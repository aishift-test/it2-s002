/* ============================================================
   ReachPilot AI — the business profile (Stage 2)
   ------------------------------------------------------------
   This file holds the *shape* of the onboarding: the eight steps,
   the questions in each step, and the small jobs of saving and
   reading the answers back.

   It does not touch the page. The wizard page is in
   js/onboarding.js and the profile page is in js/business-page.js.

   One business profile belongs to one workspace. The link between
   them is the "workspaceId" on the profile. That is the same idea
   a real database uses, so the two can be swapped later.
   ============================================================ */

var Business = (function () {

  /* ============================================================
     The eight steps, in order.
     Every field has:  name (saved key), label (shown to people),
     type.  Type can be:
       'text'  one short line
       'long'  a few lines
       'link'  a web address
       'list'  a list of services, each with a name and a detail
       'chips' pick any number from a set of choices
     ============================================================ */

  var SECTIONS = [
    {
      key: 'basics',
      title: 'Your business',
      blurb: 'Start with the simple facts. You can change all of this later.',
      fields: [
        { name: 'business_name', label: 'Business name', type: 'text' },
        { name: 'business_type', label: 'Type of business', type: 'text' },
        { name: 'website',       label: 'Website',        type: 'link' },
        { name: 'description',   label: 'What you do',    type: 'long' }
      ]
    },
    {
      key: 'niche',
      title: 'Your niche',
      blurb: 'The clearer your niche, the easier it is to write for you.',
      fields: [
        { name: 'niche',       label: 'Who you help',    type: 'long' },
        { name: 'specialism',  label: 'Known for',       type: 'text' }
      ]
    },
    {
      key: 'services',
      title: 'Your services',
      blurb: 'Add one row for each thing a client can buy from you.',
      fields: [
        { name: 'services', label: 'Services', type: 'list' }
      ]
    },
    {
      key: 'customers',
      title: 'Your ideal customers',
      blurb: 'Picture one real person you would love to work with.',
      fields: [
        { name: 'ideal_customer',  label: 'Ideal customer',  type: 'long' },
        { name: 'customer_role',   label: 'Their role',      type: 'text' },
        { name: 'customer_size',   label: 'Team size',       type: 'text' },
        { name: 'where_they_are',  label: 'Where to find them', type: 'text' }
      ]
    },
    {
      key: 'problems',
      title: 'The problems you solve',
      blurb: 'People pay to make a problem go away. Name it clearly.',
      fields: [
        { name: 'main_problem',     label: 'Main problem',      type: 'long' },
        { name: 'symptoms',         label: 'How it shows up',   type: 'long' },
        { name: 'cost_of_problem',  label: 'What it costs them', type: 'long' }
      ]
    },
    {
      key: 'offers',
      title: 'Your offers',
      blurb: 'What you sell, what is inside it, and what it costs.',
      fields: [
        { name: 'main_offer',      label: 'Main offer',    type: 'text' },
        { name: 'offer_includes',  label: 'What is included', type: 'long' },
        { name: 'offer_price',     label: 'Price',         type: 'text' },
        { name: 'guarantee',       label: 'Your promise',  type: 'text' },
        { name: 'call_to_action',  label: 'Next step for a customer', type: 'text' }
      ]
    },
    {
      key: 'voice',
      title: 'Your brand voice',
      blurb: 'How you sound when you write. This keeps every message in your own voice.',
      fields: [
        { name: 'voice_tone',   label: 'Tone',            type: 'chips' },
        { name: 'voice_use',    label: 'Words you like',  type: 'text' },
        { name: 'voice_avoid',  label: 'Words to avoid',  type: 'text' },
        { name: 'voice_notes',  label: 'Notes on your voice', type: 'long' }
      ]
    },
    {
      key: 'goals',
      title: 'Your marketing goals',
      blurb: 'Last step. What should all of this work add up to?',
      fields: [
        { name: 'goals',        label: 'Goals',           type: 'chips' },
        { name: 'main_goal',    label: 'Main goal',       type: 'long' },
        { name: 'goal_target',  label: 'Target',          type: 'text' },
        { name: 'channels',     label: 'Channels',        type: 'chips' }
      ]
    }
  ];

  /* ---------- reading the list of steps ---------- */

  function sections() { return SECTIONS; }

  function stepKeys() {
    return SECTIONS.map(function (s) { return s.key; });
  }

  function stepTitles() {
    return SECTIONS.map(function (s) { return s.title; });
  }

  function stepCount() { return SECTIONS.length; }

  function sectionAt(index) {
    if (index < 0 || index >= SECTIONS.length) { return null; }
    return SECTIONS[index];
  }

  function indexOfStep(key) {
    for (var i = 0; i < SECTIONS.length; i++) {
      if (SECTIONS[i].key === key) { return i; }
    }
    return -1;
  }

  function everyField() {
    var all = [];
    SECTIONS.forEach(function (section) {
      section.fields.forEach(function (field) {
        all.push(field);
      });
    });
    return all;
  }

  function fieldNames() {
    return everyField().map(function (f) { return f.name; });
  }

  function totalFields() { return everyField().length; }

  /* ---------- is there an answer here? ---------- */

  function hasText(value) {
    return typeof value === 'string' && value.trim().length > 0;
  }

  function isFilled(field, value) {
    if (field.type === 'list') {
      return Array.isArray(value) && value.some(function (row) {
        return hasText(row && row.name) || hasText(row && row.detail);
      });
    }
    if (field.type === 'chips') {
      return Array.isArray(value) && value.length > 0;
    }
    return hasText(value);
  }

  /* ---------- the empty starting point ---------- */

  function emptyAnswers() {
    var answers = {};
    everyField().forEach(function (field) {
      answers[field.name] = (field.type === 'list' || field.type === 'chips') ? [] : '';
    });
    return answers;
  }

  /* Tidy what came out of the form before it is saved: cut spaces
     off the ends, drop service rows that are completely empty. */
  function cleanAnswers(input) {
    var answers = emptyAnswers();
    everyField().forEach(function (field) {
      var value = input ? input[field.name] : undefined;

      if (field.type === 'list') {
        var rows = Array.isArray(value) ? value : [];
        answers[field.name] = rows
          .map(function (row) {
            return {
              name: String((row && row.name) || '').trim(),
              detail: String((row && row.detail) || '').trim()
            };
          })
          .filter(function (row) { return row.name || row.detail; });
      } else if (field.type === 'chips') {
        answers[field.name] = Array.isArray(value) ? value.slice() : [];
      } else {
        answers[field.name] = String(value === undefined || value === null ? '' : value).trim();
      }
    });
    return answers;
  }

  /* ============================================================
     Saving and loading. The profile belongs to the workspace of
     the person who is signed in right now.
     ============================================================ */

  function current() {
    var workspace = Auth.currentWorkspace();
    if (!workspace) { return null; }
    return Store.profileOfWorkspace(workspace.id);
  }

  /* Load the profile, or make an empty one the first time. */
  function ensure() {
    var workspace = Auth.currentWorkspace();
    if (!workspace) { throw new Error('Please log in again.'); }

    var existing = Store.profileOfWorkspace(workspace.id);
    if (existing) {
      existing.answers = cleanAnswers(existing.answers);
      return existing;
    }

    return Store.addProfile({
      id: Store.uid('bz'),
      workspaceId: workspace.id,
      answers: emptyAnswers(),
      currentStep: 0,
      completed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      completedAt: null
    });
  }

  function save(answers, currentStep) {
    var profile = ensure();
    profile.answers = cleanAnswers(answers);
    profile.currentStep = Math.max(0, Math.min(stepCount() - 1, Number(currentStep) || 0));
    profile.updatedAt = new Date().toISOString();
    Store.updateProfile(profile);
    return profile;
  }

  function finish(answers) {
    var profile = save(answers, stepCount() - 1);
    profile.completed = true;
    profile.completedAt = new Date().toISOString();
    Store.updateProfile(profile);
    return profile;
  }

  /* Start over: throw the answers away and begin at step 1. */
  function clear() {
    var profile = ensure();
    profile.answers = emptyAnswers();
    profile.currentStep = 0;
    profile.completed = false;
    profile.completedAt = null;
    profile.updatedAt = new Date().toISOString();
    Store.updateProfile(profile);
    return profile;
  }

  /* ============================================================
     How far along is the profile?
     ============================================================ */

  function countFilled(answers) {
    var filled = 0;
    everyField().forEach(function (field) {
      if (isFilled(field, answers ? answers[field.name] : undefined)) { filled++; }
    });
    return filled;
  }

  function percent(answers) {
    var total = totalFields();
    if (!total) { return 0; }
    return Math.round((countFilled(answers) / total) * 100);
  }

  /* How many of the eight steps have at least one answer? */
  function sectionsStarted(answers) {
    var count = 0;
    SECTIONS.forEach(function (section) {
      var started = section.fields.some(function (field) {
        return isFilled(field, answers ? answers[field.name] : undefined);
      });
      if (started) { count++; }
    });
    return count;
  }

  function isBlank(answers) {
    return countFilled(answers) === 0;
  }

  /* ============================================================
     Turning saved answers into text for the profile page.
     ============================================================ */

  function displayValues(field, value) {
    if (field.type === 'list') {
      return (Array.isArray(value) ? value : []).map(function (row) {
        return row.detail ? row.name + ' — ' + row.detail : row.name;
      });
    }
    if (field.type === 'chips') {
      return Array.isArray(value) ? value.slice() : [];
    }
    return hasText(value) ? [String(value).trim()] : [];
  }

  /* Make "yourname.com" into a full address so the link works. */
  function fullAddress(url) {
    var text = String(url || '').trim();
    if (!text) { return ''; }
    if (/^https?:\/\//i.test(text)) { return text; }
    return 'https://' + text;
  }

  return {
    sections: sections,
    stepKeys: stepKeys,
    stepTitles: stepTitles,
    stepCount: stepCount,
    sectionAt: sectionAt,
    indexOfStep: indexOfStep,
    fieldNames: fieldNames,
    totalFields: totalFields,
    emptyAnswers: emptyAnswers,
    cleanAnswers: cleanAnswers,
    isFilled: isFilled,
    current: current,
    ensure: ensure,
    save: save,
    finish: finish,
    clear: clear,
    countFilled: countFilled,
    percent: percent,
    sectionsStarted: sectionsStarted,
    isBlank: isBlank,
    displayValues: displayValues,
    fullAddress: fullAddress
  };
})();
