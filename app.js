(function () {
  'use strict';
  var PAPERS = { Letter: { w: 215.9, h: 279.4 }, A4: { w: 210, h: 297 } };
  var TITLE_H = 9; var NAME_H = 8; var HEAD_GAP = 3; var KEY_HEAD_H = 9; var INSTR_H = 7; var PAGE_HEAD_H = 8; var GUESS_H = 9;
  var ORDER = ['star', 'heart', 'fish', 'rocket', 'house', 'pine', 'balloon', 'apple'];
  var LABELS = { star: 'Star', heart: 'Heart', fish: 'Fish', rocket: 'Rocket', house: 'House', pine: 'Pine tree', balloon: 'Balloon', apple: 'Apple' };
  var lastState = { valid: false, error: 'not rendered' };
  function el(id) { return document.getElementById(id); }
  function round3(v) { return Math.round(v * 1000) / 1000; }
  function svgEl(tag, attrs) { var n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function starPoints() { var pts = []; for (var i = 0; i < 10; i++) { var r = i % 2 === 0 ? 44 : 19; var a = -Math.PI / 2 + i * Math.PI / 5; pts.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)]); } return pts; }
  function heartPoints() { var pts = []; for (var i = 0; i < 48; i++) { var t = i * 2 * Math.PI / 48; var x = 16 * Math.pow(Math.sin(t), 3); var y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); pts.push([x, -y]); } return pts; }
  function normalize(pts) {
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(function (p) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
    var w = maxX - minX || 1, h = maxY - minY || 1, s = 88 / Math.max(w, h);
    return pts.map(function (p) { return [round3(50 + (p[0] - (minX + w / 2)) * s), round3(50 + (p[1] - (minY + h / 2)) * s)]; });
  }
  var RAW = {
    star: starPoints(),
    heart: heartPoints(),
    fish: [[4,50],[28,26],[58,18],[82,28],[96,10],[88,50],[96,90],[82,72],[58,82],[28,74]],
    rocket: [[50,2],[68,18],[72,44],[88,68],[88,84],[68,76],[68,94],[32,94],[32,76],[12,84],[12,68],[28,44],[32,18]],
    house: [[50,6],[92,42],[84,42],[84,94],[16,94],[16,42],[8,42]],
    pine: [[50,2],[66,26],[58,26],[76,50],[66,50],[86,76],[60,76],[60,96],[40,96],[40,76],[14,76],[34,50],[24,50],[42,26],[34,26]],
    balloon: [[50,4],[78,14],[90,38],[84,62],[66,76],[58,84],[62,88],[62,96],[38,96],[38,88],[42,84],[34,76],[16,62],[10,38],[22,14]],
    apple: [[50,24],[60,12],[68,18],[82,26],[92,44],[88,68],[74,86],[58,94],[50,90],[42,94],[26,86],[12,68],[8,44],[18,26],[34,18],[40,12]]
  };
  var SHAPES = {};
  ORDER.forEach(function (k) { SHAPES[k] = normalize(RAW[k]); });
  function sampleOutline(pts, n) {
    var segs = [], total = 0, i, a, b, len;
    for (i = 0; i < pts.length; i++) { a = pts[i]; b = pts[(i + 1) % pts.length]; len = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a: a, b: b, len: len, start: total }); total += len; }
    var out = [];
    for (var k = 0; k < n; k++) {
      var d = k * total / n, seg = segs[segs.length - 1];
      for (i = 0; i < segs.length; i++) { if (d >= segs[i].start && d <= segs[i].start + segs[i].len) { seg = segs[i]; break; } }
      var t = seg.len ? (d - seg.start) / seg.len : 0;
      out.push([round3(seg.a[0] + (seg.b[0] - seg.a[0]) * t), round3(seg.a[1] + (seg.b[1] - seg.a[1]) * t)]);
    }
    return { points: out, perimeter: round3(total) };
  }
  function labelFor(i, mode) {
    if (mode === 'twos') return String((i + 1) * 2);
    if (mode === 'fives') return String((i + 1) * 5);
    if (mode === 'letters') { var s = '', n = i; do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0); return s; }
    return String(i + 1);
  }
  function instructionFor(mode, n) {
    if (mode === 'twos') return 'Connect by 2s, back to the first dot.';
    if (mode === 'fives') return 'Connect by 5s, back to the first dot.';
    if (mode === 'letters') return 'Connect A, B, C ... back to A.';
    return 'Connect 1 to ' + n + ', then back to 1.';
  }
  function render() {
    var sheet = el('sheet');
    var title = String(el('titleInput').value || '').trim();
    var firstShape = el('pictureSelect').value;
    var dotCount = Number(el('dotsSelect').value);
    var numbering = el('numberingSelect').value;
    var setSize = Number(el('setSelect').value);
    var margin = Number(el('marginSelect').value);
    var hintOn = el('hintCheck').checked;
    var nameLine = el('nameLineCheck').checked;
    var keyOn = el('keyCheck').checked;
    var paper = el('paperSelect').value;
    var orientation = el('orientationSelect').value;
    var pd = PAPERS[paper]; var pw = orientation === 'landscape' ? pd.h : pd.w; var ph = orientation === 'landscape' ? pd.w : pd.h;
    var innerW = round3(pw - 2 * margin); var innerH = round3(ph - 2 * margin);
    var header1Mm = (title ? TITLE_H : 0) + (nameLine ? NAME_H : 0) + ((title || nameLine) ? HEAD_GAP : 0);
    sheet.dataset.orientation = orientation; sheet.dataset.paper = paper;
    el('pageRule').textContent = '@page { size: ' + paper + ' ' + orientation + '; margin: 0; }';
    var base = { title: title, firstShape: firstShape, dotCount: dotCount, numbering: numbering, setSize: setSize, marginMm: margin, hintOn: hintOn, nameLine: nameLine, keyOn: keyOn, paper: paper, orientation: orientation, pw: pw, ph: ph, innerW: innerW, innerH: innerH, header1Mm: header1Mm };
    function fail(msg) { sheet.textContent = ''; var m = document.createElement('div'); m.className = 'chart-error'; m.textContent = msg; sheet.appendChild(m); el('sheetInfo').textContent = ''; var eb = el('formError'); eb.hidden = false; eb.textContent = msg; el('printBtn').disabled = true; lastState = Object.assign({}, base, { valid: false, error: msg, pages: 0, pagesQ: 0, pagesK: 0, totalPages: 0, pictures: [], renderedDots: 0 }); return lastState; }
    if (title.length > 40) return fail('Sheet title must be 40 characters or fewer.');
    if (title && title.length * 6.5 * 0.58 > innerW) return fail('Sheet title is too long for this paper and margins. Shorten the title or reduce the margins.');
    if (ORDER.indexOf(firstShape) === -1) return fail('Choose a picture.');
    if ([15, 25, 40, 60, 90].indexOf(dotCount) === -1) return fail('Choose 15, 25, 40, 60 or 90 dots.');
    if (['ones', 'twos', 'fives', 'letters'].indexOf(numbering) === -1) return fail('Choose a numbering style.');
    if ([1, 2, 4, 8].indexOf(setSize) === -1) return fail('Choose 1, 2, 4 or 8 pictures.');
    if ([10, 15, 20].indexOf(margin) === -1) return fail('Choose margins of 10, 15 or 20 mm.');
    var firstIdx = ORDER.indexOf(firstShape);
    var pictures = [];
    for (var s = 0; s < setSize; s++) {
      var shapeKey = ORDER[(firstIdx + s) % ORDER.length];
      var sampled = sampleOutline(SHAPES[shapeKey], dotCount);
      var labels = sampled.points.map(function (_, i) { return labelFor(i, numbering); });
      pictures.push({ shape: shapeKey, label: LABELS[shapeKey], dotCount: dotCount, labels: labels, points: sampled.points, perimeter: sampled.perimeter, outline: SHAPES[shapeKey] });
    }
    sheet.style.setProperty('--pw', pw + 'mm'); sheet.style.setProperty('--ph', ph + 'mm');
    sheet.textContent = '';
    var renderedDots = 0;
    function textEl(svg, x, y, str, size, anchor, cls, fill, weight) { var t = svgEl('text', { x: round3(x), y: round3(y), 'text-anchor': anchor || 'middle', 'font-size': size || 5, 'font-weight': weight || 600, fill: fill || '#16202e', 'class': cls || 'dd-label' }); t.textContent = str; svg.appendChild(t); return t; }
    function drawPage(pic, kind, pageIdx) {
      var isKey = kind === 'k';
      var page = document.createElement('div'); page.className = 'sheet-page' + (isKey ? ' key-page' : ' question-page'); page.dataset.kind = kind; page.dataset.shape = pic.shape; page.style.aspectRatio = pw + ' / ' + ph;
      var svg = svgEl('svg', { viewBox: '0 0 ' + pw + ' ' + ph, role: 'img', 'aria-label': (isKey ? 'Answer key ' + pic.label : 'Connect the dots ' + pic.label) });
      var hy = margin;
      if (isKey) {
        textEl(svg, pw / 2, hy + 6.5, 'Answer Key - ' + pic.label, 6.5, 'middle', 'dd-key-title', '#16202e', 700);
        hy += KEY_HEAD_H;
      } else {
        if (pageIdx === 0) {
          if (title) { textEl(svg, pw / 2, hy + 7, title, 6.5, 'middle', 'dd-title', '#16202e', 700); hy += TITLE_H; }
          if (nameLine) {
            var ny = round3(hy + 6);
            textEl(svg, margin, ny, 'Name:', 4.5, 'start', 'dd-name-label', '#33475f');
            svg.appendChild(svgEl('line', { x1: round3(margin + 11), y1: round3(ny + 0.4), x2: round3(margin + 82), y2: round3(ny + 0.4), stroke: '#3366aa', 'stroke-width': 0.4, 'class': 'dd-name-line' }));
            textEl(svg, margin + 92, ny, 'Date:', 4.5, 'start', 'dd-date-label', '#33475f');
            svg.appendChild(svgEl('line', { x1: round3(margin + 103), y1: round3(ny + 0.4), x2: round3(margin + 145), y2: round3(ny + 0.4), stroke: '#3366aa', 'stroke-width': 0.4, 'class': 'dd-name-line' }));
            hy += NAME_H;
          }
          if (title || nameLine) hy += HEAD_GAP;
        } else {
          textEl(svg, pw / 2, hy + 6, pic.label, 6, 'middle', 'dd-pic-title', '#16202e', 700);
          hy += PAGE_HEAD_H;
        }
        textEl(svg, pw / 2, hy + 5, instructionFor(numbering, dotCount), 4.5, 'middle', 'dd-instruction', '#44556b', 400);
        hy += INSTR_H;
      }
      var guessH = isKey ? 0 : GUESS_H;
      var boxX = margin + 6, boxY = hy + 3, boxW = innerW - 12, boxH = innerH - (hy - margin) - guessH - 6;
      if (boxW < 40 || boxH < 40) return false;
      var scale = Math.min(boxW / 88, boxH / 88);
      var cx = margin + innerW / 2, cy = boxY + boxH / 2;
      function mapPx(p) { return [round3(cx + (p[0] - 50) * scale), round3(cy + (p[1] - 50) * scale)]; }
      var mapped = pic.points.map(mapPx);
      if (!isKey && hintOn) {
        var op = pic.outline.map(function (p) { var m = mapPx(p); return m[0] + ',' + m[1]; }).join(' ');
        svg.appendChild(svgEl('polygon', { points: op, fill: 'none', stroke: '#b8c4d2', 'stroke-width': 0.6, 'class': 'dd-hint' }));
      }
      if (isKey) {
        var ptsStr = mapped.map(function (m) { return m[0] + ',' + m[1]; }).join(' ') + ' ' + mapped[0][0] + ',' + mapped[0][1];
        svg.appendChild(svgEl('polyline', { points: ptsStr, fill: 'none', stroke: '#16202e', 'stroke-width': 0.7, 'class': 'dd-key-line' }));
      }
      var fontSize = dotCount <= 25 ? 5 : (dotCount <= 40 ? 4.2 : (dotCount <= 60 ? 3.6 : 3));
      mapped.forEach(function (m, i) {
        renderedDots++;
        var isFirst = i === 0;
        if (isFirst) svg.appendChild(svgEl('circle', { cx: m[0], cy: m[1], r: 2, fill: 'none', stroke: isKey ? '#5a6d84' : '#16202e', 'stroke-width': 0.5, 'class': 'dd-first-ring' }));
        svg.appendChild(svgEl('circle', { cx: m[0], cy: m[1], r: isFirst ? 1.2 : 0.85, fill: isKey ? '#5a6d84' : '#16202e', stroke: 'none', 'class': isFirst ? 'dd-dot dd-first' : 'dd-dot' }));
        var nearRight = m[0] > pw - margin - 11;
        var lx = nearRight ? m[0] - 2.2 : m[0] + 2.2;
        var anchor = nearRight ? 'end' : 'start';
        var ly = Math.max(margin + 3, m[1] - 1.6);
        textEl(svg, lx, ly, pic.labels[i], fontSize, anchor, 'dd-label' + (isKey ? ' dd-key-label' : ''), isKey ? '#5a6d84' : '#16202e', isFirst ? 700 : 600);
      });
      if (!isKey) {
        var gy = round3(margin + innerH - 4);
        textEl(svg, margin, gy, 'What is it?', 5, 'start', 'dd-guess-label', '#33475f', 600);
        svg.appendChild(svgEl('line', { x1: round3(margin + 28), y1: round3(gy + 0.4), x2: round3(margin + innerW * 0.55), y2: round3(gy + 0.4), stroke: '#3366aa', 'stroke-width': 0.4, 'class': 'dd-guess-line' }));
      }
      page.appendChild(svg); sheet.appendChild(page);
      return true;
    }
    var okAll = true;
    pictures.forEach(function (pic, idx) { if (!drawPage(pic, 'q', idx)) okAll = false; });
    if (!okAll) return fail('The picture area is too small for this paper and margins. Choose smaller margins or portrait orientation.');
    if (keyOn) pictures.forEach(function (pic, idx) { drawPage(pic, 'k', idx); });
    var pagesQ = pictures.length, pagesK = keyOn ? pictures.length : 0;
    el('sheetInfo').textContent = setSize + ' picture' + (setSize === 1 ? '' : 's') + ' starting at ' + LABELS[firstShape] + ', ' + dotCount + ' dots each, ' + numbering + ' - ' + pagesQ + ' question page' + (pagesQ === 1 ? '' : 's') + (keyOn ? ' + ' + pagesK + ' answer key page' + (pagesK === 1 ? '' : 's') : '') + ' - ' + paper + ' ' + orientation + '.';
    var eb2 = el('formError'); eb2.hidden = true; eb2.textContent = ''; el('printBtn').disabled = false;
    lastState = Object.assign({}, base, { valid: true, error: '', pages: pagesQ, pagesQ: pagesQ, pagesK: pagesK, totalPages: pagesQ + pagesK, pictures: pictures, renderedDots: renderedDots });
    return lastState;
  }
  function init() {
    var controls = document.querySelectorAll('#titleInput,#pictureSelect,#dotsSelect,#numberingSelect,#setSelect,#marginSelect,#hintCheck,#nameLineCheck,#keyCheck,#paperSelect,#orientationSelect');
    Array.prototype.forEach.call(controls, function (c) { c.addEventListener('input', render); c.addEventListener('change', render); });
    el('nextPictureBtn').addEventListener('click', function () { var idx = ORDER.indexOf(el('pictureSelect').value); el('pictureSelect').value = ORDER[(idx + 1) % ORDER.length]; render(); });
    el('printBtn').addEventListener('click', function () { window.print(); });
    render();
  }
  window.DotToDot = { getState: function () { return lastState; }, render: render, shapes: SHAPES, order: ORDER };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
