/* ============================================================
   ReachPilot AI — the post picture maker (Stage 4)
   ------------------------------------------------------------
   This draws the picture that goes with a post, straight in the
   browser, on a <canvas>. Nothing is uploaded and nothing is
   downloaded from the internet: the words and the colours come
   from the client's own business.

   Three looks:
     statement — one big line on a colour
     split     — a colour block on top, the detail underneath
     quote     — a light card with a big quotation mark

   Two sizes:
     square    — 1080 x 1080, good for both feeds
     wide      — 1200 x 628, good for a link post

   The picture is a design made from the client's words. It is not
   a photograph and it is not made by an image AI.
   ============================================================ */

var PostImage = (function () {

  var SIZES = {
    square: { key: 'square', name: 'Square', w: 1080, h: 1080, hint: '1080 × 1080' },
    wide:   { key: 'wide',   name: 'Wide',   w: 1200, h: 628,  hint: '1200 × 628' }
  };

  var PALETTES = [
    { key: 'indigo', name: 'Indigo', from: '#7c5cf0', to: '#5b5bd6',
      ink: '#ffffff', soft: 'rgba(255,255,255,.80)', paper: '#ffffff' },
    { key: 'forest', name: 'Forest', from: '#18a37c', to: '#0e6f58',
      ink: '#ffffff', soft: 'rgba(255,255,255,.82)', paper: '#ffffff' },
    { key: 'sunset', name: 'Sunset', from: '#f2803f', to: '#d9433f',
      ink: '#ffffff', soft: 'rgba(255,255,255,.85)', paper: '#ffffff' },
    { key: 'ink',    name: 'Ink',    from: '#1b1e3d', to: '#3a3f6b',
      ink: '#ffffff', soft: 'rgba(255,255,255,.76)', paper: '#ffffff' },
    { key: 'paper',  name: 'Paper',  from: '#ffffff', to: '#eef0ff',
      ink: '#191b2e', soft: 'rgba(25,27,46,.62)', paper: '#ffffff' }
  ];

  var FONT = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  function paletteOf(key) {
    var found = PALETTES.filter(function (p) { return p.key === key; });
    return found.length ? found[0] : PALETTES[0];
  }

  function sizeOf(key) {
    return SIZES[key] || SIZES.square;
  }

  function font(weight, size) {
    return weight + ' ' + Math.round(size) + 'px ' + FONT;
  }

  /* ---------- drawing helpers ---------- */

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.arcTo(x + w, y, x + w, y + radius, radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
    ctx.lineTo(x + radius, y + h);
    ctx.arcTo(x, y + h, x, y + h - radius, radius);
    ctx.lineTo(x, y + radius);
    ctx.arcTo(x, y, x + radius, y, radius);
    ctx.closePath();
  }

  function fillGradient(ctx, w, h, from, to) {
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  /* Break a line of text so it fits the width. */
  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text || '').split(/\s+/).filter(function (w) { return w.length; });
    var lines = [];
    var line = '';

    words.forEach(function (word) {
      var trying = line ? line + ' ' + word : word;
      if (ctx.measureText(trying).width <= maxWidth || !line) {
        line = trying;
      } else {
        lines.push(line);
        line = word;
      }
    });
    if (line) { lines.push(line); }

    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while (last.length > 4 && ctx.measureText(last + '…').width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = last.replace(/[\s,;:.]+$/, '') + '…';
    }
    return lines;
  }

  function drawLines(ctx, lines, x, y, lineHeight) {
    lines.forEach(function (line, i) {
      ctx.fillText(line, x, y + i * lineHeight);
    });
    return y + (lines.length - 1) * lineHeight;
  }

  /* The small pill with the ask on it. */
  function drawPill(ctx, text, right, baseline, fontSize, bg, ink) {
    ctx.font = font(700, fontSize);
    var padX = fontSize * 0.95;
    var padY = fontSize * 0.62;
    var w = ctx.measureText(text).width + padX * 2;
    var h = fontSize + padY * 2;
    var x = right - w;
    var y = baseline - h + padY * 0.9;

    ctx.fillStyle = bg;
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fill();

    ctx.fillStyle = ink;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x + padX, y + padY + fontSize * 0.82);
  }

  /* The brand name, bottom left. */
  function drawBrand(ctx, image, x, baseline, fontSize, ink) {
    ctx.font = font(700, fontSize);
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.fillText(image.brand || 'Your business', x, baseline);
  }

  /* ============================================================
     The three looks
     ============================================================ */

  function drawStatement(ctx, w, h, p, img) {
    var base = Math.min(w, h);
    var pad = base * 0.085;
    var inner = w - pad * 2;

    fillGradient(ctx, w, h, p.from, p.to);

    var kickSize = base * 0.024;
    var headSize = base * 0.082;
    var subSize = base * 0.030;
    var footSize = base * 0.026;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.font = font(700, headSize);
    var lines = wrapLines(ctx, img.headline, inner, 4);
    var lineH = headSize * 1.16;

    ctx.font = font(400, subSize);
    var subLines = img.sub ? wrapLines(ctx, img.sub, inner * 0.86, 2) : [];
    var subH = subLines.length * subSize * 1.32;

    var gapKicker = kickSize * 1.9;
    var gapSub = subSize * 1.5;
    var total = kickSize + gapKicker + (lines.length - 1) * lineH + headSize + gapSub + subH;
    var top = (h - total) / 2 + kickSize;

    /* A short colour bar, then the kicker. */
    ctx.fillStyle = p.soft;
    roundRect(ctx, pad, top - kickSize * 2.1, base * 0.075, Math.max(4, base * 0.008), 99);
    ctx.fill();

    ctx.font = font(700, kickSize);
    ctx.fillStyle = p.soft;
    ctx.fillText(img.kicker || '', pad, top);

    ctx.font = font(700, headSize);
    ctx.fillStyle = p.ink;
    var lastY = drawLines(ctx, lines, pad, top + gapKicker + headSize, lineH);

    if (subLines.length) {
      ctx.font = font(400, subSize);
      ctx.fillStyle = p.soft;
      drawLines(ctx, subLines, pad, lastY + gapSub + subSize, subSize * 1.32);
    }

    var foot = h - pad;
    drawBrand(ctx, img, pad, foot, footSize, p.ink);
    if (img.cta) {
      drawPill(ctx, img.cta, w - pad, foot, footSize, p.ink, p.from);
    }
  }

  function drawSplit(ctx, w, h, p, img) {
    var base = Math.min(w, h);
    var pad = base * 0.085;
    var inner = w - pad * 2;
    var topH = h * 0.63;

    ctx.fillStyle = p.paper;
    ctx.fillRect(0, 0, w, h);
    fillGradient(ctx, w, topH, p.from, p.to);

    var kickSize = base * 0.024;
    var headSize = base * 0.076;
    var subSize = base * 0.030;
    var footSize = base * 0.026;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.font = font(700, headSize);
    var lines = wrapLines(ctx, img.headline, inner, 3);
    var lineH = headSize * 1.16;
    var blockH = kickSize * 1.9 + (lines.length - 1) * lineH + headSize;
    var top = (topH - blockH) / 2 + kickSize;

    ctx.font = font(700, kickSize);
    ctx.fillStyle = p.soft;
    ctx.fillText(img.kicker || '', pad, top);

    ctx.font = font(700, headSize);
    ctx.fillStyle = p.ink;
    drawLines(ctx, lines, pad, top + kickSize * 1.9 + headSize, lineH);

    /* The white part underneath. */
    var lower = topH + (h - topH) * 0.42;

    ctx.font = font(400, subSize);
    ctx.fillStyle = '#5b6076';
    var subLines = img.sub ? wrapLines(ctx, img.sub, inner, 2) : [];
    drawLines(ctx, subLines, pad, lower, subSize * 1.32);

    var foot = h - pad * 0.9;
    ctx.font = font(700, footSize);
    ctx.fillStyle = '#191b2e';
    ctx.fillText(img.brand || 'Your business', pad, foot);
    if (img.cta) {
      drawPill(ctx, img.cta, w - pad, foot, footSize, p.from, '#ffffff');
    }
  }

  function drawQuote(ctx, w, h, p, img) {
    var base = Math.min(w, h);
    var pad = base * 0.085;
    var inner = w - pad * 2;

    fillGradient(ctx, w, h, '#ffffff', '#eef0ff');

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    /* The big quotation mark, very pale. */
    ctx.font = font(700, base * 0.34);
    ctx.fillStyle = p.from;
    ctx.globalAlpha = 0.14;
    ctx.fillText('“', pad * 0.55, base * 0.34);
    ctx.globalAlpha = 1;

    var kickSize = base * 0.024;
    var headSize = base * 0.074;
    var subSize = base * 0.030;
    var footSize = base * 0.026;

    ctx.font = font(700, headSize);
    var lines = wrapLines(ctx, img.headline, inner, 4);
    var lineH = headSize * 1.18;
    var blockH = kickSize * 1.9 + (lines.length - 1) * lineH + headSize;
    var top = (h - blockH) / 2 + kickSize + base * 0.03;

    ctx.font = font(700, kickSize);
    ctx.fillStyle = p.from;
    ctx.fillText(img.kicker || '', pad, top);

    ctx.font = font(700, headSize);
    ctx.fillStyle = '#191b2e';
    var lastY = drawLines(ctx, lines, pad, top + kickSize * 1.9 + headSize, lineH);

    if (img.sub) {
      ctx.font = font(400, subSize);
      ctx.fillStyle = '#6b7186';
      drawLines(ctx, wrapLines(ctx, img.sub, inner * 0.9, 2), pad, lastY + subSize * 1.6 + subSize, subSize * 1.32);
    }

    var foot = h - pad * 0.9;
    ctx.font = font(700, footSize);
    ctx.fillStyle = p.from;
    ctx.fillText(img.brand || 'Your business', pad, foot);
    if (img.cta) {
      drawPill(ctx, img.cta, w - pad, foot, footSize, p.from, '#ffffff');
    }
  }

  /* ============================================================
     What the page calls
     ============================================================ */

  function options(opts) {
    var o = opts || {};
    return { size: sizeOf(o.size).key, palette: paletteOf(o.palette).key };
  }

  function draw(canvas, image, opts) {
    var o = options(opts);
    var size = sizeOf(o.size);
    var p = paletteOf(o.palette);

    canvas.width = size.w;
    canvas.height = size.h;

    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size.w, size.h);

    var style = image.style || 'statement';
    if (style === 'split') {
      drawSplit(ctx, size.w, size.h, p, image);
    } else if (style === 'quote') {
      drawQuote(ctx, size.w, size.h, p, image);
    } else {
      drawStatement(ctx, size.w, size.h, p, image);
    }
    return canvas;
  }

  function toDataURL(image, opts) {
    var canvas = document.createElement('canvas');
    draw(canvas, image, opts);
    return canvas.toDataURL('image/png');
  }

  function fileName(image, opts) {
    var o = options(opts);
    var slug = String((image && image.headline) || 'post')
      .toLowerCase().replace(/[^a-z0-9\s]/g, '').trim()
      .replace(/\s+/g, '-').slice(0, 40);
    return (slug || 'post') + '-' + o.size + '.png';
  }

  function download(image, opts) {
    var canvas = document.createElement('canvas');
    draw(canvas, image, opts);

    var name = fileName(image, opts);
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      }, 'image/png');
    } else {
      var link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = name;
      link.click();
    }
    return name;
  }

  return {
    sizes: SIZES,
    palettes: PALETTES,
    sizeOf: sizeOf,
    paletteOf: paletteOf,
    draw: draw,
    toDataURL: toDataURL,
    download: download,
    fileName: fileName
  };
})();
