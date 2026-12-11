/* ============================================================
   ReachPilot AI — the lead generation content engine (Stage 4)
   ------------------------------------------------------------
   This writes ready to publish posts for Facebook and LinkedIn.

   It reads two things:
     1. the Stage 2 business profile — the client's own words,
     2. the Stage 3 strategy — their message and their calls to action.
   So the posts always sound like the same business.

   There is no AI service here and no server. Every line comes from
   the rules below. A seed number decides which wording is chosen,
   so "Regenerate" gives a different post, and the same seed always
   gives the same one back.

   Two rules hold for every post:
     - it uses the client's own answers, never invented facts,
     - it ends with a call to action. That is the whole point of
       lead generation content.
   ============================================================ */

var Content = (function () {

  /* ============================================================
     The two platforms
     ============================================================ */

  var PLATFORMS = [
    { key: 'facebook', title: 'Facebook',
      blurb: 'Short and friendly. Two or three lines, then the ask.' },
    { key: 'linkedin', title: 'LinkedIn',
      blurb: 'Longer and professional. A point, the reason, then the ask.' }
  ];

  /* ============================================================
     The six angles a post can take
     ============================================================ */

  var ANGLES = [
    { key: 'problem',  title: 'Problem',
      blurb: 'Name the pain your customer feels.' },
    { key: 'signs',    title: 'Signs',
      blurb: 'A short checklist: how to tell if they need you.' },
    { key: 'proof',    title: 'Proof',
      blurb: 'Show what changes when they work with you.' },
    { key: 'offer',    title: 'Offer',
      blurb: 'Put your main offer in front of them, price and all.' },
    { key: 'story',    title: 'Story',
      blurb: 'Before and after, in three lines.' },
    { key: 'question', title: 'Question',
      blurb: 'Ask something easy to answer. Comments are leads too.' }
  ];

  /* ============================================================
     Small helpers
     ============================================================ */

  function hasText(value) {
    return typeof value === 'string' && value.trim().length > 0;
  }

  function or(value, fallback) {
    return hasText(value) ? value.trim() : fallback;
  }

  function list(value) {
    return Array.isArray(value) ? value.filter(hasText) : [];
  }

  /* Leave names and acronyms alone. */
  function lowerFirst(text) {
    var s = String(text || '');
    if (!s) { return s; }
    if (s.length > 1 && /[A-Z]/.test(s[1])) { return s; }
    return s.charAt(0).toLowerCase() + s.slice(1);
  }

  function upperFirst(text) {
    var s = String(text || '');
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  function stripEnd(text) {
    return String(text || '').trim().replace(/[.!?\s]+$/, '');
  }

  /* Cut a long line down to something that fits on a picture. */
  function shorten(text, max) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    if (s.length <= max) { return s; }
    var cut = s.slice(0, max);
    var space = cut.lastIndexOf(' ');
    if (space > max * 0.5) { cut = cut.slice(0, space); }
    return cut.replace(/[,;:.\-–—]+$/, '') + '…';
  }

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
     Reading the Stage 2 answers and the Stage 3 strategy
     ============================================================ */

  /* Find one line inside a strategy part, by its label. */
  function strategyLine(strategy, key, label) {
    if (!strategy || !strategy.sections || !strategy.sections[key]) { return ''; }
    var found = strategy.sections[key].items.filter(function (item) {
      return item && item.label === label;
    });
    return found.length && hasText(found[0].text) ? found[0].text.trim() : '';
  }

  /* Every "CTA 1", "CTA 2" line the strategy wrote. */
  function strategyCtas(strategy) {
    if (!strategy || !strategy.sections || !strategy.sections.ctas) { return []; }
    return strategy.sections.ctas.items.filter(function (item) {
      return item && /^CTA \d+$/.test(item.label) && hasText(item.text);
    }).map(function (item) { return item.text.trim(); });
  }

  function context(answers, strategy) {
    var a = answers || {};
    var tone = list(a.voice_tone);
    var services = Array.isArray(a.services) ? a.services.filter(function (s) {
      return s && (hasText(s.name) || hasText(s.detail));
    }) : [];

    var niche = or(a.niche, 'the people you help');

    return {
      biz:          or(a.business_name, 'Your business'),
      type:         or(a.business_type, 'business'),
      what:         or(a.description, 'you help people get a result they want'),
      niche:        niche,
      specialism:   or(a.specialism, ''),
      serviceNames: services.map(function (s) { return s.name; }).filter(hasText),
      who:          or(a.ideal_customer, niche),
      role:         or(a.customer_role, ''),
      where:        or(a.where_they_are, ''),
      problem:      or(a.main_problem, 'the problem you solve'),
      symptoms:     or(a.symptoms, ''),
      cost:         or(a.cost_of_problem, ''),
      offer:        or(a.main_offer, 'your main offer'),
      includes:     or(a.offer_includes, ''),
      price:        or(a.offer_price, ''),
      promise:      or(a.guarantee, ''),
      cta:          or(a.call_to_action, 'get in touch'),
      tone:         tone.length ? tone : ['Friendly', 'Expert'],
      use:          or(a.voice_use, ''),
      avoid:        or(a.voice_avoid, ''),
      goals:        list(a.goals),
      goal:         or(a.main_goal, 'grow the business'),
      target:       or(a.goal_target, ''),
      channels:     list(a.channels),
      /* Which answers were really given, and which are just stand-ins.
         Hashtags and headlines only come from real answers. */
      filled: {
        niche:      hasText(a.niche),
        specialism: hasText(a.specialism),
        type:       hasText(a.business_type),
        offer:      hasText(a.main_offer),
        goals:      list(a.goals).length > 0,
        problem:    hasText(a.main_problem)
      },
      oneLine:      strategyLine(strategy, 'messaging', 'One line — say this first'),
      coreMessage:  strategyLine(strategy, 'messaging', 'Core message'),
      promiseLine:  strategyLine(strategy, 'positioning', 'Your promise'),
      asks:         strategyCtas(strategy)
    };
  }

  /* What the business is known for: the specialism, else the first
     service, else the main offer. */
  function focusOf(c) {
    if (c.specialism) { return c.specialism; }
    if (c.serviceNames.length) { return c.serviceNames[0]; }
    return c.offer;
  }

  /* ============================================================
     The last line of every post: the ask
     ============================================================ */

  var SOFT_ASKS = [
    'Follow along if this is your world.',
    'Send me a message and tell me where you are stuck.',
    'Comment below and I will answer every one.',
    'Save this for the next time it happens.'
  ];

  function askFor(c, random) {
    var pool = c.asks.map(stripEnd);
    if (hasText(c.cta)) { pool.push(stripEnd(c.cta)); }
    pool.push(SOFT_ASKS[0]);
    if (c.asks.length < 2) { pool = pool.concat(SOFT_ASKS.slice(1)); }

    var chosen = pick(pool, random);
    return /[.!?]$/.test(chosen) ? chosen : chosen + '.';
  }

  /* ============================================================
     Hashtags
     ============================================================ */

  var STOP = ['the', 'and', 'for', 'with', 'that', 'this', 'your', 'you', 'who', 'want',
    'wants', 'need', 'needs', 'from', 'into', 'their', 'they', 'have', 'has', 'are', 'was',
    'our', 'out', 'not', 'but', 'can', 'will', 'more', 'most', 'get', 'gets', 'people',
    'business', 'help', 'helps', 'when', 'what', 'how', 'why', 'all', 'any', 'new', 'one',
    'two', 'day', 'days', 'time', 'like', 'just', 'about', 'them', 'then', 'than'];

  function tagify(text) {
    var words = String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
      .filter(function (w) { return w.length > 2 && STOP.indexOf(w) === -1; });
    if (!words.length) { return ''; }
    return '#' + words.slice(0, 2).map(function (w) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join('');
  }

  function hashtagsFor(c, platform, random) {
    var pool = [];

    /* Only from answers the client really gave. A stand-in word
       like "your main offer" would make a silly hashtag. */
    var fromAnswers = [];
    if (c.filled.niche) { fromAnswers.push(c.niche); }
    if (c.filled.specialism) { fromAnswers.push(c.specialism); }
    if (c.filled.type) { fromAnswers.push(c.type); }
    if (c.filled.offer) { fromAnswers.push(c.offer); }
    if (c.filled.goals) { fromAnswers = fromAnswers.concat(c.goals); }

    fromAnswers.forEach(function (text) {
      var tag = tagify(text);
      if (tag && tag.length > 3 && tag.length <= 26) { pool.push(tag); }
    });

    var seen = {};
    var out = pool.filter(function (tag) {
      if (seen[tag]) { return false; }
      seen[tag] = true;
      return true;
    });

    var brand = tagify(c.biz);
    if (brand && out.indexOf(brand) === -1) { out.unshift(brand); }

    var generic = ['#SmallBusiness', '#Marketing', '#Business', '#Growth'];
    var i = 0;
    while (out.length < 3 && i < generic.length) {
      if (out.indexOf(generic[i]) === -1) { out.push(generic[i]); }
      i++;
    }

    return out.slice(0, platform === 'linkedin' ? 4 : 3);
  }

  /* ============================================================
     The six posts
     ============================================================ */

  function buildProblem(c, platform, random) {
    var long = platform === 'linkedin';

    var hook = pick(long ? [
      'The problem is almost never effort.',
      'Let me describe a week I hear about a lot.',
      'Nobody talks about this part. So I will.',
      'If this sounds like your week, you are not alone.'
    ] : [
      'Sound familiar?',
      'Let me describe your week.',
      'Quick one for you.',
      'This is the part nobody talks about.'
    ], random);

    var body = [hook, upperFirst(stripEnd(c.problem)) + '.'];
    if (hasText(c.symptoms)) {
      body.push('How it shows up: ' + upperFirst(stripEnd(c.symptoms)) + '.');
    }
    if (long && hasText(c.cost)) {
      body.push('What it costs: ' + upperFirst(stripEnd(c.cost)) + '.');
    }
    body.push('What I do about it: ' + upperFirst(stripEnd(c.what)) + '.');

    return {
      hook: hook,
      body: body,
      cta: askFor(c, random),
      note: ''
    };
  }

  function buildSigns(c, platform, random) {
    var long = platform === 'linkedin';

    var hook = pick(long ? [
      'Three signs you might need ' + lowerFirst(focusOf(c)) + ':',
      'How to tell if this is your problem.',
      'A quick checklist. Count how many are true.'
    ] : [
      'Three signs, quick check:',
      'How to tell if you need this.',
      'Count how many of these are true.'
    ], random);

    var body = [hook];
    var n = 0;

    n++; body.push(n + '. ' + upperFirst(stripEnd(c.problem)) + '.');
    if (hasText(c.symptoms)) {
      n++; body.push(n + '. It shows up like this: ' + upperFirst(stripEnd(c.symptoms)) + '.');
    }
    if (long && hasText(c.cost)) {
      n++; body.push(n + '. And it costs you: ' + upperFirst(stripEnd(c.cost)) + '.');
    }
    if (n < 3) { n++; body.push(n + '. You have tried the obvious fixes and they did not hold.'); }

    body.push('Two or more? That is the point to get help.');

    return { hook: hook, body: body, cta: askFor(c, random), note: '' };
  }

  function buildProof(c, platform, random) {
    var long = platform === 'linkedin';

    var hook = pick(long ? [
      'What actually changes when we work together:',
      'People ask what they get at the end. Here it is.',
      'Forget the features. Here is the difference.'
    ] : [
      'What you actually get:',
      'Here is what changes.',
      'The bit people ask about.'
    ], random);

    var body = [hook];
    body.push('You start here: ' + upperFirst(stripEnd(c.problem)) + '.');
    if (hasText(c.promise)) {
      body.push('You finish here: ' + upperFirst(stripEnd(c.promise)) + '.');
    } else {
      body.push('You finish with the problem handled, not managed.');
    }
    if (long && hasText(c.includes)) {
      body.push('How we get there: ' + upperFirst(stripEnd(c.includes)) + '.');
    }
    if (long && c.serviceNames.length) {
      body.push('Built from: ' + c.serviceNames.slice(0, 3).join(', ') + '.');
    }

    return {
      hook: hook,
      body: body,
      cta: askFor(c, random),
      note: 'Tip: add a real quote from a customer as the second line. Never make one up.'
    };
  }

  function buildOffer(c, platform, random) {
    var long = platform === 'linkedin';

    var hook = pick(long ? [
      'A short one about ' + lowerFirst(c.offer) + '.',
      'Here is the offer, with the price, no games.',
      'If you have been waiting to ask, this is the post.'
    ] : [
      'A quick one about ' + lowerFirst(c.offer) + '.',
      'Here is the offer, price and all.',
      'This is the one to read today.'
    ], random);

    var body = [hook];
    body.push('What I do: ' + upperFirst(stripEnd(c.what)) + '.');
    body.push('The offer: ' + upperFirst(stripEnd(c.offer)) + '.');
    if (hasText(c.includes)) {
      body.push('What is inside: ' + upperFirst(stripEnd(c.includes)) + '.');
    }
    if (hasText(c.price)) { body.push('Price: ' + stripEnd(c.price) + '.'); }
    if (long && hasText(c.promise)) {
      body.push('My promise: ' + upperFirst(stripEnd(c.promise)) + '.');
    }

    return { hook: hook, body: body, cta: askFor(c, random), note: '' };
  }

  function buildStory(c, platform, random) {
    var long = platform === 'linkedin';

    var hook = pick(long ? [
      'Two versions of the same week.',
      'The same person, six months apart.',
      'This is the change I see most.'
    ] : [
      'Two versions of the same week.',
      'Before, and after.',
      'Same person. Different week.'
    ], random);

    var body = [hook];
    body.push('Before: ' + upperFirst(stripEnd(c.problem)) + '.');
    if (hasText(c.promise)) {
      body.push('After: ' + upperFirst(stripEnd(c.promise)) + '.');
    } else if (hasText(c.cost)) {
      body.push('After: that stops. ' + upperFirst(stripEnd(c.cost)) + ' is no longer the story.');
    } else {
      body.push('After: the problem stops running the week.');
    }
    if (long) { body.push('The bit in between is the work, and it is the part I do with you.'); }
    body.push('That is the work: ' + upperFirst(stripEnd(c.what)) + '.');

    return { hook: hook, body: body, cta: askFor(c, random), note: '' };
  }

  function buildQuestion(c, platform, random) {
    var long = platform === 'linkedin';

    var hook = pick(long ? [
      'An honest question for ' + lowerFirst(c.who) + '.',
      'I want to know how this really goes for you.',
      'A question I keep asking, and keep getting different answers to.'
    ] : [
      'Quick question for you.',
      'Honest question:',
      'Tell me something.'
    ], random);

    var body = [hook];
    body.push('Here is what I hear most: ' + upperFirst(stripEnd(c.problem)) + '.');
    if (hasText(c.symptoms)) {
      body.push('And it looks like this: ' + upperFirst(stripEnd(c.symptoms)) + '.');
    }
    body.push('Is that your week too, or is it something else?');
    body.push(long
      ? 'Tell me below. I read every reply, and I answer with something you can use straight away.'
      : 'Tell me below. I read every reply.');

    return { hook: hook, body: body, cta: askFor(c, random), note: '' };
  }

  var BUILDERS = {
    problem: buildProblem,
    signs: buildSigns,
    proof: buildProof,
    offer: buildOffer,
    story: buildStory,
    question: buildQuestion
  };

  /* ============================================================
     The picture that goes with the post
     ------------------------------------------------------------
     Short lines only. The drawing itself is in js/post-image.js.
     ============================================================ */

  function imageFor(angleKey, c, random) {
    var kicker = '';
    var headline = '';
    var sub = shorten(c.niche, 64);

    if (angleKey === 'problem') {
      kicker = 'The problem';
      headline = shorten(stripEnd(c.problem), 58);
    } else if (angleKey === 'signs') {
      kicker = 'Is this you?';
      headline = c.specialism || c.serviceNames.length || c.filled.offer
        ? shorten('Three signs you need ' + lowerFirst(focusOf(c)), 58)
        : 'Three signs it is time to get help';
    } else if (angleKey === 'proof') {
      kicker = 'The difference';
      headline = shorten(stripEnd(hasText(c.promise) ? c.promise : c.what), 58);
    } else if (angleKey === 'offer') {
      kicker = hasText(c.price) ? stripEnd(c.price) : 'The offer';
      headline = shorten(stripEnd(c.offer), 52);
      if (hasText(c.includes)) { sub = shorten(stripEnd(c.includes), 64); }
    } else if (angleKey === 'story') {
      kicker = 'Before and after';
      headline = shorten(stripEnd(c.problem), 58);
    } else {
      kicker = 'Over to you';
      headline = 'What is the hardest part of this for you?';
    }

    var style = pick(['statement', 'split', 'quote'], random);

    return {
      style: style,
      kicker: shorten(kicker, 30).toUpperCase(),
      headline: headline,
      sub: sub,
      cta: shorten(stripEnd(c.cta), 40),
      brand: c.biz,
      alt: (kicker + (/[.!?]$/.test(kicker) ? ' ' : '. ') +
        stripEnd(headline) + '. ' + stripEnd(c.biz) + '.')
    };
  }

  /* ============================================================
     Putting it together
     ============================================================ */

  function postTitle(angleKey, platformKey) {
    var angle = angleAt(angleKey);
    var platform = platformAt(platformKey);
    return (angle ? angle.title : 'Post') + ' · ' + (platform ? platform.title : '');
  }

  function platformAt(key) {
    var found = PLATFORMS.filter(function (p) { return p.key === key; });
    return found.length ? found[0] : null;
  }

  function angleAt(key) {
    var found = ANGLES.filter(function (a) { return a.key === key; });
    return found.length ? found[0] : null;
  }

  /* One post. Used by "Regenerate this post" too. */
  function buildOne(angleKey, platformKey, answers, strategy, seed) {
    var random = seededRandom(seed || makeSeed());
    var c = context(answers, strategy);
    var builder = BUILDERS[angleKey];
    if (!builder || !platformAt(platformKey)) { return null; }

    var part = builder(c, platformKey, random);

    return {
      platform: platformKey,
      angle: angleKey,
      title: postTitle(angleKey, platformKey),
      hook: part.hook,
      body: part.body,
      cta: part.cta,
      hashtags: hashtagsFor(c, platformKey, random),
      image: imageFor(angleKey, c, random),
      note: part.note || '',
      edited: false,
      status: 'new'
    };
  }

  /* A whole pack: the same angles on each platform you asked for. */
  function buildPack(answers, strategy, options) {
    var opts = options || {};
    var seed = opts.seed || makeSeed();
    var random = seededRandom(seed);
    var perPlatform = Math.max(1, Math.min(ANGLES.length, Number(opts.perPlatform) || 3));
    var wanted = Array.isArray(opts.platforms) && opts.platforms.length
      ? opts.platforms
      : ['facebook', 'linkedin'];

    var angles = opts.angles && opts.angles.length
      ? opts.angles.slice(0, perPlatform)
      : pickSome(ANGLES.map(function (a) { return a.key; }), perPlatform, random);

    var posts = [];
    wanted.forEach(function (platformKey) {
      if (!platformAt(platformKey)) { return; }
      angles.forEach(function (angleKey) {
        /* The seed for each post comes from the pack seed, so the
           same pack seed always builds the very same pack. */
        var postSeed = Math.floor(random() * 2000000000) + 1;
        var post = buildOne(angleKey, platformKey, answers, strategy, postSeed);
        if (post) { posts.push(post); }
      });
    });

    return { seed: seed, angles: angles, posts: posts };
  }

  /* ============================================================
     Copying it out as plain text
     ============================================================ */

  /* Every line of the post, in order. The last line is always the ask.
     The body keeps the hook as its first line, so this is simply the
     body plus the call to action. */
  function postLines(post) {
    if (!post) { return []; }
    var lines = (post.body || []).slice();
    if (!lines.length || lines[0] !== post.hook) { lines.unshift(post.hook); }
    if (post.cta) { lines.push(post.cta); }
    return lines;
  }

  function toPostText(post) {
    if (!post) { return ''; }
    var platform = platformAt(post.platform);
    var angle = angleAt(post.angle);
    var lines = [(platform ? platform.title.toUpperCase() : 'POST') + ' — ' +
      (angle ? angle.title.toUpperCase() : 'POST')];

    lines.push('');
    postLines(post).forEach(function (line) { lines.push(line); });
    if (post.hashtags.length) { lines.push(''); lines.push(post.hashtags.join(' ')); }
    if (post.note) { lines.push(''); lines.push(post.note); }

    lines.push('');
    lines.push('Picture: ' + post.image.kicker + ' / ' + post.image.headline +
      (post.image.sub ? ' / ' + post.image.sub : ''));
    lines.push('Alt text: ' + post.image.alt);
    return lines.join('\n');
  }

  function toText(pack) {
    if (!pack || !pack.posts || !pack.posts.length) { return ''; }
    var lines = [(pack.name || 'Lead generation content') + ' — Facebook and LinkedIn', ''];

    PLATFORMS.forEach(function (platform) {
      var mine = pack.posts.filter(function (p) { return p.platform === platform.key; });
      if (!mine.length) { return; }
      lines.push('= ' + platform.title.toUpperCase() + ' =');
      lines.push('');
      mine.forEach(function (post) {
        lines.push(toPostText(post));
        lines.push('');
        lines.push('--------------------------------------------------');
        lines.push('');
      });
    });

    return lines.join('\n').replace(/\n{4,}/g, '\n\n\n');
  }

  function countPlatform(pack, key) {
    if (!pack || !pack.posts) { return 0; }
    return pack.posts.filter(function (p) { return p.platform === key; }).length;
  }

  function countEdited(pack) {
    if (!pack || !pack.posts) { return 0; }
    return pack.posts.filter(function (p) { return p.edited; }).length;
  }

  return {
    platforms: PLATFORMS,
    angles: ANGLES,
    platformAt: platformAt,
    angleAt: angleAt,
    context: context,
    buildOne: buildOne,
    buildPack: buildPack,
    postLines: postLines,
    postTitle: postTitle,
    toPostText: toPostText,
    toText: toText,
    countPlatform: countPlatform,
    countEdited: countEdited,
    makeSeed: makeSeed,
    shorten: shorten
  };
})();
