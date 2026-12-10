/* dewentao.com/3d — a 5×7 dot-matrix font (Nothing-style glyphs) for the drive's log screen and the page's titles.
   DotFont.draw(ctx, text, x, y, {pitch, r, on, off}) draws round dots; DotFont.el(text, opts) returns a <canvas>.
   Only A–Z, 0–9 and a little punctuation: other characters (Chinese, etc.) become a blank. */
(function () {
  'use strict';
  var G = {
    '0': '0e11131519110e', '1': '040c040404040e', '2': '0e1101020408 1f', '3': '1f020402011 10e',
    '4': '02060a121f0202', '5': '1f101e0101110e', '6': '0608101e11110e', '7': '1f010204080808',
    '8': '0e11110e11110e', '9': '0e11110f01020c',
    'A': '0e1111111f1111', 'B': '1e11111e11111e', 'C': '0e11101010110e', 'D': '1c121111111 21c',
    'E': '1f10101e10101f', 'F': '1f10101e101010', 'G': '0e1110171111 0f', 'H': '1111111f111111',
    'I': '0e04040404040e', 'J': '07020202021 20c', 'K': '11121418141211', 'L': '1010101010101f',
    'M': '111b1515111111', 'N': '11111915131111', 'O': '0e11111111110e', 'P': '1e11111e101010',
    'Q': '0e111111151 20d', 'R': '1e11111e141211', 'S': '0f10100e01011e', 'T': '1f040404040404',
    'U': '1111111111110e', 'V': '11111111110a04', 'W': '1111111515150a', 'X': '11110a040a1111',
    'Y': '1111110a040404', 'Z': '1f01020408101f',
    '.': '0000000000 0c0c', ',': '00000000 0c0408', '-': '0000001f000000', '/': '00010204081000',
    ':': '000c0c000c0c00', '[': '0e08080808080e', ']': '0e02020202020e', '_': '0000000000001f',
    '>': '08040201020408', '<': '02040810080402', '+': '0004041f040400', '#': '0a0a1f0a1f0a0a',
    '!': '04040404040004', '?': '0e110102040004', '%': '18190204081303', '"': '0a0a0a00000000',
    "'": '04040800000000', '(': '02040808080402', ')': '08040202020408', '*': '00040e1f0e0400',
    '=': '00001f001f0000', '·': '000000 0c000000', '•': '00000e0e0e0000', '→': '0004021f020400', '↗': '000f0305091000'
  };
  var rows = {};
  Object.keys(G).forEach(function (k) {
    var h = G[k].replace(/\s/g, ''), r = [];
    for (var i = 0; i < 7; i++) r.push(parseInt(h.substr(i * 2, 2), 16) || 0);
    rows[k] = r;
  });
  function glyph(ch) { return rows[ch] || rows[String(ch).toUpperCase()] || null; }

  var DotFont = {
    cols: function (text) { return String(text).length * 6 - 1; },
    width: function (text, pitch) { return Math.max(0, DotFont.cols(text)) * pitch; },
    /* draw text with its top-left at (x, y); pitch = distance between dots; r = dot radius;
       on = lit colour; off = colour of the unlit dots in each glyph cell ('' = none) */
    draw: function (ctx, text, x, y, o) {
      o = o || {};
      var p = o.pitch || 4, r = o.r || p * 0.38, on = o.on || '#fff', off = o.off || '';
      text = String(text);
      for (var i = 0; i < text.length; i++) {
        var g = glyph(text[i]) || rows[' '] || [0, 0, 0, 0, 0, 0, 0];
        for (var ry = 0; ry < 7; ry++) for (var cx = 0; cx < 5; cx++) {
          var lit = (g[ry] >> (4 - cx)) & 1;
          if (!lit && !off) continue;
          ctx.fillStyle = lit ? on : off;
          ctx.beginPath();
          ctx.arc(x + (i * 6 + cx) * p + p / 2, y + ry * p + p / 2, r, 0, 6.2832);
          ctx.fill();
        }
      }
    },
    /* a <canvas> showing the text, sized in CSS px by `pitch` */
    el: function (text, o) {
      o = o || {};
      var p = o.pitch || 3, dpr = Math.min(window.devicePixelRatio || 1, 2);
      var c = document.createElement('canvas'), w = DotFont.width(text, p) + p, h = 7 * p;
      c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
      c.style.width = w + 'px'; c.style.height = h + 'px';
      c.className = 'dots' + (o.cls ? ' ' + o.cls : '');
      c.setAttribute('aria-hidden', 'true');
      var x = c.getContext('2d'); x.scale(dpr, dpr);
      DotFont.draw(x, text, 0, 0, { pitch: p, r: o.r || p * 0.4, on: o.on || '#ecebe7', off: o.off || '' });
      return c;
    }
  };
  rows[' '] = [0, 0, 0, 0, 0, 0, 0];
  window.DotFont = DotFont;
})();
