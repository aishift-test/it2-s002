/* ============================================================
   ReachPilot AI — the marketing strategy page
   ------------------------------------------------------------
   This page does four things:
     1. read the business profile that Stage 2 saved,
     2. build a strategy from it (js/strategy.js does the writing),
     3. let the client read, change, rebuild and save that strategy,
     4. keep every strategy linked to its workspace in the browser.

   There is no server here, and no AI service. The "generator" is
   the set of rules in js/strategy.js. Everything stays in this
   browser, under localStorage.
   ============================================================ */

var Page = (function () {

  var workspace = null;   // the workspace of the person signed in
  var profile = null;     // their Stage 2 business profile
  var answers = null;     // the cleaned answers inside that profile
  var strategy = null;    // the strategy we are showing right now
  var toastTimer = 0;

  /* ---------- tiny helpers ---------- */

  function $(id) { return document.getElementById(id); }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text !== undefined && text !== null) { node.textContent = text; }
    return node;
  }

  function button(className, text) {
    var node = el('button', className, text);
    node.type = 'button';
    return node;
  }

  function hasText(value) {
    return String(value === undefined || value === null ? '' : value).trim() !== '';
  }

  function toast(message, kind) {
    var box = $('toast');
    box.className = 'toast is-on' + (kind ? ' is-' + kind : '');
    box.textContent = message;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      box.className = 'toast';
    }, 2600);
  }

  function busy(message) {
    $('busyText').textContent = message || 'Working…';
    $('busyScreen').hidden = false;
  }

  function notBusy() {
    $('busyScreen').hidden = true;
  }

  function prettyDate(iso) {
    if (!iso) { return 'just now'; }
    var when = new Date(iso);
    if (isNaN(when.getTime())) { return 'just now'; }
    return when.toLocaleString([], {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  }

  /* ============================================================
     Getting started
     ============================================================ */

  function start() {
    workspace = Auth.currentWorkspace();
    if (!workspace) { return; }

    profile = Business.current();
    answers = profile ? Business.cleanAnswers(profile.answers) : null;

    var newest = strategiesNewestFirst();
    if (newest.length) { strategy = newest[0]; }

    $('generateButton').addEventListener('click', function () { buildNew(); });
    $('regenerateButton').addEventListener('click', rebuild);
    $('copyButton').addEventListener('click', copyText);
    $('newButton').addEventListener('click', buildNew);
    $('deleteButton').addEventListener('click', removeCurrent);
    $('strategySelect').addEventListener('change', pickFromList);

    refresh();
  }

  function strategiesNewestFirst() {
    return Store.strategiesOfWorkspace(workspace.id).slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }

  /* ============================================================
     Showing the right thing
     ============================================================ */

  function refresh() {
    var blank = !answers || Business.isBlank(answers);

    $('noProfile').hidden = !blank;
    if (blank) {
      $('emptyState').hidden = true;
      $('strategyView').hidden = true;
      $('pageSub').textContent = 'You need a business profile first';
      return;
    }

    var shown = strategiesNewestFirst();
    if (!strategy || !Store.findStrategy(strategy.id)) {
      strategy = shown.length ? shown[0] : null;
    }

    if (!strategy) {
      $('emptyState').hidden = false;
      $('strategyView').hidden = true;
      $('pageSub').textContent = businessName() + ' · ready when you are';
      paintProfileSummary();
      return;
    }

    $('emptyState').hidden = true;
    $('strategyView').hidden = false;
    paintStrategy();
  }

  function businessName() {
    var name = answers ? String(answers.business_name || '').trim() : '';
    return name || 'Your business';
  }

  /* Two or three lines about what the generator will read. */
  function paintProfileSummary() {
    var host = $('profileSummary');
    host.innerHTML = '';

    function row(label, value) {
      var wrap = el('div', 'row');
      wrap.appendChild(el('dt', null, label));
      wrap.appendChild(el('dd', null, value));
      host.appendChild(wrap);
    }

    var services = Array.isArray(answers.services) ? answers.services : [];
    var names = services.map(function (s) { return s && s.name; }).filter(hasText);
    var goals = Array.isArray(answers.goals) ? answers.goals : [];

    row('Business', businessName());
    row('Who you help', String(answers.niche || answers.ideal_customer || '—'));
    if (names.length) { row('Services', names.slice(0, 4).join(', ')); }
    if (goals.length) { row('Goals', goals.join(', ')); }
  }

  /* ============================================================
     Building a strategy
     ============================================================ */

  function nextName() {
    var used = Store.strategiesOfWorkspace(workspace.id).length;
    return 'Strategy ' + (used + 1);
  }

  function stamp() {
    return {
      id: Store.uid('st'),
      workspaceId: workspace.id,
      profileId: profile ? profile.id : null,
      name: nextName(),
      builtFrom: profile ? (profile.updatedAt || null) : null,
      createdAt: new Date().toISOString()
    };
  }

  /* The very first strategy. */
  function buildNew() {
    if (!answers || Business.isBlank(answers)) { return; }
    busy('Writing your strategy…');
    window.setTimeout(function () {
      var built = Strategy.generate(answers, Strategy.makeSeed());
      var fresh = stamp();
      fresh.seed = built.seed;
      fresh.sections = built.sections;
      fresh.updatedAt = fresh.createdAt;
      strategy = Store.addStrategy(fresh);
      notBusy();
      refresh();
      window.scrollTo(0, 0);
      toast('Your strategy is ready.');
    }, 420);
  }

  /* Build every part again, with a new seed, inside the same strategy. */
  function rebuild() {
    if (!strategy) { return; }
    if (Strategy.countEdited(strategy) > 0 &&
        !window.confirm('This writes every part again. The changes you made by hand will be lost. ' +
                        'Go ahead?')) {
      return;
    }
    busy('Writing a fresh version…');
    window.setTimeout(function () {
      var built = Strategy.generate(answers, Strategy.makeSeed());
      strategy.seed = built.seed;
      strategy.sections = built.sections;
      touch();
      notBusy();
      paintStrategy();
      toast('A fresh version is ready.');
    }, 420);
  }

  /* Build one part again, and leave the other eight alone. */
  function rebuildSection(key) {
    if (!strategy) { return; }
    var part = strategy.sections[key];
    if (part && part.edited &&
        !window.confirm('This part holds your own words. Write it again and they will be lost. ' +
                        'Go ahead?')) {
      return;
    }
    var section = Strategy.sectionAt(key);
    busy('Writing “' + (section ? section.title : 'this part') + '” again…');
    window.setTimeout(function () {
      strategy.sections[key] = {
        items: Strategy.buildOne(key, answers, Strategy.makeSeed()),
        edited: false
      };
      touch();
      notBusy();
      paintStrategy();
      toast((section ? section.title : 'That part') + ' was written again.');
    }, 320);
  }

  function touch() {
    strategy.updatedAt = new Date().toISOString();
    Store.updateStrategy(strategy);
  }

  /* ============================================================
     Painting the strategy
     ============================================================ */

  /* The title, the time, and the little badge that counts hand edits. */
  function paintHead() {
    $('strategyName').textContent = strategy.name;
    $('pageSub').textContent = businessName() + ' · built from your business profile';
    $('strategyMeta').textContent = 'Saved ' + prettyDate(strategy.updatedAt || strategy.createdAt) +
      ' · ' + Strategy.sections().length + ' parts';

    var edited = Strategy.countEdited(strategy);
    var badge = $('strategyBadge');
    badge.textContent = edited ? edited + (edited === 1 ? ' part edited' : ' parts edited') : 'Ready';
    badge.className = 'badge ' + (edited ? 'is-warn' : 'is-live');

    $('strategySource').textContent = 'Built from the business profile of this workspace' +
      (profile ? ' (saved ' + prettyDate(profile.updatedAt) + ')' : '') + '.';
  }

  function paintStrategy() {
    paintHead();
    paintStaleNote();
    paintPicker();
    paintSections();
  }

  /* If the business profile changed after this strategy was written,
     say so, and offer to write it again. */
  function paintStaleNote() {
    var now = profile ? (profile.updatedAt || null) : null;
    var then = strategy.builtFrom || null;
    var changed = now && then && now !== then;
    $('staleNote').hidden = !changed;
    if (!changed) { return; }

    var box = $('staleNote');
    box.innerHTML = '';
    box.appendChild(el('span', null,
      'Your business profile changed after this strategy was written. ' +
      'Regenerate to bring it up to date.'));
    var again = button('btn btn-quiet btn-sm', 'Regenerate');
    again.style.marginLeft = '10px';
    again.addEventListener('click', rebuild);
    box.appendChild(again);
  }

  function paintPicker() {
    var all = strategiesNewestFirst();
    var wrap = $('strategyPicker');
    wrap.hidden = all.length < 2;
    if (all.length < 2) { return; }

    var select = $('strategySelect');
    select.innerHTML = '';
    all.forEach(function (one) {
      var option = el('option', null, one.name + ' · ' + prettyDate(one.createdAt));
      option.value = one.id;
      select.appendChild(option);
    });
    select.value = strategy.id;
  }

  function pickFromList() {
    var found = Store.findStrategy($('strategySelect').value);
    if (!found) { return; }
    strategy = found;
    paintStrategy();
  }

  function paintPills() {
    var nav = $('pillNav');
    nav.innerHTML = '';
    Strategy.sections().forEach(function (section) {
      var link = el('a', 'pill', section.title);
      link.href = '#sec-' + section.key;
      nav.appendChild(link);
    });
  }

  function paintSections() {
    var host = $('strategySections');
    host.innerHTML = '';
    Strategy.sections().forEach(function (section) {
      host.appendChild(sectionCard(section));
    });
    paintPills();
  }

  function sectionCard(section) {
    var part = strategy.sections[section.key] || { items: [], edited: false };
    var card = el('section', 'card strategy-card');
    card.id = 'sec-' + section.key;

    /* ----- head ----- */
    var head = el('div', 'card-head');
    var words = el('div');
    words.appendChild(el('h3', null, section.title));
    words.appendChild(el('p', null, section.blurb));
    head.appendChild(words);

    var tools = el('div', 'card-tools');
    if (part.edited) { tools.appendChild(el('span', 'tag is-edited', 'Edited')); }

    var edit = button('btn btn-quiet btn-sm', 'Edit');
    edit.setAttribute('data-edit', '1');
    edit.addEventListener('click', function () { openEditor(card, section, part); });

    var again = button('btn btn-quiet btn-sm', 'Regenerate');
    again.setAttribute('data-regen', '1');
    again.addEventListener('click', function () { rebuildSection(section.key); });

    tools.appendChild(edit);
    tools.appendChild(again);
    head.appendChild(tools);
    card.appendChild(head);

    /* ----- the lines ----- */
    var list = el('div', 's-list');
    list.setAttribute('data-view', '1');
    if (!part.items.length) {
      list.appendChild(el('p', 'muted', 'Nothing here yet. Use Regenerate.'));
    }
    part.items.forEach(function (item) {
      var row = el('div', 's-item');
      row.appendChild(el('p', 's-label', item.label));
      row.appendChild(el('p', 's-text', item.text));
      list.appendChild(row);
    });
    card.appendChild(list);

    return card;
  }

  /* ============================================================
     Editing one part by hand
     ============================================================ */

  function openEditor(card, section, part) {
    var view = card.querySelector('[data-view]');
    if (card.querySelector('[data-edit-box]')) { return; }

    var box = el('div', 's-edit');
    box.setAttribute('data-edit-box', '1');
    var boxes = [];

    part.items.forEach(function (item, index) {
      var field = el('div', 's-edit-row');
      var id = 's-' + section.key + '-' + index;
      var label = el('label', 's-label', item.label);
      label.setAttribute('for', id);

      var input = el('textarea', 's-input');
      input.id = id;
      input.value = item.text;
      input.rows = Math.min(8, Math.max(3, Math.ceil(item.text.length / 52)));
      input.addEventListener('input', function () {
        input.style.height = 'auto';
        input.style.height = input.scrollHeight + 'px';
      });

      field.appendChild(label);
      field.appendChild(input);
      box.appendChild(field);
      boxes.push({ input: input, item: item });
    });

    var actions = el('div', 's-edit-actions');
    var save = button('btn btn-primary btn-sm', 'Save this part');
    save.setAttribute('data-save', '1');
    save.addEventListener('click', function () { saveEdits(card, section, part, boxes); });

    var cancel = button('btn btn-quiet btn-sm', 'Cancel');
    cancel.setAttribute('data-cancel', '1');
    cancel.addEventListener('click', function () { paintSections(); });

    actions.appendChild(save);
    actions.appendChild(cancel);
    box.appendChild(actions);

    view.hidden = true;
    card.appendChild(box);
    if (boxes.length) { boxes[0].input.focus(); }
  }

  function saveEdits(card, section, part, boxes) {
    var next = [];
    boxes.forEach(function (pair) {
      var text = String(pair.input.value || '').trim();
      if (hasText(text)) { next.push({ label: pair.item.label, text: text }); }
    });

    if (!next.length) {
      toast('Please keep at least one line.', 'warn');
      return;
    }

    var changed = next.length !== part.items.length;
    if (!changed) {
      changed = next.some(function (item, index) {
        return item.text !== part.items[index].text;
      });
    }

    part.items = next;
    if (changed) { part.edited = true; }
    touch();
    paintHead();
    paintSections();
    toast(changed ? 'Your words are saved.' : 'Nothing changed.');
  }

  /* ============================================================
     Copy as text
     ============================================================ */

  function copyText() {
    if (!strategy) { return; }
    var text = Strategy.toText(strategy);

    function fallback() {
      var box = el('textarea', 'copy-box');
      box.value = text;
      box.setAttribute('readonly', '');
      document.body.appendChild(box);
      box.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(box);
      toast(ok ? 'Copied. Paste it anywhere.' : 'Copying did not work here. Please select the text.',
        ok ? null : 'warn');
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('Copied. Paste it anywhere.');
      }, fallback);
    } else {
      fallback();
    }
  }

  /* ============================================================
     Delete
     ============================================================ */

  function removeCurrent() {
    if (!strategy) { return; }
    if (!window.confirm('Delete “' + strategy.name + '”? This cannot be undone.')) { return; }
    Store.removeStrategy(strategy.id);
    var left = strategiesNewestFirst();
    strategy = left.length ? left[0] : null;
    refresh();
    toast('That strategy was deleted.');
  }

  return { start: start };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function () { Page.start(); });
} else {
  Page.start();
}
