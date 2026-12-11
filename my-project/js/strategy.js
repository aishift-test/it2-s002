/* ============================================================
   ReachPilot AI — the marketing strategy engine (Stage 3)
   ------------------------------------------------------------
   This turns the answers from the Stage 2 business profile into a
   full marketing strategy: positioning, ideal customer, pain
   points, messaging, content pillars, formats, brand voice, calls
   to action, and a 30 day plan.

   There is no AI service and no server here. Every line is written
   by the rules in this file, using the client's own words wherever
   possible. That keeps it free, instant and private.

   "Regenerate" gives a different result each time, because a seed
   number decides which of the wording choices is used.
   ============================================================ */

var Strategy = (function () {

  /* ============================================================
     The nine parts of a strategy
     ============================================================ */

  var SECTIONS = [
    { key: 'positioning', title: 'Brand positioning',
      blurb: 'Where you sit, who you are for, and what makes you different.' },
    { key: 'customers',   title: 'Ideal customer',
      blurb: 'The one person every message is written for.' },
    { key: 'pains',       title: 'Pain points',
      blurb: 'What hurts, in their words, ranked by how much it matters.' },
    { key: 'messaging',   title: 'Messaging',
      blurb: 'Your one line, your core message, and the proof behind it.' },
    { key: 'pillars',     title: 'Content pillars',
      blurb: 'The five topics you keep coming back to.' },
    { key: 'formats',     title: 'Formats',
      blurb: 'Which kinds of content to make, and how often.' },
    { key: 'voice',       title: 'Brand voice',
      blurb: 'How you sound, the rules, and an example.' },
    { key: 'ctas',        title: 'Calls to action',
      blurb: 'Ready made lines that ask for the next step.' },
    { key: 'plan',        title: '30 day plan',
      blurb: 'Four weeks of work, in the order that matters.' }
  ];

  /* ============================================================
     Small helpers
     ============================================================ */

  function hasText(value) {
    return typeof value === 'string' && value.trim().length > 0;
  }

  /* Use the answer if there is one, otherwise a safe stand-in. */
  function or(value, fallback) {
    return hasText(value) ? value.trim() : fallback;
  }

  function list(value) {
    return Array.isArray(value) ? value.filter(hasText) : [];
  }

  function lowerFirst(text) {
    var s = String(text || '');
    if (!s) { return s; }
    /* Leave names and acronyms alone. */
    if (s.length > 1 && s[1] === s[1].toUpperCase() && /[A-Z]/.test(s[1])) { return s; }
    return s.charAt(0).toLowerCase() + s.slice(1);
  }

  function stripEnd(text) {
    return String(text || '').trim().replace(/[.!?\s]+$/, '');
  }

  function firstSentence(text) {
    var clean = String(text || '').trim();
    if (!clean) { return ''; }
    var match = clean.match(/^[\s\S]*?[.!?](\s|$)/);
    return match ? match[0].trim() : clean;
  }

  /* A repeatable random number maker. The same seed always gives
     the same result, so a strategy never changes on its own. */
  function seededRandom(seed) {
    var a = (Number(seed) || 1) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(options, random) {
    return options[Math.floor(random() * options.length) % options.length];
  }

  /* Pick a few different items out of a list. */
  function pickSome(options, count, random) {
    var copy = options.slice();
    var out = [];
    while (copy.length && out.length < count) {
      out.push(copy.splice(Math.floor(random() * copy.length), 1)[0]);
    }
    return out;
  }

  function makeSeed() {
    return Math.floor(Math.random() * 2000000000) + 1;
  }

  /* ============================================================
     Gather everything the profile told us, with safe fallbacks
     ============================================================ */

  function context(answers) {
    var a = answers || {};
    var tone = list(a.voice_tone);
    var channels = list(a.channels);
    var services = Array.isArray(a.services) ? a.services.filter(function (s) {
      return s && (hasText(s.name) || hasText(s.detail));
    }) : [];

    var niche = or(a.niche, 'the people you help');
    var toneList = tone.length ? tone : ['Friendly', 'Expert'];

    return {
      biz:      or(a.business_name, 'Your business'),
      type:     or(a.business_type, 'business'),
      what:     or(a.description, 'you help people get a result they want'),
      niche:    niche,
      specialism: or(a.specialism, ''),
      services: services,
      serviceNames: services.map(function (s) { return s.name; }).filter(hasText),
      who:      or(a.ideal_customer, niche),
      role:     or(a.customer_role, ''),
      size:     or(a.customer_size, ''),
      where:    or(a.where_they_are, ''),
      problem:  or(a.main_problem, 'the problem you solve'),
      symptoms: or(a.symptoms, ''),
      cost:     or(a.cost_of_problem, ''),
      offer:    or(a.main_offer, 'your main offer'),
      includes: or(a.offer_includes, ''),
      price:    or(a.offer_price, ''),
      promise:  or(a.guarantee, ''),
      cta:      or(a.call_to_action, 'get in touch'),
      tone:     toneList,
      toneWords: toneList.join(', ').toLowerCase(),
      use:      or(a.voice_use, ''),
      avoid:    or(a.voice_avoid, ''),
      voiceNotes: or(a.voice_notes, ''),
      goals:    list(a.goals),
      goal:     or(a.main_goal, 'grow the business'),
      target:   or(a.goal_target, ''),
      channels: channels.length ? channels : ['Email', 'LinkedIn']
    };
  }

  /* What the business is known for: the specialism, else the first
     service, else the main offer. */
  function focusOf(c) {
    if (c.specialism) { return lowerFirst(c.specialism); }
    if (c.serviceNames.length) { return lowerFirst(c.serviceNames[0]); }
    return lowerFirst(c.offer);
  }

  /* ============================================================
     1. Brand positioning
     ============================================================ */

  function buildPositioning(c, random) {
    var items = [];

    items.push({
      label: 'Positioning statement',
      text: 'For ' + c.niche + ', ' + c.biz + ' is the place to go for ' + focusOf(c) + '.'
    });

    items.push({
      label: 'Your category',
      text: 'You work in ' + lowerFirst(c.type) + '. People will compare you with others in ' +
        'that space, so say early what makes you different.'
    });

    items.push({
      label: 'Why you',
      text: c.specialism
        ? 'You are known for ' + lowerFirst(c.specialism) + '. That is the thing to lead with, ' +
          'before price and before features.'
        : 'Say clearly who you are for and who you are not for. A narrow promise is easier to ' +
          'trust than a wide one.'
    });

    items.push({
      label: 'Your promise',
      text: c.promise
        ? 'You promise: ' + stripEnd(c.promise) + '. Put this on your page and repeat it in every offer.'
        : 'Write one promise you can keep every time, then repeat it everywhere. A promise you ' +
          'keep is what turns a first buyer into a regular one.'
    });

    items.push({
      label: 'The line to keep',
      text: pick([
        c.biz + ' helps ' + c.niche + ' with ' + focusOf(c) + '.',
        c.biz + ' is built for ' + c.niche + ', and for ' + focusOf(c) + '.',
        'For ' + c.niche + ': ' + c.biz + ' makes ' + focusOf(c) + ' simple.'
      ], random)
    });

    return items;
  }

  /* ============================================================
     2. Ideal customer
     ============================================================ */

  function buildCustomers(c, random) {
    var items = [];

    items.push({ label: 'Who they are', text: c.who });

    if (c.role) { items.push({ label: 'Their role', text: c.role }); }
    if (c.size) { items.push({ label: 'Typical team size', text: c.size }); }

    items.push({
      label: 'Where to find them',
      text: c.where
        ? c.where + '. Spend your time in two of these places, not five.'
        : 'Start with ' + c.channels.slice(0, 2).join(' and ') + '. Two places, done well, beat five done badly.'
    });

    items.push({
      label: 'What they want most',
      text: stripEnd(c.goal) + '. Every message should move them one step closer to that.'
    });

    items.push({
      label: 'How to talk to them',
      text: 'Write to one person, not to a crowd. Use "you". Name the thing they are stuck on ' +
        'before you name what you sell.'
    });

    return items;
  }

  /* ============================================================
     3. Pain points
     ============================================================ */

  function buildPains(c, random) {
    var items = [];

    items.push({ label: 'Pain 1 — the main problem', text: stripEnd(c.problem) + '.' });

    if (c.symptoms) {
      items.push({ label: 'Pain 2 — how it shows up', text: c.symptoms });
    } else {
      items.push({
        label: 'Pain 2 — how it shows up',
        text: 'Write down the exact words they use when they are frustrated. Those words ' +
          'make the best opening lines for your content.'
      });
    }

    if (c.cost) {
      items.push({ label: 'Pain 3 — what it costs them', text: c.cost });
    } else {
      items.push({
        label: 'Pain 3 — what it costs them',
        text: 'Name the cost in time, money or confidence. A cost they can feel is stronger ' +
          'than a benefit they can only imagine.'
      });
    }

    items.push({
      label: 'Pain 4 — the hidden cost',
      text: 'The money is only part of it. This also costs time, energy and confidence, and it is ' +
        'the real reason ' + c.biz + ' exists.'
    });

    items.push({
      label: 'Pain 5 — what happens if nothing changes',
      text: 'Nothing changes on its own. ' + c.niche + ' keep hitting the same wall, and the gap ' +
        'between where they are and where they want to be gets wider.'
    });

    return items;
  }

  /* ============================================================
     4. Messaging
     ============================================================ */

  function buildMessaging(c, random) {
    var items = [];

    items.push({
      label: 'One line — say this first',
      text: c.biz + ': ' + c.offer + ' for ' + c.niche + '.'
    });

    items.push({
      label: 'Core message',
      text: c.biz + ' helps ' + c.niche + ' with ' + focusOf(c) +
        '. That is the whole message. Everything you publish should support it.'
    });

    var support = ['Built for ' + c.niche + '.'];
    if (c.includes) { support.unshift(stripEnd(firstSentence(c.includes)) + '.'); }
    if (c.promise) { support.push(stripEnd(c.promise) + '.'); }
    if (c.price) { support.push('Clear pricing: ' + c.price + '.'); }

    items.push({
      label: 'Three supporting messages',
      text: pickSome(support, Math.min(3, support.length), random)
        .map(function (line, i) { return (i + 1) + '. ' + line; }).join('\n')
    });

    items.push({
      label: 'Proof you can show',
      text: c.serviceNames.length
        ? 'Show your work through ' + c.serviceNames.join(', ') + '. One real example beats ten claims.'
        : 'Collect three short stories from people you have helped, and use them again and again.'
    });

    items.push({
      label: 'How to open a message',
      text: pick([
        'Start with the problem, not with yourself.',
        'Open with one sentence they would nod at, then explain.',
        'Lead with the result they want, then say how you get them there.'
      ], random)
    });

    return items;
  }

  /* ============================================================
     5. Content pillars
     ============================================================ */

  function buildPillars(c, random) {
    var items = [];
    var offerTopic = c.offer;

    items.push({
      label: 'Pillar 1 — The problem, out loud',
      text: 'What it covers: the thing your client is stuck on, named honestly.\n' +
        'Example topics:\n' +
        '• Why ' + c.niche + ' get stuck, and what to do first\n' +
        '• The mistake almost everyone makes at the start\n' +
        '• What this problem really costs over a year'
    });

    items.push({
      label: 'Pillar 2 — Teach your method',
      text: 'What it covers: ' + (c.serviceNames.length ? c.serviceNames.join(', ') : 'how you work') + '.\n' +
        'Example topics:\n' +
        '• A simple walkthrough of how ' + c.biz + ' works\n' +
        '• Three things to try this week\n' +
        '• What good looks like when it is done right'
    });

    items.push({
      label: 'Pillar 3 — Proof and stories',
      text: 'What it covers: real results and real people.\n' +
        'Example topics:\n' +
        '• A before and after story from a client\n' +
        '• What changed in the first two weeks\n' +
        '• The question clients always ask'
    });

    items.push({
      label: 'Pillar 4 — Behind the scenes',
      text: 'What it covers: how you think and how you work.\n' +
        'Example topics:\n' +
        (c.specialism
          ? '• Why ' + lowerFirst(c.specialism) + ' matters more than people think\n'
          : '• Why you do this work in the first place\n') +
        '• What you would tell someone just starting out\n' +
        '• A tool or habit that saves you time'
    });

    items.push({
      label: 'Pillar 5 — Your offer',
      text: 'What it covers: ' + offerTopic + '.\n' +
        'Example topics:\n' +
        '• Who ' + offerTopic + ' is for, and who it is not for\n' +
        '• What happens inside, step by step\n' +
        '• The most common question before someone joins'
    });

    return items;
  }

  /* ============================================================
     6. Formats
     ============================================================ */

  var FORMATS = [
    { needs: 'LinkedIn', label: 'LinkedIn text post',
      text: 'Three to five short lines, one idea, one question at the end. Four times a week.' },
    { needs: 'Instagram', label: 'Carousel',
      text: 'Five to seven slides that teach one small thing. Twice a week.' },
    { needs: 'Email', label: 'Newsletter',
      text: 'One story, one lesson, one ask. Every week, same day, same time.' },
    { needs: 'TikTok', label: 'Short vertical video',
      text: 'Under 45 seconds, first line spoken in the first two seconds. Three times a week.' },
    { needs: 'YouTube', label: 'Longer video',
      text: 'Five to ten minutes on one question your clients keep asking. Twice a month.' },
    { needs: 'Blog', label: 'Written article',
      text: 'One deeper piece that answers a searchable question. Twice a month.' },
    { needs: 'Podcast', label: 'Podcast or audio',
      text: 'One conversation a week. Cut it into three short clips for social.' },
    { needs: 'Events', label: 'Live event or workshop',
      text: 'One free session a month. Record it and reuse the best ten minutes.' },
    { needs: 'Referrals', label: 'Direct message',
      text: 'Ten personal messages a week to people who already know you. No copy and paste.' }
  ];

  function buildFormats(c, random) {
    var chosen = FORMATS.filter(function (f) { return c.channels.indexOf(f.needs) !== -1; });
    if (chosen.length < 4) {
      var extras = FORMATS.filter(function (f) { return chosen.indexOf(f) === -1; });
      chosen = chosen.concat(pickSome(extras, 4 - chosen.length, random));
    }
    chosen = chosen.slice(0, 5);

    var items = chosen.map(function (f) {
      return { label: f.label, text: f.text };
    });

    items.push({
      label: 'How much is enough',
      text: 'Two formats done every week will beat five done once. Pick your two, put them in your ' +
        'calendar, and keep going for the full 30 days before you change anything.'
    });

    return items;
  }

  /* ============================================================
     7. Brand voice
     ============================================================ */

  function buildVoice(c, random) {
    var items = [];

    items.push({
      label: 'Your voice, in a few words',
      text: c.tone.join(', ') + '.'
    });

    items.push({
      label: 'How to write',
      text: c.use
        ? 'Words and phrases you like: ' + stripEnd(c.use) + '. Use them often.'
        : 'Write the way you would explain it to one person across a table. Short sentences. ' +
          'Plain words.'
    });

    if (c.voiceNotes) {
      items.push({ label: 'Your own notes', text: c.voiceNotes });
    }

    items.push({
      label: 'Never write',
      text: c.avoid
        ? 'Avoid: ' + stripEnd(c.avoid) + '. These words cost you trust.'
        : 'Avoid hype. No "game changing", no "unlock", no "secret". Say what you mean.'
    });

    items.push({
      label: 'The rules',
      text: '1. One idea per paragraph.\n' +
        '2. Sentences under 20 words.\n' +
        '3. Use "you" more than "we".\n' +
        '4. Say the number if you have one.\n' +
        '5. Read it out loud. If you stumble, rewrite it.'
    });

    items.push({
      label: 'An example in your voice',
      text: pick([
        'Here is the simple version: ' + c.offer + ' gives ' + c.niche +
          ' a clear way forward, and you can start this week.',
        'You do not need a bigger audience. You need ' + c.niche +
          ' to understand what ' + c.offer + ' does for them.',
        'Most people do not need more information. They need ' + focusOf(c) +
          ', said plainly, by someone who has done it.'
      ], random)
    });

    return items;
  }

  /* ============================================================
     8. Calls to action
     ============================================================ */

  function buildCtas(c, random) {
    var ask = stripEnd(c.cta);
    var options = [
      'Ready to start? ' + ask + '.',
      ask + ' — no pressure, ask me anything first.',
      'Want in? ' + ask + '.',
      'Start this week: ' + ask + '.',
      'If this sounds like you, ' + lowerFirst(ask) + '.',
      'One step, that is all: ' + lowerFirst(ask) + '.'
    ];

    var items = pickSome(options, 4, random).map(function (line, i) {
      return { label: 'CTA ' + (i + 1), text: line };
    });

    items.push({
      label: 'Where to use them',
      text: 'End every post with one. Put your main one in your profile bio, at the foot of your ' +
        'newsletter, and on the last slide of every carousel. One ask at a time.'
    });

    items.push({
      label: 'The soft version',
      text: 'Not everyone is ready. Give them a smaller step too: "Follow for more on ' +
        lowerFirst(focusOf(c)) + '." That keeps them close until they are ready.'
    });

    return items;
  }

  /* ============================================================
     9. The 30 day plan
     ============================================================ */

  function buildPlan(c, random) {
    var channels = c.channels;
    var main = channels[0];
    var second = channels[1] || channels[0];
    var target = c.target ? ' Your target: ' + stripEnd(c.target) + '.' : '';

    var items = [];

    items.push({
      label: 'Week 1 — Set the foundation',
      text: 'Theme: get the basics right before you publish.' + target + '\n' +
        '• Write your one line and put it in your profile bio\n' +
        '• Pick your two channels: ' + main + ' and ' + second + '\n' +
        '• Make a list of 20 questions your clients ask\n' +
        '• Plan your first 8 posts from your content pillars\n' +
        '• Set up one place to collect emails'
    });

    items.push({
      label: 'Week 2 — Talk about the problem',
      text: 'Theme: name the problem better than anyone else.\n' +
        '• Publish 3 posts about the problem itself\n' +
        '• Tell one story about a client who had it\n' +
        '• Send your first ' + (channels.indexOf('Email') !== -1 ? 'newsletter' : 'update') + '\n' +
        '• Reply to every comment within a day\n' +
        '• Note which post got the most replies'
    });

    items.push({
      label: 'Week 3 — Teach and prove',
      text: 'Theme: show that you know what you are doing.\n' +
        '• Teach one thing from ' + (c.serviceNames.length ? c.serviceNames[0] : c.offer) + '\n' +
        '• Share a result, with the numbers if you have them\n' +
        '• Make one longer piece: a video, article or carousel\n' +
        '• Ask three past clients for a short few words about you\n' +
        '• Reuse your best post from week 2 in a new format'
    });

    items.push({
      label: 'Week 4 — Ask for the sale',
      text: 'Theme: make it easy to buy.' + target + '\n' +
        '• Publish 3 posts about ' + c.offer + '\n' +
        '• Every post ends with "' + stripEnd(c.cta) + '"\n' +
        '• Send 10 personal messages to people who already know you\n' +
        '• Make one clear post about who ' + c.offer + ' is not for\n' +
        '• Check your numbers against the ones from week 1'
    });

    items.push({
      label: 'Days 29 and 30 — Review',
      text: 'Theme: keep what worked, drop what did not.\n' +
        '• List the three posts that got the most replies\n' +
        '• Write down why you think they worked\n' +
        '• Pick the two formats you will keep for the next 30 days\n' +
        '• Set one number to beat next month\n' +
        '• Book the same time in your calendar again'
    });

    return items;
  }

  /* ============================================================
     Run a builder
     ============================================================ */

  var BUILDERS = {
    positioning: buildPositioning,
    customers:   buildCustomers,
    pains:       buildPains,
    messaging:   buildMessaging,
    pillars:     buildPillars,
    formats:     buildFormats,
    voice:       buildVoice,
    ctas:        buildCtas,
    plan:        buildPlan
  };

  function sections() { return SECTIONS; }

  function sectionKeys() {
    return SECTIONS.map(function (s) { return s.key; });
  }

  function sectionAt(key) {
    var found = SECTIONS.filter(function (s) { return s.key === key; });
    return found.length ? found[0] : null;
  }

  /* Build one part on its own. Used by "regenerate this part". */
  function buildOne(key, answers, seed) {
    var builder = BUILDERS[key];
    if (!builder) { return []; }
    return builder(context(answers), seededRandom(seed || makeSeed()));
  }

  /* Build the whole strategy. */
  function generate(answers, seed) {
    var c = context(answers);
    var useSeed = seed || makeSeed();
    var random = seededRandom(useSeed);
    var parts = {};

    SECTIONS.forEach(function (section) {
      parts[section.key] = {
        items: BUILDERS[section.key](c, random),
        edited: false
      };
    });

    return { seed: useSeed, sections: parts };
  }

  /* ============================================================
     A plain text copy, for the "copy" button
     ============================================================ */

  function toText(strategy) {
    if (!strategy || !strategy.sections) { return ''; }

    var lines = [strategy.name + ' — marketing strategy', ''];

    SECTIONS.forEach(function (section) {
      var part = strategy.sections[section.key];
      if (!part || !part.items || !part.items.length) { return; }
      lines.push(section.title.toUpperCase());
      part.items.forEach(function (item) {
        lines.push(item.label + ': ' + item.text);
      });
      lines.push('');
    });

    return lines.join('\n');
  }

  /* How many parts have been changed by hand. */
  function countEdited(strategy) {
    if (!strategy || !strategy.sections) { return 0; }
    return SECTIONS.filter(function (section) {
      var part = strategy.sections[section.key];
      return part && part.edited;
    }).length;
  }

  return {
    sections: sections,
    sectionKeys: sectionKeys,
    sectionAt: sectionAt,
    buildOne: buildOne,
    generate: generate,
    toText: toText,
    countEdited: countEdited,
    makeSeed: makeSeed
  };
})();
