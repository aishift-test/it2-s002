/* ============================================================
   ReachPilot AI — the lead generation content page (Stage 4)
   ------------------------------------------------------------
   What this page does:
     1. reads the Stage 2 business profile and the Stage 3 strategy,
     2. writes a pack of posts for Facebook and LinkedIn (js/content.js),
     3. lets the client read, change, regenerate, copy and delete them,
     4. draws a picture for any post and downloads it (js/post-image.js),
     5. keeps every pack linked to its workspace, in this browser.

   There is no server here and no AI service. Everything stays in
   this browser, under localStorage.
   ============================================================ */

var Page = (function () {

  var workspace = null;   // the workspace of the person signed in
  var profile = null;     // their Stage 2 business profile
  var answers = null;     // the cleaned answers inside that profile
  var strategy = null;    // their newest Stage 3 strategy, or null
  var pack = null;        // the content pack we are showing
  var filter = 'all';     // all | facebook | linkedin
  var imageOpts = {};     // remembered size and colours, per post id
  var openImages = {};    // which post pictures are open
  var toastTimer = 0;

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

  function hasText(value) {
    return String(value === undefined || value === null ? '' : value).trim() !== '';
  }

  function toast(message, kind) {
    var box = $('toast');
    box.className = 'toast is-on' + (kind ? ' is-' + kind : '');
    box.textContent = message;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { box.className = 'toast'; }, 2800);
  }

  function busy(message) {
    $('busyText').textContent = message || 'Working…';
    $('busyScreen').hidden = false;
  }

  function notBusy() { $('busyScreen').hidden = true; }

  function prettyDate(iso) {
    if (!iso) { return 'just now'; }
    var when = new Date(iso);
    if (isNaN(when.getTime())) { return 'just now'; }
    return when.toLocaleString([], {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  }

  function copyToClipboard(text, done) {
    function fallback() {
      var box = el('textarea', 'copy-box');
      box.value = text;
      box.setAttribute('readonly', '');
      document.body.appendChild(box);
      box.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(box);
      done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(); });
    } else {
      fallback();
    }
  }

  /* ============================================================
     Getting started
     ============================================================ */

  function start() {
    workspace = Auth.currentWorkspace();
    if (!workspace) { return; }

    profile = Business.current();
    answers = profile ? Business.cleanAnswers(profile.answers) : null;

    var strategies = Store.strategiesOfWorkspace(workspace.id).slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
    strategy = strategies.length ? strategies[0] : null;

    var packs = packsNewestFirst();
    if (packs.length) { pack = packs[0]; }

    $('generateButton').addEventListener('click', buildNew);
    $('regenerateButton').addEventListener('click', rebuildAll);
    $('copyAllButton').addEventListener('click', copyAll);
    $('newButton').addEventListener('click', buildNew);
    $('deleteButton').addEventListener('click', removePack);
    $('packSelect').addEventListener('change', pickFromList);
    $('platformChips').addEventListener('click', togglePlatformChip);

    $('filterNav').addEventListener('click', function (event) {
      var pill = event.target.closest ? event.target.closest('[data-filter]') : null;
      if (!pill) { return; }
      event.preventDefault();
      filter = pill.getAttribute('data-filter');
      paintPack();
    });

    $('postList').addEventListener('click', onCardClick);
    $('postList').addEventListener('change', onCardChange);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { paintOpenImages(); });
    }

    refresh();
  }

  function packsNewestFirst() {
    return Store.contentsOfWorkspace(workspace.id).slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }

  /* ============================================================
     Which screen to show
     ============================================================ */

  function refresh() {
    var blank = !answers || Business.isBlank(answers);

    $('noProfile').hidden = !blank;
    if (blank) {
      $('emptyState').hidden = true;
      $('packView').hidden = true;
      $('pageSub').textContent = 'You need a business profile first';
      return;
    }

    $('noStrategyNote').hidden = !!strategy;

    var all = packsNewestFirst();
    if (!pack || !Store.findContent(pack.id)) {
      pack = all.length ? all[0] : null;
    }

    if (!pack) {
      $('emptyState').hidden = false;
      $('packView').hidden = true;
      $('pageSub').textContent = businessName() + ' · ready when you are';
      return;
    }

    $('emptyState').hidden = true;
    $('packView').hidden = false;
    paintPack();
  }

  function businessName() {
    var name = answers ? String(answers.business_name || '').trim() : '';
    return name || 'Your business';
  }

  /* ============================================================
     Writing a pack
     ============================================================ */

  function chosenPlatforms() {
    var on = [];
    Array.prototype.forEach.call($('platformChips').querySelectorAll('.chip'), function (chip) {
      if (chip.classList.contains('is-on')) { on.push(chip.getAttribute('data-platform')); }
    });
    return on;
  }

  function togglePlatformChip(event) {
    var chip = event.target.closest ? event.target.closest('.chip') : null;
    if (!chip) { return; }
    var on = !chip.classList.contains('is-on');
    chip.classList.toggle('is-on', on);
    chip.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function packName() {
    return 'Content pack ' + (Store.contentsOfWorkspace(workspace.id).length + 1);
  }

  function buildNew() {
    if (!answers || Business.isBlank(answers)) { return; }

    var platforms = chosenPlatforms();
    if (!platforms.length) {
      toast('Pick Facebook or LinkedIn first.', 'warn');
      return;
    }
    var perPlatform = Number($('perPlatform').value) || 3;

    busy('Writing your posts…');
    window.setTimeout(function () {
      var built = Content.buildPack(answers, strategy, {
        seed: Content.makeSeed(), platforms: platforms, perPlatform: perPlatform
      });

      var fresh = {
        id: Store.uid('lc'),
        workspaceId: workspace.id,
        profileId: profile ? profile.id : null,
        strategyId: strategy ? strategy.id : null,
        name: packName(),
        seed: built.seed,
        angles: built.angles,
        posts: built.posts.map(stamp),
        builtFrom: profile ? (profile.updatedAt || null) : null,
        createdAt: new Date().toISOString()
      };
      fresh.updatedAt = fresh.createdAt;

      pack = Store.addContent(fresh);
      filter = 'all';
      openImages = {};
      notBusy();
      refresh();
      window.scrollTo(0, 0);
      toast(fresh.posts.length + ' posts are ready.');
    }, 420);
  }

  function stamp(post) {
    post.id = Store.uid('po');
    return post;
  }

  function rebuildAll() {
    if (!pack) { return; }
    if (Content.countEdited(pack) > 0 &&
        !window.confirm('This writes every post again. The changes you made by hand will be lost. ' +
                        'Go ahead?')) {
      return;
    }
    busy('Writing fresh posts…');
    window.setTimeout(function () {
      var platforms = [];
      Content.platforms.forEach(function (p) {
        if (Content.countPlatform(pack, p.key)) { platforms.push(p.key); }
      });
      var perPlatform = Content.countPlatform(pack, platforms[0]);

      var built = Content.buildPack(answers, strategy, {
        seed: Content.makeSeed(), platforms: platforms, perPlatform: perPlatform
      });

      pack.seed = built.seed;
      pack.angles = built.angles;
      pack.posts = built.posts.map(stamp);
      touch();
      openImages = {};
      notBusy();
      paintPack();
      toast('Fresh posts are ready.');
    }, 420);
  }

  function rebuildPost(index) {
    if (!pack) { return; }
    var post = pack.posts[index];
    if (!post) { return; }
    if (post.edited &&
        !window.confirm('This post holds your own words. Write it again and they will be lost. ' +
                        'Go ahead?')) {
      return;
    }

    busy('Writing that post again…');
    window.setTimeout(function () {
      var fresh = Content.buildOne(post.angle, post.platform, answers, strategy,
        Content.makeSeed());
      if (fresh) {
        fresh.id = post.id;
        fresh.status = post.status;
        pack.posts[index] = fresh;
        touch();
      }
      notBusy();
      paintPack();
      toast('That post was written again.');
    }, 320);
  }

  function touch() {
    pack.updatedAt = new Date().toISOString();
    Store.updateContent(pack);
  }

  function removePack() {
    if (!pack) { return; }
    if (!window.confirm('Delete “' + pack.name + '” and all of its posts? This cannot be undone.')) {
      return;
    }
    Store.removeContent(pack.id);
    var left = packsNewestFirst();
    pack = left.length ? left[0] : null;
    openImages = {};
    refresh();
    toast('That pack was deleted.');
  }

  function pickFromList() {
    var found = Store.findContent($('packSelect').value);
    if (!found) { return; }
    pack = found;
    openImages = {};
    paintPack();
  }

  /* ============================================================
     Painting the pack
     ============================================================ */

  function paintPack() {
    paintHead();
    paintFilters();
    paintList();
  }

  function paintHead() {
    $('packName').textContent = pack.name;
    $('pageSub').textContent = businessName() + ' · written from your profile and strategy';
    $('packMeta').textContent = 'Saved ' + prettyDate(pack.updatedAt || pack.createdAt) +
      ' · ' + pack.posts.length + ' posts';

    var edited = Content.countEdited(pack);
    var badge = $('packBadge');
    badge.textContent = edited ? edited + (edited === 1 ? ' post edited' : ' posts edited') : 'Ready';
    badge.className = 'badge ' + (edited ? 'is-warn' : 'is-live');

    $('packSource').textContent = strategy
      ? 'From the business profile and the strategy “' + strategy.name + '” of this workspace.'
      : 'From the business profile of this workspace. There is no strategy yet.';

    var all = packsNewestFirst();
    $('packPicker').hidden = all.length < 2;
    if (all.length < 2) { return; }

    var select = $('packSelect');
    select.innerHTML = '';
    all.forEach(function (one) {
      var option = el('option', null, one.name + ' · ' + one.posts.length + ' posts · ' +
        prettyDate(one.createdAt));
      option.value = one.id;
      select.appendChild(option);
    });
    select.value = pack.id;
  }

  function paintFilters() {
    var nav = $('filterNav');
    nav.innerHTML = '';

    var options = [{ key: 'all', title: 'All', count: pack.posts.length }];
    Content.platforms.forEach(function (platform) {
      var count = Content.countPlatform(pack, platform.key);
      if (count) { options.push({ key: platform.key, title: platform.title, count: count }); }
    });

    options.forEach(function (option) {
      var pill = el('a', 'pill' + (filter === option.key ? ' is-on' : ''),
        option.title + ' · ' + option.count);
      pill.href = '#' + option.key;
      pill.setAttribute('data-filter', option.key);
      nav.appendChild(pill);
    });
  }

  function visiblePosts() {
    return pack.posts.map(function (post, index) {
      return { post: post, index: index };
    }).filter(function (row) {
      return filter === 'all' || row.post.platform === filter;
    });
  }

  function paintList() {
    var host = $('postList');
    host.innerHTML = '';

    var rows = visiblePosts();
    if (!rows.length) {
      var empty = el('div', 'card');
      empty.appendChild(el('p', 'empty-title', 'No posts here'));
      empty.appendChild(el('p', 'muted', 'Try another filter.'));
      host.appendChild(empty);
      return;
    }

    rows.forEach(function (row) { host.appendChild(postCard(row.post, row.index)); });
    paintOpenImages();
  }

  function platformOf(key) {
    return Content.platformAt(key);
  }

  function postCard(post, index) {
    var platform = platformOf(post.platform);
    var angle = Content.angleAt(post.angle);

    var card = el('article', 'card post-card');
    card.setAttribute('data-post', String(index));
    card.id = 'post-' + post.id;

    /* ----- the top row ----- */
    var head = el('div', 'post-head');
    var tags = el('div', 'post-tags-row');
    tags.appendChild(el('span', 'plat is-' + post.platform, platform ? platform.title : ''));
    tags.appendChild(el('span', 'angle-tag', angle ? angle.title : ''));
    if (post.edited) { tags.appendChild(el('span', 'tag is-edited', 'Edited')); }
    if (post.status === 'used') { tags.appendChild(el('span', 'tag is-used', 'Used')); }
    head.appendChild(tags);

    var tools = el('div', 'card-tools');
    var useBtn = button('btn btn-quiet btn-sm', post.status === 'used' ? 'Not used' : 'Mark used', 'used');
    tools.appendChild(button('btn btn-quiet btn-sm', 'Edit', 'edit'));
    tools.appendChild(button('btn btn-quiet btn-sm', 'Regenerate', 'regen'));
    tools.appendChild(button('btn btn-quiet btn-sm', 'Copy', 'copy'));
    tools.appendChild(button('btn btn-quiet btn-sm', 'Picture', 'image'));
    tools.appendChild(useBtn);
    head.appendChild(tools);
    card.appendChild(head);

    /* ----- the post itself ----- */
    var view = el('div', 'post-view');
    view.setAttribute('data-view', '1');

    Content.postLines(post).forEach(function (line, i, all) {
      var isFirst = i === 0;
      var isLast = i === all.length - 1;
      var cls = 'post-line' + (isFirst ? ' post-hook' : '') + (isLast ? ' post-ask' : '');
      view.appendChild(el('p', cls, (isLast ? '👉 ' : '') + line));
    });

    if (post.hashtags && post.hashtags.length) {
      view.appendChild(el('p', 'post-hashtags', post.hashtags.join(' ')));
    }
    if (post.note) {
      view.appendChild(el('p', 'post-note', post.note));
    }

    var words = Content.postLines(post).join(' ').split(/\s+/).length;
    view.appendChild(el('p', 'post-count', words + ' words · ' +
      (platform ? platform.title : '') + ' · ' + post.hashtags.length + ' hashtags'));

    card.appendChild(view);

    /* ----- the picture ----- */
    var picture = el('div', 'post-image');
    picture.setAttribute('data-image-box', '1');
    picture.hidden = !openImages[post.id];

    var canvas = document.createElement('canvas');
    canvas.className = 'post-canvas';
    picture.appendChild(canvas);

    var controls = el('div', 'image-controls');
    controls.appendChild(selectField('Size', 'size', PostImage.sizes, imageOptions(post).size,
      function (item) { return item.name + ' · ' + item.hint; }));
    controls.appendChild(selectField('Colours', 'palette', PostImage.palettes,
      imageOptions(post).palette, function (item) { return item.name; }));
    picture.appendChild(controls);

    var imageActions = el('div', 's-edit-actions');
    imageActions.appendChild(button('btn btn-primary btn-sm', 'Download picture', 'download'));
    imageActions.appendChild(button('btn btn-quiet btn-sm', 'Copy alt text', 'alt'));
    picture.appendChild(imageActions);
    picture.appendChild(el('p', 'hint',
      'The picture is a design made from your own words. It is not a photo.'));

    card.appendChild(picture);

    return card;
  }

  function selectField(label, what, items, current, labelOf) {
    var wrap = el('div', 'image-field');
    var id = 'img-' + what + '-' + Math.random().toString(36).slice(2, 7);
    var lab = el('label', null, label);
    lab.setAttribute('for', id);
    wrap.appendChild(lab);

    var select = document.createElement('select');
    select.id = id;
    select.setAttribute('data-img', what);
    Object.keys(items).forEach(function (key) {
      var option = el('option', null, labelOf(items[key]));
      option.value = items[key].key;
      select.appendChild(option);
    });
    select.value = current;
    wrap.appendChild(select);
    return wrap;
  }

  /* ============================================================
     Changes on a card
     ============================================================ */

  function cardIndex(card) { return Number(card.getAttribute('data-post')); }

  function onCardClick(event) {
    var btn = event.target.closest ? event.target.closest('[data-do]') : null;
    if (!btn) { return; }
    var card = btn.closest('.post-card');
    if (!card) { return; }

    var index = cardIndex(card);
    var post = pack.posts[index];
    if (!post) { return; }

    var what = btn.getAttribute('data-do');
    if (what === 'edit') { openEditor(card, post); }
    else if (what === 'regen') { rebuildPost(index); }
    else if (what === 'copy') { copyPost(post); }
    else if (what === 'image') { toggleImage(card, post); }
    else if (what === 'download') { downloadImage(post); }
    else if (what === 'alt') { copyAlt(post); }
    else if (what === 'used') { toggleUsed(post); }
    else if (what === 'save') { saveEdits(card, post); }
    else if (what === 'cancel') { paintPack(); }
  }

  function onCardChange(event) {
    var field = event.target;
    if (!field.getAttribute || !field.getAttribute('data-img')) { return; }
    var card = field.closest('.post-card');
    if (!card) { return; }

    var post = pack.posts[cardIndex(card)];
    if (!post) { return; }

    var opts = imageOptions(post);
    opts[field.getAttribute('data-img')] = field.value;
    imageOpts[post.id] = opts;
    paintImage(card, post);
  }

  function imageOptions(post) {
    if (!imageOpts[post.id]) {
      imageOpts[post.id] = { size: 'square', palette: 'indigo' };
    }
    return imageOpts[post.id];
  }

  function toggleImage(card, post, index) {
    var box = card.querySelector('[data-image-box]');
    var on = box.hidden;
    box.hidden = !on;
    openImages[post.id] = on;
    if (on) { paintImage(card, post); }
  }

  function paintImage(card, post) {
    var canvas = card.querySelector('canvas');
    if (!canvas || !canvas.getContext) { return; }
    PostImage.draw(canvas, post.image, imageOptions(post));
  }

  function paintOpenImages() {
    Object.keys(openImages).forEach(function (id) {
      if (!openImages[id]) { return; }
      var card = document.getElementById('post-' + id);
      if (!card) { return; }
      var index = cardIndex(card);
      if (pack.posts[index]) { paintImage(card, pack.posts[index]); }
    });
  }

  function downloadImage(post) {
    var name = PostImage.download(post.image, imageOptions(post));
    toast('Saved as ' + name);
  }

  function copyAlt(post) {
    copyToClipboard(post.image.alt || '', function (ok) {
      toast(ok ? 'Alt text copied.' : 'Copying did not work here.', ok ? null : 'warn');
    });
  }

  function copyPost(post) {
    copyToClipboard(Content.toPostText(post), function (ok) {
      toast(ok ? 'The post is on your clipboard.' : 'Copying did not work here.',
        ok ? null : 'warn');
    });
  }

  function copyAll() {
    if (!pack) { return; }
    copyToClipboard(Content.toText(pack), function (ok) {
      toast(ok ? 'All the posts are on your clipboard.' : 'Copying did not work here.',
        ok ? null : 'warn');
    });
  }

  function toggleUsed(post) {
    post.status = post.status === 'used' ? 'new' : 'used';
    touch();
    paintPack();
    toast(post.status === 'used' ? 'Marked as used.' : 'Marked as not used.');
  }

  /* ============================================================
     Editing a post by hand
     ============================================================ */

  function lineLabel(i, total) {
    if (i === 0) { return 'The first line — the hook'; }
    if (i === total - 1) { return 'The last line — the call to action'; }
    return 'Line ' + (i + 1);
  }

  function openEditor(card, post) {
    if (card.querySelector('[data-edit-box]')) { return; }

    var view = card.querySelector('[data-view]');
    var box = el('div', 'post-edit');
    box.setAttribute('data-edit-box', '1');

    var lines = Content.postLines(post);

    lines.forEach(function (line, i) {
      var field = el('div', 's-edit-row');
      var id = 'p-' + post.id + '-' + i;
      var label = el('label', 's-label', lineLabel(i, lines.length));
      label.setAttribute('for', id);

      var input = el('textarea', 's-input');
      input.id = id;
      input.setAttribute('data-line', String(i));
      input.value = line;
      input.rows = Math.min(8, Math.max(3, Math.ceil(line.length / 52)));
      input.addEventListener('input', function () {
        input.style.height = 'auto';
        input.style.height = input.scrollHeight + 'px';
      });

      field.appendChild(label);
      field.appendChild(input);
      box.appendChild(field);
    });

    var tagField = el('div', 's-edit-row');
    var tagLabel = el('label', 's-label', 'Hashtags');
    tagLabel.setAttribute('for', 'tags-' + post.id);
    var tagInput = el('input', 's-input s-input-single');
    tagInput.id = 'tags-' + post.id;
    tagInput.type = 'text';
    tagInput.setAttribute('data-tags', '1');
    tagInput.value = (post.hashtags || []).join(' ');
    tagField.appendChild(tagLabel);
    tagField.appendChild(tagInput);
    box.appendChild(tagField);

    var actions = el('div', 's-edit-actions');
    var save = button('btn btn-primary btn-sm', 'Save this post', 'save');
    var cancel = button('btn btn-quiet btn-sm', 'Cancel', 'cancel');
    actions.appendChild(save);
    actions.appendChild(cancel);
    box.appendChild(actions);

    view.hidden = true;
    card.appendChild(box);
    var first = box.querySelector('textarea');
    if (first) { first.focus(); }
  }

  function saveEdits(card, post) {
    var boxes = card.querySelectorAll('[data-line]');
    var lines = [];
    Array.prototype.forEach.call(boxes, function (b) {
      var text = String(b.value || '').trim();
      if (text) { lines.push(text); }
    });

    if (lines.length < 2) {
      toast('Keep at least a first line and a call to action.', 'warn');
      return;
    }

    post.hook = lines[0];
    post.cta = lines[lines.length - 1];
    post.body = lines.slice(0, lines.length - 1);

    var tagBox = card.querySelector('[data-tags]');
    post.hashtags = parseTags(tagBox ? tagBox.value : '');
    post.edited = true;

    touch();
    paintPack();
    toast('Your post is saved.');
  }

  function parseTags(text) {
    return String(text || '').split(/[\s,]+/).filter(hasText).map(function (tag) {
      var clean = tag.replace(/[^A-Za-z0-9_#]/g, '');
      if (!clean) { return ''; }
      return clean.charAt(0) === '#' ? clean : '#' + clean;
    }).filter(hasText).slice(0, 6);
  }

  return { start: start };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function () { Page.start(); });
} else {
  Page.start();
}
