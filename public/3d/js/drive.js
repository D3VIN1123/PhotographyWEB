/* dewentao.com/3d — the hard drive (and its dock) as parts, plus every texture they use.
   A drive is built in layers, front (+X) to back:
     1  on the glass: colour screen, dot-matrix screen, aluminium island with two lens rings, engraved metal plate
     2  the glass panel (drawn transparent, last)
     3  under the glass: flex cables (parallel conductors, 45° folds), connectors, controller chip, shield cans, coils…
     4  the logic board (dark, MacBook-teardown style) — sitting in a metal body with a rim and an inner border
   Back: brushed aluminium with a barcode sticker and a QR sticker (→ https://dewentao.com).
   Only the selected drive is built from these parts; the rest of the rack is one box each wearing `lodCanvas()`.
   Units: parts are given in millimetres on the face (X right, Y down, Z = height from the back) and converted to the
   drive's local frame (x = thickness → +x faces the viewer, y = up, z = across). window.DriveModel. */
(function () {
  'use strict';
  var HX = 0.1285, HY = 0.7235, HZ = 0.5, MM = 1 / 101.6;
  var K = { METAL: 1, PCB: 2, GLASS: 3, FLEX: 4, BLACK: 5, SCREEN: 6, DOTS: 7, CAN: 8, GOLD: 9, LED: 10, WHITE: 11,
            GRAPH: 12, BODY: 13, RED: 14, SCREW: 16, DOCKLED: 19 };
  // QR for https://dewentao.com (made with CoreImage, error correction M, checked by decoding it back)
  var QR = ['1111111010101110001111111', '1000001010110010001000001', '1011101011100110001011101', '1011101000011101101011101',
            '1011101010100110001011101', '1000001001101110001000001', '1111111010101010101111111', '0000000001111101100000000',
            '1001111110010010110010111', '0010000011100111000111110', '1101111011000001101011001', '1110000010010010101101111',
            '0010001001110111101100001', '1100010100101011110010010', '1110111001000011111011111', '1001110110101110010101101',
            '1001001101011001111110110', '0000000010110001100010110', '1111111011101110101010001', '1000001010110101100010001',
            '1011101010010101111110011', '1011101010101100011000011', '1011101000110100110011111', '1000001001011100001110111',
            '1111111010111100101001001'];

  /* ---------- the texture atlas (2048²) ---------- */
  var AW = 2048, AH = 2048, R = {};
  function reg(name, x, y, w, h) { R[name] = { x: x, y: y, w: w, h: h, uv: [x / AW, y / AH, (x + w) / AW, (y + h) / AH] }; }
  reg('pcb', 0, 0, 720, 1080);       // 89.6 × 135 mm (the board inside the border)
  reg('back', 730, 0, 610, 882);     // 101.6 × 147 mm
  reg('flexH', 1350, 0, 256, 64);
  reg('flexV', 1350, 70, 64, 256);
  reg('plateL', 1430, 70, 112, 312); // 14 × 39 mm
  reg('plateR', 1560, 70, 165, 272); // 20.6 × 34 mm
  reg('lid', 1740, 70, 240, 240);    // 10 × 10 mm
  reg('sub', 1740, 320, 240, 240);   // 20 × 20 mm
  reg('canA', 1350, 400, 216, 240);  // 18 × 20 mm
  reg('canB', 1620, 600, 216, 288);  // 18 × 24 mm
  reg('dock', 0, 1100, 1024, 180);
  reg('flexC', 0, 1300, 128, 128);  // a 90° fold: conductors enter on the left, leave at the top

  var seed = 11;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function inReg(x, name, mmW, mmH, ox, oy, fn) {
    var r = R[name];
    x.save(); x.translate(r.x, r.y); x.beginPath(); x.rect(0, 0, r.w, r.h); x.clip();
    x.scale(r.w / mmW, r.h / mmH); x.translate(-(ox || 0), -(oy || 0));
    fn(x, r.w / mmW); x.restore();
  }
  function rr(x, a, b, w, h, r) {
    x.beginPath();
    if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h);
  }
  function mono(x, size, weight) { x.font = (weight || 600) + ' ' + size + 'px "SF Mono", ui-monospace, Menlo, monospace'; }
  function dots(x, text, a, b, p, col) { if (window.DotFont) DotFont.draw(x, text, a, b, { pitch: p, r: p * 0.4, on: col }); }
  function brushed(x, a, b, w, h, c0, c1, n, alpha) {
    var g = x.createLinearGradient(a, b, a + w * 0.3, b + h); g.addColorStop(0, c0); g.addColorStop(1, c1);
    x.fillStyle = g; x.fillRect(a, b, w, h);
    for (var i = 0; i < n; i++) {
      x.fillStyle = 'rgba(255,255,255,' + (rnd() * alpha) + ')';
      x.fillRect(a, b + rnd() * h, w, h * 0.0025 + rnd() * h * 0.002);
      x.fillStyle = 'rgba(0,0,0,' + (rnd() * alpha * 0.8) + ')';
      x.fillRect(a, b + rnd() * h, w, h * 0.002);
    }
  }
  // a bundle of n parallel traces along a polyline (axis-aligned and 45° segments), offset with mitred corners
  function bundle(x, pts, n, gap, w, col) {
    for (var k = 0; k < n; k++) {
      var d = (k - (n - 1) / 2) * gap, out = [];
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        var n1 = norm2(p[0] - a[0], p[1] - a[1]), n2 = norm2(b[0] - p[0], b[1] - p[1]);
        if (i === 0) n1 = n2; if (i === pts.length - 1) n2 = n1;
        var nx = -(n1[1] + n2[1]), ny = n1[0] + n2[0], l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        var dotp = nx * -n1[1] + ny * n1[0], s = d / (Math.abs(dotp) < 0.2 ? 1 : dotp);
        out.push([p[0] + nx * s, p[1] + ny * s]);
      }
      x.beginPath(); x.lineWidth = w; x.strokeStyle = col; x.lineJoin = 'miter'; x.lineCap = 'butt';
      out.forEach(function (q, i) { if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); });
      x.stroke();
    }
  }
  function norm2(a, b) { var l = Math.hypot(a, b) || 1; return [a / l, b / l]; }
  function smd(x, cx, cy, vert, tan) {        // an 0402 part: body + two silver terminals
    var L = 1.0, W = 0.5;
    x.save(); x.translate(cx, cy); if (vert) x.rotate(Math.PI / 2);
    x.fillStyle = tan ? '#8d7656' : '#121213'; x.fillRect(-L / 2, -W / 2, L, W);
    x.fillStyle = '#c9c9c6'; x.fillRect(-L / 2, -W / 2, 0.22, W); x.fillRect(L / 2 - 0.22, -W / 2, 0.22, W);
    x.restore();
  }
  function smdField(x, x0, y0, x1, y1, step) {
    for (var yy = y0; yy < y1; yy += step) for (var xx = x0; xx < x1; xx += step * 1.4) {
      if (rnd() < 0.25) continue;
      smd(x, xx + rnd() * 0.3, yy + rnd() * 0.3, rnd() < 0.5, rnd() < 0.55);
    }
  }
  function silk(x, text, a, b, size) { x.fillStyle = 'rgba(225,225,218,.78)'; mono(x, size || 1.1, 600); x.fillText(text, a, b); }
  function via(x, a, b) { x.fillStyle = '#3a3b3f'; x.beginPath(); x.arc(a, b, 0.32, 0, 6.3); x.fill(); x.fillStyle = '#0c0c0d'; x.beginPath(); x.arc(a, b, 0.13, 0, 6.3); x.fill(); }

  function paintPCB(x) {
    inReg(x, 'pcb', 89.6, 135, 6, 6, function (x) {
      x.fillStyle = '#18191b'; x.fillRect(6, 6, 89.6, 135);
      // copper pours under the solder mask: faintly lighter fields with a fine hatch
      [[23, 58, 61, 92], [44, 120, 71, 140], [71, 58, 95, 103], [6, 113, 26, 141]].forEach(function (z) {
        x.fillStyle = '#1e1f22'; x.fillRect(z[0], z[1], z[2] - z[0], z[3] - z[1]);
        x.strokeStyle = 'rgba(255,255,255,.025)'; x.lineWidth = 0.12;
        for (var t = z[0]; t < z[2]; t += 0.7) { x.beginPath(); x.moveTo(t, z[1]); x.lineTo(t, z[3]); x.stroke(); }
      });
      for (var i = 0; i < 2600; i++) { x.fillStyle = 'rgba(255,255,255,' + rnd() * 0.035 + ')'; x.fillRect(6 + rnd() * 89.6, 6 + rnd() * 135, 0.25, 0.25); }
      var TR = '#36393e';
      // traces: every connector, can, coil and crystal is wired to the controller (U1) or to the SATA pins
      bundle(x, [[74, 97], [50, 97], [46.5, 100.5]], 6, 0.45, 0.2, TR);         // S2 power → U1
      bundle(x, [[58, 79], [74, 79]], 3, 0.5, 0.22, TR);                          // L1 → S2
      bundle(x, [[58, 87], [74, 87]], 3, 0.5, 0.22, TR);                          // L2 → S2
      bundle(x, [[52, 121], [49.5, 121], [46.5, 118]], 6, 0.45, 0.2, TR);         // S1 NAND → U1
      bundle(x, [[36, 95.6], [36, 98.4]], 10, 0.9, 0.28, TR);                     // J1 → U1
      bundle(x, [[36, 117.6], [36, 120.6]], 10, 0.9, 0.28, TR);                   // U1 → J3
      bundle(x, [[36, 139], [36, 141.5]], 10, 0.9, 0.3, TR);                      // J5 → SATA data
      bundle(x, [[73, 141.5], [73, 139.5], [69, 135.5]], 5, 0.6, 0.3, TR);        // SATA power → S1
      bundle(x, [[50, 95.8], [50, 97.6], [47, 100.6]], 2, 0.5, 0.2, TR);          // Y1 crystal → U1
      bundle(x, [[45, 120.2], [45, 118.4]], 2, 0.5, 0.2, TR);                     // DS1 → U1
      bundle(x, [[19, 125], [24, 125], [27, 118.4]], 4, 0.5, 0.2, TR);            // U3 → U1
      // vias along the bundles' ends
      for (i = 0; i < 6; i++) { via(x, 75.5, 94.8 + i * 0.45); via(x, 50.5 - i * 0.6, 123.5); }
      for (i = 0; i < 18; i++) via(x, 24 + (i % 3) * 1.6, 60 + Math.floor(i / 3) * 5);
      // pads under the chip, connectors and cans (seen around their edges)
      x.fillStyle = '#9a9a96';
      for (i = 0; i < 24; i++) { x.fillRect(25.3, 98.6 + i * 0.8, 0.5, 0.4); x.fillRect(46.2, 98.6 + i * 0.8, 0.5, 0.4); }
      // passives — tan MLCCs, black resistors — in the free fields
      smdField(x, 24.5, 62, 29.5, 90, 1.6);
      smdField(x, 43, 74, 50, 90, 1.5);
      smdField(x, 59, 92, 61, 100, 1.4);
      smdField(x, 44, 123, 50.5, 139, 1.5);
      smdField(x, 7, 114, 11, 140, 1.5);
      smdField(x, 72, 101, 94, 103.4, 1.2);
      // gold mounting rings
      [[8.8, 103], [8.8, 139.2], [93, 102], [93, 139.6], [52.4, 59.8]].forEach(function (h) {
        x.fillStyle = '#b48f4a'; x.beginPath(); x.arc(h[0], h[1], 1.55, 0, 6.3); x.fill();
        x.fillStyle = '#18191b'; x.beginPath(); x.arc(h[0], h[1], 1.05, 0, 6.3); x.fill();
      });
      // test points
      [[60, 140], [61.6, 140], [63.2, 140], [93.5, 70], [93.5, 72]].forEach(function (t) { x.fillStyle = '#c3a35e'; x.beginPath(); x.arc(t[0], t[1], 0.45, 0, 6.3); x.fill(); });
      // silkscreen
      silk(x, 'J1', 43, 94.6); silk(x, 'J2', 46.8, 101.9); silk(x, 'J3', 43, 123.4); silk(x, 'J4', 21.8, 101.9); silk(x, 'J5', 43, 138.4);
      silk(x, 'U1', 26.2, 97.2); silk(x, 'Y1', 47.4, 91.2); silk(x, 'L1', 52, 75.4); silk(x, 'L2', 52, 91.4);
      silk(x, 'DS1', 44, 123); silk(x, 'S1', 52.4, 115.4); silk(x, 'S2', 74.2, 75.4); silk(x, 'U3', 8, 119.6);
      silk(x, 'DWT-35 MLB  REV 3.5', 7, 140.3, 1.0); silk(x, '820-03514-A', 72, 103.6, 0.9);
      x.strokeStyle = 'rgba(225,225,218,.5)'; x.lineWidth = 0.15;
      x.strokeRect(25.6, 97.6, 20.8, 20.8);
      x.beginPath(); x.moveTo(25.6, 99.4); x.lineTo(27.4, 97.6); x.stroke();     // pin-1 corner
    });
  }
  function paintFlex(x) {
    function strip(name, vert) {
      var r = R[name], n = 12, L = vert ? r.w : r.h;
      x.save(); x.translate(r.x, r.y);
      x.fillStyle = '#d7d6cf'; x.fillRect(0, 0, r.w, r.h);
      for (var i = 0; i < n; i++) {
        var p = L * (0.1 + 0.8 * (i + 0.5) / n);
        x.fillStyle = '#a19f97';
        if (vert) x.fillRect(p - L * 0.022, 0, L * 0.044, r.h); else x.fillRect(0, p - L * 0.022, r.w, L * 0.044);
      }
      x.fillStyle = 'rgba(0,0,0,.18)';
      if (vert) { x.fillRect(0, 0, L * 0.05, r.h); x.fillRect(r.w - L * 0.05, 0, L * 0.05, r.h); }
      else { x.fillRect(0, 0, r.w, L * 0.05); x.fillRect(0, r.h - L * 0.05, r.w, L * 0.05); }
      x.restore();
    }
    strip('flexH', false); strip('flexV', true);
    var r = R.flexC, L = r.w, n = 12;
    x.save(); x.translate(r.x, r.y);
    x.fillStyle = '#d7d6cf'; x.fillRect(0, 0, L, L);
    x.fillStyle = 'rgba(255,255,255,.10)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(L, 0); x.lineTo(L, L); x.fill();   // the folded-over half
    x.strokeStyle = '#a19f97'; x.lineWidth = L * 0.044; x.lineJoin = 'miter'; x.lineCap = 'butt';
    for (var i = 0; i < n; i++) {
      var p = L * (0.1 + 0.8 * (i + 0.5) / n);
      x.beginPath(); x.moveTo(0, p); x.lineTo(p, p); x.lineTo(p, 0); x.stroke();
    }
    x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, L * 0.95, L, L * 0.05); x.fillRect(L * 0.95, 0, L * 0.05, L);
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, 0); x.lineTo(L, L); x.stroke();   // crease
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(1.5, 0); x.lineTo(L, L - 1.5); x.stroke();
    x.restore();
  }
  function paintPlates(x) {
    inReg(x, 'plateL', 14, 39, 0, 0, function (x) {
      brushed(x, 0, 0, 14, 39, '#d3d4d2', '#b9bab8', 60, 0.05);
      for (var i = 0; i < 900; i++) { x.fillStyle = 'rgba(0,0,0,' + rnd() * 0.06 + ')'; x.fillRect(rnd() * 14, rnd() * 39, 0.12, 0.12); }
      x.fillStyle = '#4b4c4e'; mono(x, 1.05, 700); x.textAlign = 'center';
      x.fillText('REC', 7, 16.4); x.fillText('PWR', 7, 33.6);
      mono(x, 0.7, 600); x.fillText('ACT  0.2W', 7, 17.6); x.fillText('LINK 6G', 7, 34.8);
      x.fillStyle = '#e0302a'; x.beginPath(); x.arc(7, 37.2, 0.55, 0, 6.3); x.fill();
      x.textAlign = 'left';
    });
    inReg(x, 'plateR', 20.6, 34, 0, 0, function (x) {
      brushed(x, 0, 0, 20.6, 34, '#d0d1cf', '#b4b5b3', 70, 0.05);
      var ink = '#3f4042';
      dots(x, 'ARCHIVE', 2.4, 3.4, 0.42, ink);
      dots(x, 'DRIVE', 2.4, 7.0, 0.42, ink);
      dots(x, '3.5', 2.4, 11.4, 0.95, ink);
      x.fillStyle = ink; x.fillRect(2.4, 19.6, 15.8, 0.12);
      mono(x, 1.05, 700); x.fillText('DW-01', 2.4, 21.9);
      mono(x, 0.82, 600); x.fillText('SATA III  6 Gb/s', 2.4, 23.5); x.fillText('CAPACITY  1 ALBUM', 2.4, 24.9);
      x.fillText('DEWENTAO.COM', 2.4, 26.3);
      for (var i = 0, a = 2.4; a < 13; i++) { var w = 0.12 + rnd() * 0.3; if (i % 2 === 0) x.fillRect(a, 28.2, w, 2.6); a += w + 0.1; }
      x.fillStyle = '#e0302a'; x.beginPath(); x.arc(17.6, 4.2, 0.6, 0, 6.3); x.fill();
    });
  }
  function paintChip(x) {
    inReg(x, 'sub', 20, 20, 0, 0, function (x) {
      x.fillStyle = '#121513'; x.fillRect(0, 0, 20, 20);
      x.fillStyle = '#b8974f';
      for (var i = 0; i < 22; i++) { var p = 0.9 + i * 0.83; x.fillRect(p, 0.25, 0.45, 0.6); x.fillRect(p, 19.15, 0.45, 0.6); x.fillRect(0.25, p, 0.6, 0.45); x.fillRect(19.15, p, 0.6, 0.45); }
      [[1.6, 1.6], [17.4, 1.6], [1.6, 17.4], [17.4, 17.4], [10, 1.5], [10, 18.5]].forEach(function (c) { smd(x, c[0], c[1], false, true); });
      x.fillStyle = '#c9c9c4'; x.beginPath(); x.moveTo(1.1, 2.6); x.lineTo(2.6, 1.1); x.lineTo(1.1, 1.1); x.fill();
      mono(x, 0.7, 600); x.fillStyle = 'rgba(200,200,190,.55)'; x.fillText('DW·A1  2612', 4, 2.0);
    });
    inReg(x, 'lid', 10, 10, 0, 0, function (x) {
      var g = x.createRadialGradient(5, 5, 0.2, 5, 5, 7); g.addColorStop(0, '#e4e5e3'); g.addColorStop(1, '#a9aaa8');
      x.fillStyle = g; x.fillRect(0, 0, 10, 10);
      for (var r = 0.3; r < 7.2; r += 0.09) { x.strokeStyle = 'rgba(' + (rnd() < 0.5 ? '255,255,255' : '0,0,0') + ',' + rnd() * 0.1 + ')'; x.lineWidth = 0.04; x.beginPath(); x.arc(5, 5, r, 0, 6.3); x.stroke(); }
      dots(x, 'DWT', 2.05, 2.2, 0.34, '#2f3032');
      dots(x, 'A1', 3.3, 5.1, 0.34, '#2f3032');
      x.fillStyle = '#2f3032'; mono(x, 0.55, 700); x.textAlign = 'center';
      x.fillText('ARCHIVE CORE', 5, 8.4); mono(x, 0.42, 600); x.fillText('2612 · X35 · 6G', 5, 9.1);
      x.textAlign = 'left';
      x.fillStyle = '#e0302a'; x.beginPath(); x.arc(8.7, 1.3, 0.38, 0, 6.3); x.fill();
      x.fillStyle = '#2f3032'; x.beginPath(); x.arc(1.2, 1.2, 0.22, 0, 6.3); x.fill();
    });
    function can(name, w, h, label, sub) {
      inReg(x, name, w, h, 0, 0, function (x) {
        brushed(x, 0, 0, w, h, '#9a9c9f', '#7d7f82', 40, 0.06);
        x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 0.35; x.strokeRect(0.5, 0.5, w - 1, h - 1);
        for (var yy = 2.5; yy < h - 1.5; yy += 3) for (var xx = 2.5; xx < w - 1.5; xx += 3) {
          x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.arc(xx, yy, 0.45, 0, 6.3); x.fill();
          x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.arc(xx - 0.1, yy - 0.1, 0.3, 0, 6.3); x.fill();
        }
        x.fillStyle = 'rgba(40,41,43,.9)'; x.fillRect(2.2, h / 2 - 2.6, w - 4.4, 5.2);
        x.fillStyle = '#c8c8c3'; mono(x, 1.2, 700); x.fillText(label, 3, h / 2 - 0.3);
        mono(x, 0.75, 600); x.fillText(sub, 3, h / 2 + 1.6);
      });
    }
    can('canA', 18, 20, 'NAND', '1 ALBUM · TLC');
    can('canB', 18, 24, 'PMU', '5V / 12V · DWT');
  }
  function paintBack(x) {
    inReg(x, 'back', 101.6, 147, 0, 0, function (x) {
      brushed(x, 0, 0, 101.6, 147, '#a9aaad', '#8b8c8f', 260, 0.05);
      x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 0.8; x.strokeRect(0.6, 0.6, 100.4, 145.8);
      [[6, 6], [95.6, 6], [6, 141], [95.6, 141], [6, 73.5], [95.6, 73.5]].forEach(function (s) {
        x.fillStyle = '#3d3e41'; x.beginPath(); x.arc(s[0], s[1], 2.1, 0, 6.3); x.fill();
        x.fillStyle = '#76777a'; x.beginPath(); x.arc(s[0], s[1], 1.5, 0, 6.3); x.fill();
        x.strokeStyle = '#2c2d2f'; x.lineWidth = 0.35;
        for (var a = 0; a < 3; a++) { x.beginPath(); var t = a * Math.PI / 3; x.moveTo(s[0] - Math.cos(t) * 0.9, s[1] - Math.sin(t) * 0.9); x.lineTo(s[0] + Math.cos(t) * 0.9, s[1] + Math.sin(t) * 0.9); x.stroke(); }
      });
      dots(x, 'DEWEN TAO', 12, 11, 0.55, 'rgba(40,41,44,.75)');
      x.fillStyle = 'rgba(40,41,44,.7)'; mono(x, 1.5, 600); x.fillText('3.5" ARCHIVE DRIVE · DW-35', 12, 19.6);
      // barcode sticker
      x.fillStyle = 'rgba(0,0,0,.25)'; rr(x, 12.3, 30.4, 78, 32, 1.4); x.fill();
      x.fillStyle = '#f2f1ec'; rr(x, 12, 30, 78, 32, 1.4); x.fill();
      x.fillStyle = '#1d1d1f'; mono(x, 1.8, 700); x.fillText('DEWEN TAO', 15.5, 35);
      mono(x, 1.25, 600); x.fillText('3D ARCHIVE DRIVE   MODEL DW-35   6Gb/s', 15.5, 37.6);
      var bx = 15.5, sn = '';
      for (var i = 0; i < 10; i++) sn += '0123456789ABCDEF'[Math.floor(rnd() * 16)];
      while (bx < 86) { var w = 0.28 * (1 + Math.floor(rnd() * 3)); if (rnd() < 0.55) x.fillRect(bx, 40, w, 13.5); bx += w; }
      mono(x, 1.5, 600); x.fillText('S/N  DWT35-' + sn, 15.5, 56.4);
      mono(x, 1.05, 600); x.fillText('+5V 0.60A   +12V 0.45A   ' + new Date().getFullYear(), 15.5, 59.2);
      x.fillStyle = '#e0302a'; x.beginPath(); x.arc(86, 34.2, 0.9, 0, 6.3); x.fill();
      // regulatory-ish block
      x.fillStyle = 'rgba(40,41,44,.72)'; mono(x, 1.2, 600);
      ['MODEL DW-35 · ARCHIVE DRIVE', 'DESIGNED BY DEWEN TAO', 'ASSEMBLED IN THE ARCHIVE', 'CAPACITY: ONE ALBUM', 'HANDLE WITH CARE · ESD'].forEach(function (t, i) { x.fillText(t, 12, 96 + i * 2.6); });
      x.strokeStyle = 'rgba(40,41,44,.7)'; x.lineWidth = 0.3;
      for (i = 0; i < 4; i++) { x.strokeRect(12 + i * 6.2, 112, 4.6, 4.6); }
      x.beginPath(); x.arc(14.3, 114.3, 1.4, 0, 6.3); x.stroke();
      x.beginPath(); x.moveTo(18.8, 112.6); x.lineTo(22.3, 116); x.moveTo(22.3, 112.6); x.lineTo(18.8, 116); x.stroke();
      // QR sticker → https://dewentao.com
      x.fillStyle = 'rgba(0,0,0,.25)'; rr(x, 58.3, 88.4, 33, 41, 1.4); x.fill();
      x.fillStyle = '#f2f1ec'; rr(x, 58, 88, 33, 41, 1.4); x.fill();
      var m = 1.0, qx = 62, qy = 92;
      x.fillStyle = '#111112';
      for (var yy = 0; yy < 25; yy++) for (var xx = 0; xx < 25; xx++) if (QR[yy][xx] === '1') x.fillRect(qx + xx * m, qy + yy * m, m + 0.02, m + 0.02);
      mono(x, 1.7, 700); x.textAlign = 'center'; x.fillText('DEWENTAO.COM', 74.5, 122.6);
      mono(x, 1.05, 600); x.fillText('ARCHIVE KEY · SCAN', 74.5, 125.6); x.textAlign = 'left';
    });
  }
  function paintDock(x) {
    var r = R.dock;
    x.save(); x.translate(r.x, r.y);
    brushed(x, 0, 0, r.w, r.h, '#2a2b2e', '#1d1e20', 120, 0.04);
    x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2; x.strokeRect(6, 6, r.w - 12, r.h - 12);
    // status LED labels (the LEDs themselves are parts) — upper left
    x.fillStyle = 'rgba(230,230,225,.55)'; mono(x, 9, 600);
    x.fillText('ACT', 26, 52); x.fillText('LNK', 50, 52); x.fillText('PWR', 75, 52);
    if (window.DotFont) DotFont.draw(x, 'DATA DOCK', 130, 22, { pitch: 5.2, r: 2.1, on: '#e8e8e3' });
    x.fillStyle = 'rgba(230,230,225,.6)'; mono(x, 11, 600);
    x.fillText('DW-D1  ·  SATA III  ·  6 Gb/s  ·  HOT-SWAP', 132, 78);
    mono(x, 9, 500); x.fillStyle = 'rgba(230,230,225,.35)'; x.fillText('INSERT DRIVE FACE FORWARD  ·  DO NOT FORCE', 132, 96);
    x.fillStyle = '#e0302a'; x.beginPath(); x.arc(118, 30, 4, 0, 6.3); x.fill();
    // vents on the right
    for (var row = 0; row < 4; row++) for (var c = 0; c < 18; c++) {
      x.fillStyle = '#0b0b0c'; rr(x, 640 + c * 18, 26 + row * 22, 11, 14, 5); x.fill();
      x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(641 + c * 18, 39 + row * 22, 9, 1);
    }
    // LED groove (the strip is a part)
    x.fillStyle = '#0c0c0d'; rr(x, 72, 140, 880, 12, 6); x.fill();
    mono(x, 8, 600); x.fillStyle = 'rgba(230,230,225,.4)'; x.fillText('DATA', 30, 150); x.fillText('6G', 965, 150);
    x.restore();
  }
  var atlasCanvas = null;
  function atlas() {
    if (atlasCanvas) return atlasCanvas;
    var c = document.createElement('canvas'); c.width = AW; c.height = AH;
    var x = c.getContext('2d');
    x.fillStyle = '#777'; x.fillRect(0, 0, AW, AH);
    seed = 11;
    paintPCB(x); paintFlex(x); paintPlates(x); paintChip(x); paintBack(x); paintDock(x);
    atlasCanvas = c;
    return c;
  }

  /* ---------- the drive, as parts ---------- */
  function P(list, k, X0, Y0, X1, Y1, Z0, Z1, o) {
    o = o || {};
    var r = o.r == null ? 0.25 : o.r;
    var part = {
      k: k, rect: [X0, Y0, X1, Y1], z1: Z1,
      c: [-HX + (Z0 + Z1) / 2 * MM, HY - (Y0 + Y1) / 2 * MM, HZ - (X0 + X1) / 2 * MM],
      h: [(Z1 - Z0) / 2 * MM, (Y1 - Y0) / 2 * MM, (X1 - X0) / 2 * MM],
      r: r * MM, m: o.m || (r > 0 ? [1, 1, 1] : [0, 0, 0]), a: o.a || 0, w: o.w || 0,
      uv: o.uv ? R[o.uv].uv : (o.inset || null), uvName: o.uv || ''
    };
    list.push(part);
    return part;
  }
  function cyl(list, k, cx, cy, rad, Z0, Z1, o) { o = o || {}; o.r = rad; o.m = [0, 1, 1]; return P(list, k, cx - rad, cy - rad, cx + rad, cy + rad, Z0, Z1, o); }
  function flexRun(list, X0, Y0, X1, Y1, vert, lift) { return P(list, K.FLEX, X0, Y0, X1, Y1, 21.5 + (lift || 0), 21.8 + (lift || 0), { uv: vert ? 'flexV' : 'flexH', r: 0 }); }
  function fold(list, X0, Y0, w, ang) {   // a flex folded through 90° (texture: left → top; ang turns it in the face)
    return P(list, K.FLEX, X0, Y0, X0 + w, Y0 + w, 21.5, 21.95, { uv: 'flexC', a: ang, r: 0 });
  }
  function zif(list, X0, Y0, X1, Y1, latch) {
    P(list, K.BLACK, X0, Y0, X1, Y1, 21.4, 22.6, { r: 0.2 });
    P(list, K.METAL, latch[0], latch[1], latch[2], latch[3], 22.6, 22.85, { r: 0.1 });
  }
  var driveCache = null;
  function drive() {
    if (driveCache) return driveCache;
    var o = [], g = [];
    // layer 4 — body, rim, inner border, logic board
    P(o, K.BODY, 0, 0, 101.6, 147, 0, 20.6, { r: 2.2 });
    P(o, K.METAL, 0, 0, 101.6, 3.5, 20.1, 26.1, { r: 0.8 });
    P(o, K.METAL, 0, 143.5, 101.6, 147, 20.1, 26.1, { r: 0.8 });
    P(o, K.METAL, 0, 0, 3.5, 147, 20.1, 26.1, { r: 0.8 });
    P(o, K.METAL, 98.1, 0, 101.6, 147, 20.1, 26.1, { r: 0.8 });
    P(o, K.GRAPH, 3.4, 3.4, 98.2, 6, 20.4, 23.6, { r: 0.3 });
    P(o, K.GRAPH, 3.4, 141, 98.2, 143.6, 20.4, 23.6, { r: 0.3 });
    P(o, K.GRAPH, 3.4, 6, 6, 141, 20.4, 23.6, { r: 0.3 });
    P(o, K.GRAPH, 95.6, 6, 98.2, 141, 20.4, 23.6, { r: 0.3 });
    P(o, K.PCB, 6, 6, 95.6, 141, 20.4, 21.4, { uv: 'pcb', r: 0 });
    P(o, K.LED, 4.25, 26, 5.35, 120, 23.2, 23.62, { w: 1, r: 0.3 });            // glyph strip in the inner border
    P(o, K.RED, 101.0, 14, 103.8, 23, 9, 17, { r: 0.6 });                         // pull tab
    P(o, K.BLACK, 26, 141, 62, 148.8, 3, 15, { r: 0.4 });                         // SATA data
    P(o, K.GOLD, 28, 148.5, 60, 148.95, 6.5, 11.5, { r: 0 });
    P(o, K.BLACK, 64, 141, 80, 148.8, 3, 15, { r: 0.4 });                         // SATA power
    P(o, K.GOLD, 66, 148.5, 78, 148.95, 6.5, 11.5, { r: 0 });
    // layer 3 — under the glass
    P(o, K.BLACK, 26, 98, 46, 118, 21.4, 21.95, { uv: 'sub', r: 0.3 });            // U1: substrate
    P(o, K.METAL, 28.6, 100.6, 43.4, 115.4, 21.95, 22.5, { r: 0.7 });             // lid
    P(o, K.LED, 30.4, 102.4, 41.6, 113.6, 22.5, 22.62, { r: 1.4, m: [0, 1, 1], w: 3 });   // glowing seam
    P(o, K.METAL, 31, 103, 41, 113, 22.5, 22.95, { uv: 'lid', r: 1.0, m: [0, 1, 1] });   // engraved plateau
    [[27.2, 96.5], [44.8, 96.5], [24.9, 100.5], [24.9, 115.5], [47.3, 115.8], [38.5, 119.4]].forEach(function (c) {
      P(o, K.GOLD, c[0] - 0.6, c[1] - 0.3, c[0] + 0.6, c[1] + 0.3, 21.4, 21.9, { r: 0.08 });
    });
    zif(o, 30, 92, 42, 95.6, [30.3, 92.2, 41.7, 93.0]);                         // J1 colour screen
    flexRun(o, 31, 50, 41, 93.5, true);
    zif(o, 46.6, 103, 50.2, 113, [49.4, 103.2, 50.0, 112.8]);                   // J2 dot-matrix
    flexRun(o, 62, 70, 70, 104, true);
    flexRun(o, 48.8, 104, 62, 112, false);
    fold(o, 62, 104, 8, 0);
    zif(o, 30, 120.5, 42, 124, [30.3, 123.0, 41.7, 123.8]);                     // J3 → J5 → SATA
    flexRun(o, 31, 123.5, 41, 136.2, true);
    zif(o, 30, 135.6, 42, 139, [30.3, 135.8, 41.7, 136.6]);
    zif(o, 21.8, 103, 25.4, 113, [22.0, 103.2, 22.6, 112.8]);                   // J4 status LEDs
    flexRun(o, 20, 104, 23.2, 112, false);
    flexRun(o, 12, 95, 20, 104, true);
    fold(o, 12, 104, 8, -Math.PI / 2);
    P(o, K.CAN, 52, 116, 70, 136, 21.4, 23.0, { uv: 'canA', r: 0.4 });             // S1 NAND
    P(o, K.CAN, 74, 76, 92, 100, 21.4, 23.0, { uv: 'canB', r: 0.4 });              // S2 PMU
    P(o, K.GRAPH, 52, 76, 58, 82, 21.4, 23.0, { r: 0.9 });                        // L1, L2 coils
    P(o, K.GRAPH, 52, 84, 58, 90, 21.4, 23.0, { r: 0.9 });
    P(o, K.METAL, 47, 92, 53, 95.8, 21.4, 22.3, { r: 1.5, m: [0, 1, 1] });        // Y1 crystal
    P(o, K.LED, 44, 120.2, 46, 121.4, 21.4, 21.9, { w: 0, r: 0.2 });              // DS1
    P(o, K.BLACK, 8, 121, 18, 131, 21.4, 22.2, { r: 0.2 });                       // U3
    [[8.8, 103], [8.8, 139.2], [93, 102], [93, 139.6], [52.4, 59.8]].forEach(function (s) { cyl(o, K.SCREW, s[0], s[1], 1.05, 21.4, 21.95); });
    // layer 2 — glass
    P(g, K.GLASS, 4.4, 4.4, 97.2, 142.6, 23.6, 24.4, { r: 0.6 });
    // layer 1 — on the glass
    P(o, K.SCREEN, 9, 9, 92.6, 57, 24.4, 25.6, { r: 1.2, inset: [1.8 / 83.6, 1.8 / 48, 1 - 1.8 / 83.6, 1 - 4.2 / 48] });
    P(o, K.DOTS, 44, 61, 92.6, 73.4, 24.4, 25.4, { r: 0.8, inset: [1.2 / 48.6, 1.2 / 12.4, 1 - 1.2 / 48.6, 1 - 1.2 / 12.4] });
    P(o, K.METAL, 9, 61, 23, 100, 24.4, 25.3, { uv: 'plateL', r: 6, m: [0, 1, 1] }); // aluminium island
    cyl(o, K.METAL, 16, 70.5, 4.4, 25.3, 26.0);
    cyl(o, K.BLACK, 16, 70.5, 3.2, 26.0, 26.08);
    cyl(o, K.LED, 16, 70.5, 1.0, 26.08, 26.16, { w: 0 });
    cyl(o, K.METAL, 16, 87, 4.8, 25.3, 26.0);
    cyl(o, K.BLACK, 16, 87, 3.6, 26.0, 26.08);
    cyl(o, K.LED, 16, 87, 1.1, 26.08, 26.16, { w: 1 });
    P(o, K.METAL, 72, 104, 92.6, 138, 24.4, 25.0, { uv: 'plateR', r: 1.4, m: [0, 1, 1] });
    [[74.2, 106.2], [90.4, 106.2], [74.2, 135.8], [90.4, 135.8]].forEach(function (s) { cyl(o, K.SCREW, s[0], s[1], 0.9, 25.0, 25.35); });
    driveCache = { opaque: o, glass: g };
    return driveCache;
  }

  /* ---------- the dock (local units; origin = the slot's mouth, +x towards the viewer, y up, z across) ---------- */
  var DOCK = { hx: 0.34, hz: 0.82, top: -0.03, bottom: -0.35 };
  function D(list, k, c, h, o) {
    o = o || {};
    var r = o.r == null ? 0.006 : o.r;
    list.push({ k: k, c: c, h: h, r: r, m: o.m || (r > 0 ? [1, 1, 1] : [0, 0, 0]), a: 0, w: o.w || 0, uv: o.uv ? R[o.uv].uv : null });
  }
  var dockCache = null;
  function dock() {
    if (dockCache) return dockCache;
    var d = [];
    D(d, K.GRAPH, [0, -0.19, 0], [0.34, 0.16, 0.82], { r: 0.025 });
    D(d, K.METAL, [0.2425, -0.015, 0], [0.0975, 0.015, 0.82]);
    D(d, K.METAL, [-0.2425, -0.015, 0], [0.0975, 0.015, 0.82]);
    D(d, K.METAL, [0, -0.015, 0.6775], [0.145, 0.015, 0.1425]);
    D(d, K.METAL, [0, -0.015, -0.6775], [0.145, 0.015, 0.1425]);
    D(d, K.RED, [0, -0.012, 0.528], [0.05, 0.02, 0.007], { r: 0.003 });
    D(d, K.RED, [0, -0.012, -0.528], [0.05, 0.02, 0.007], { r: 0.003 });
    D(d, K.DOCKLED, [0.158, 0.0015, 0], [0.005, 0.0016, 0.5], { r: 0.001 });
    D(d, K.DOCKLED, [-0.158, 0.0015, 0], [0.005, 0.0016, 0.5], { r: 0.001 });
    D(d, K.GRAPH, [0.343, -0.19, 0], [0.004, 0.13, 0.74], { uv: 'dock', r: 0.002 });
    D(d, K.DOCKLED, [0.349, -0.2715, 0], [0.003, 0.0045, 0.6], { r: 0.002 });
    [0.69, 0.655, 0.62].forEach(function (z, i) { D(d, K.LED, [0.348, -0.1, z], [0.003, 0.007, 0.007], { w: i === 2 ? 0 : 2, r: 0.003 }); });
    [[-0.08, 0.705], [-0.3, 0.705], [-0.08, -0.705], [-0.3, -0.705]].forEach(function (s) {
      D(d, K.SCREW, [0.348, s[0], s[1]], [0.004, 0.011, 0.011], { r: 0.011, m: [0, 1, 1] });
    });
    for (var i = 0; i < 6; i++) {
      var x0 = -0.25 + i * 0.1;
      D(d, K.GRAPH, [x0, -0.19, 0.84], [0.013, 0.135, 0.025], { r: 0.004 });
      D(d, K.GRAPH, [x0, -0.19, -0.84], [0.013, 0.135, 0.025], { r: 0.004 });
    }
    [[0.2, 0.6], [0.2, -0.6], [-0.2, 0.6], [-0.2, -0.6]].forEach(function (f) { D(d, K.BLACK, [f[0], -0.365, f[1]], [0.06, 0.016, 0.09], { r: 0.008 }); });
    D(d, K.BLACK, [-0.12, -0.95, 0.42], [0.036, 0.62, 0.036], { r: 0.036, m: [1, 0, 1] });   // cable away below the screen
    dockCache = d;
    return d;
  }

  /* ---------- the rack's drives: one picture of the same design ---------- */
  function lodCanvas() {
    var W = 1024, H = 1482, s = W / 101.6, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), A = atlas(), dr = drive();
    var col = {}; col[K.METAL] = '#b9bab8'; col[K.GRAPH] = '#2a2b2e'; col[K.BLACK] = '#0d0d0e'; col[K.SCREEN] = '#050506';
    col[K.DOTS] = '#060606'; col[K.GOLD] = '#b8954f'; col[K.RED] = '#d8282b'; col[K.SCREW] = '#6d6e70'; col[K.LED] = '#3a1513';
    col[K.BODY] = '#8e8f92'; col[K.CAN] = '#8e9093'; col[K.FLEX] = '#d7d6cf';
    x.scale(s, s);
    dr.opaque.slice().sort(function (a, b) { return a.z1 - b.z1; }).forEach(function (p) {
      var r = p.rect, w = r[2] - r[0], h = r[3] - r[1], rad = p.r / MM;
      if (r[3] > 147.5 || r[2] > 101.7) return;   // sticks out past the face (SATA, pull tab)
      x.save(); x.translate((r[0] + r[2]) / 2, (r[1] + r[3]) / 2); if (p.a) x.rotate(-p.a);
      if (p.z1 > 24) { x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 1.2 * s; x.shadowOffsetY = 0.4 * s; }
      rr(x, -w / 2, -h / 2, w, h, Math.min(rad, w / 2, h / 2));
      if (p.uvName) {
        x.save(); x.clip(); x.shadowColor = 'transparent';
        var g = R[p.uvName]; x.drawImage(A, g.x, g.y, g.w, g.h, -w / 2, -h / 2, w, h); x.restore();
      } else { x.fillStyle = col[p.k] || '#888'; x.fill(); }
      x.restore();
    });
    // the glass: a faint sheen and the glare from the top-right
    var gl = x.createLinearGradient(101.6, 0, 40, 90);
    gl.addColorStop(0, 'rgba(255,255,255,.14)'); gl.addColorStop(0.35, 'rgba(255,255,255,.03)'); gl.addColorStop(0.36, 'rgba(255,255,255,0)');
    x.fillStyle = gl; x.fillRect(4.4, 4.4, 92.8, 138.2);
    return c;
  }

  window.DriveModel = { K: K, HX: HX, HY: HY, HZ: HZ, MM: MM, DOCK: DOCK, drive: drive, dock: dock, atlas: atlas,
                        lodCanvas: lodCanvas, backUV: function () { return R.back.uv; } };
})();
