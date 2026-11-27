/* Practice test engine v2 (CDL, citizenship, captain, GMDSS, Canada). Runs fully in the browser; nothing is sent anywhere. */
(function () {
  const cfg = window.QUIZ; const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app'); if (!app || !cfg) return;
  const L = {
    en: { qof: (a, b) => `Question ${a} of ${b}`, score: (r, w) => `${r} correct · ${w} wrong`, why: 'Why:', back: 'Back', next: 'Next', finish: 'Finish',
      passmark: (p, n) => `Pass mark: ${p} of ${n} (${Math.round(p / n * 100)}%).`, pass: 'Pass', fail: 'Not yet', of: 'of',
      passed: 'You would have passed this practice test. Aim for 90% or more three times in a row before the real one.',
      failed: p => `You need ${p} correct to pass. Review the questions below and try again.`, topicDone: 'Topic practice finished.',
      best: b => ` Your best on this device: ${b}%.`, again: 'New practice test', review: 'Review', correct: 'Correct:', yours: 'Your answer:', none: 'Not answered',
      start: 'Start practice test', topic: 'Or practise one topic', desc: (n, p) => `${n} questions, ${p} correct to pass.`, tr: 'Show English', trOff: 'Hide English',
      err: 'Could not load the questions. Please reload the page.', fig: 'Picture for this question', menu: 'All tests',
      wallT: t => `You have used today's free test: ${t}`, wallTopic: 'This topic is part of the full version', wallAll: 'Unlock the full version',
      wallP: p => `Unlimited practice tests and every topic for a one-time ${p}. No subscription.`, buy: p => `Unlock for ${p}`, have: 'I already have a key',
      keyPh: 'Licence key from your email', verify: 'Unlock', bad: 'That key was not found. Check it and try again.', neterr: 'Could not check the key. Check your connection and try again.',
      done: 'Unlocked. Thank you!', tomorrow: 'Your free test comes back tomorrow.', freeNote: 'Free: one full test per day and the first topic of each test.', fullT: 'Get the full version' },
    de: { qof: (a, b) => `Frage ${a} von ${b}`, score: (r, w) => `${r} richtig · ${w} falsch`, why: 'Erklärung:', back: 'Zurück', next: 'Weiter', finish: 'Auswerten',
      passmark: (p, n) => `Bestanden ab ${p} von ${n} richtigen Antworten.`, pass: 'Bestanden', fail: 'Noch nicht bestanden', of: 'von',
      passed: 'Mit diesem Ergebnis hätten Sie den Test bestanden. Üben Sie weiter, bis Sie sicher über 90 % liegen.',
      failed: p => `Sie brauchen ${p} richtige Antworten. Sehen Sie sich die Fragen unten an und versuchen Sie es noch einmal.`, topicDone: 'Thema abgeschlossen.',
      best: b => ` Ihr bestes Ergebnis auf diesem Gerät: ${b} %.`, again: 'Neuer Test', review: 'Falsch beantwortet', correct: 'Richtig:', yours: 'Ihre Antwort:', none: 'Nicht beantwortet',
      start: 'Test starten', topic: 'Oder ein Thema üben', desc: (n, p) => `${n} Fragen, bestanden ab ${p} richtigen Antworten.`, tr: 'Englisch anzeigen', trOff: 'Englisch ausblenden',
      err: 'Die Fragen konnten nicht geladen werden. Bitte laden Sie die Seite neu.', fig: 'Bild zur Frage', menu: 'Alle Tests',
      wallT: t => `Der kostenlose Test für heute ist verbraucht: ${t}`, wallTopic: 'Dieses Thema gehört zur Vollversion', wallAll: 'Vollversion freischalten',
      wallP: p => `Unbegrenzt viele Tests und alle Themen für einmalig ${p}. Kein Abo.`, buy: p => `Für ${p} freischalten`, have: 'Ich habe schon einen Schlüssel',
      keyPh: 'Lizenzschlüssel aus Ihrer E-Mail', verify: 'Freischalten', bad: 'Dieser Schlüssel wurde nicht gefunden. Bitte prüfen Sie die Eingabe.', neterr: 'Der Schlüssel konnte nicht geprüft werden. Bitte prüfen Sie Ihre Verbindung.',
      done: 'Freigeschaltet. Vielen Dank!', tomorrow: 'Morgen ist wieder ein Test kostenlos.', freeNote: 'Kostenlos: ein kompletter Test pro Tag und das erste Thema.', fullT: 'Vollversion freischalten' }
  }[cfg.lang || 'en'];
  let pool = null, qs = [], i = 0, answers = [], mode = 'exam', part = null, showTr = !!cfg.tr;
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shuffle = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  const AB = 'ABCD';
  const pay = cfg.pay || null;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const unlocked = () => !!pay && store.get('unlock-' + pay.sku) === '1';
  const usedKey = p => 'used-' + cfg.id + '-' + p.id;
  const buyLink = () => `<a class="btn" href="${pay.url}" target="_blank" rel="noopener">${L.buy(pay.price)}</a>`;

  function wall(p, kind) {
    app.innerHTML = `<div class="card wall"><h3>${kind === 'topic' ? L.wallTopic : kind === 'all' ? L.wallAll : L.wallT(esc(p.title))}</h3>
      ${pay ? `<p>${L.wallP(pay.price)}</p><p>${buyLink()}</p><details><summary>${L.have}</summary><p><input id="key" placeholder="${L.keyPh}" autocomplete="off"> <button id="vk">${L.verify}</button></p><p id="km" class="small"></p></details>` : ''}
      ${kind === 'day' ? `<p class="small">${L.tomorrow}</p>` : ''}</div><div class="cta">${cfg.cta}</div><div class="nav"><button class="sec" id="menu">${L.menu}</button></div>`;
    $('#menu', app).onclick = menu;
    if (pay) $('#vk', app).onclick = () => {
      const k = $('#key', app).value.trim(), m = $('#km', app); if (!k) return; m.textContent = '…';
      fetch('https://api.gumroad.com/v2/licenses/verify', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'product_id=' + encodeURIComponent(pay.product_id) + '&license_key=' + encodeURIComponent(k) + '&increment_uses_count=false' })
        .then(r => r.json()).then(d => {
          if (d.success && d.purchase && !d.purchase.refunded && !d.purchase.chargebacked) { store.set('unlock-' + pay.sku, '1'); store.set('key-' + pay.sku, k); m.textContent = L.done; setTimeout(menu, 900); }
          else m.textContent = L.bad;
        }).catch(() => { m.textContent = L.neterr; });
    };
    window.scrollTo({ top: app.offsetTop - 12 });
  }

  function draw(p) {
    let out = [];
    p.picks.forEach(pk => {
      const all = pool.questions.filter(q => q.id.startsWith(pk.pre));
      if (pk.group) { const g = {}; all.forEach(q => (g[q.g] = g[q.g] || []).push(q)); Object.keys(g).forEach(k => out.push(g[k][Math.floor(Math.random() * g[k].length)])); }
      else out = out.concat(shuffle(all.slice()).slice(0, pk.n));
    });
    return p.keepOrder ? out : shuffle(out);
  }
  function start(pid, topic) {
    const want = cfg.parts.find(p => p.id === pid);
    if (!unlocked()) {
      if (!topic && store.get(usedKey(want)) === today()) return wall(want, 'day');
      if (topic && (want.topics || []).indexOf(topic) > 0) return wall(want, 'topic');
    }
    part = want; mode = topic ? 'topic' : 'exam';
    qs = topic ? shuffle(pool.questions.filter(q => q.s === topic)) : draw(part);
    i = 0; answers = new Array(qs.length).fill(-1); render(); window.scrollTo({ top: app.offsetTop - 12 });
  }
  function render() {
    const q = qs[i], a = answers[i];
    const done = answers.filter(x => x >= 0).length, right = answers.filter((x, k) => x === qs[k].c).length;
    const tr = showTr && q.qe;
    app.innerHTML = `<div class="bar"><span>${L.qof(i + 1, qs.length)}</span><span>${L.score(right, done - right)}</span></div>
      <div class="prog"><i style="width:${(done / qs.length) * 100}%"></i></div>
      <h3 class="q">${esc(q.q)}</h3>${tr ? `<p class="tr">${esc(q.qe)}</p>` : ''}
      ${q.img ? `<img class="fig" src="${cfg.imgBase}${esc(q.img)}" alt="${L.fig}" loading="lazy">${q.cr ? `<p class="small">${esc(q.cr)}</p>` : ''}` : ''}
      <ol class="opts">${q.a.map((t, k) => `<li><button data-k="${k}" class="${a < 0 ? '' : k === q.c ? 'ok' : k === a ? 'bad' : 'dim'}" ${a >= 0 ? 'disabled' : ''}><b>${AB[k]}</b> ${esc(t)}${tr && q.ae ? `<span class="tr"> · ${esc(q.ae[k])}</span>` : ''}</button></li>`).join('')}</ol>
      ${a >= 0 && q.x ? `<p class="exp"><b>${L.why}</b> ${esc(q.x)}${tr && q.xe ? `<span class="tr"><br>${esc(q.xe)}</span>` : ''}</p>` : ''}
      <div class="nav"><button class="sec" id="prev" ${i ? '' : 'disabled'}>${L.back}</button>
      ${q.qe ? `<button class="sec" id="trb">${showTr ? L.trOff : L.tr}</button>` : ''}
      ${i < qs.length - 1 ? `<button id="next" ${a < 0 ? 'class="sec"' : ''}>${L.next}</button>` : `<button id="finish">${L.finish}</button>`}</div>
      ${mode === 'exam' ? `<p class="small">${L.passmark(part.pass, part.n)}</p>` : ''}`;
    app.querySelectorAll('.opts button').forEach(b => b.onclick = () => { answers[i] = +b.dataset.k; if (mode === 'exam' && !unlocked()) store.set(usedKey(part), today()); render(); });
    $('#prev', app).onclick = () => { i--; render(); };
    $('#trb', app) && ($('#trb', app).onclick = () => { showTr = !showTr; render(); });
    $('#next', app) && ($('#next', app).onclick = () => { i++; render(); });
    $('#finish', app) && ($('#finish', app).onclick = finish);
  }
  function finish() {
    const right = answers.filter((x, k) => x === qs[k].c).length, n = qs.length, pct = Math.round(right / n * 100);
    const need = mode === 'exam' && n === part.n ? part.pass : Math.ceil(n * part.pass / part.n), pass = right >= need;
    const key = 'best-' + cfg.id + '-' + part.id; const best = Math.max(+(store.get(key) || 0), mode === 'exam' ? pct : 0);
    if (mode === 'exam') store.set(key, best);
    const wrong = qs.map((q, k) => ({ q, a: answers[k] })).filter(x => x.a !== x.q.c);
    app.innerHTML = `<div class="result ${pass ? 'pass' : 'fail'}"><h3>${pass ? L.pass : L.fail}: ${right} ${L.of} ${n} (${pct}%)</h3>
      <p>${mode === 'exam' ? (pass ? L.passed : L.failed(need)) : L.topicDone}${best && mode === 'exam' ? L.best(best) : ''}</p></div>
      ${pay && !unlocked() ? `<div class="card"><p>${L.wallP(pay.price)}</p><p style="margin:0">${buyLink()}</p></div>` : ''}
      <div class="cta">${cfg.cta}</div>
      <div class="nav"><button id="again">${L.again}</button>${cfg.parts.length > 1 ? `<button class="sec" id="menu">${L.menu}</button>` : ''}</div>
      ${wrong.length ? `<h3>${L.review} (${wrong.length})</h3>` + wrong.map(x => `<div class="rev"><p>${esc(x.q.q)}</p><p class="okt">${L.correct} ${AB[x.q.c]}. ${esc(x.q.a[x.q.c])}</p>${x.q.x ? `<p class="exp">${esc(x.q.x)}</p>` : ''}${x.a >= 0 ? `<p class="badt">${L.yours} ${AB[x.a]}. ${esc(x.q.a[x.a])}</p>` : `<p class="badt">${L.none}</p>`}</div>`).join('') : ''}`;
    $('#again', app).onclick = () => start(part.id);
    $('#menu', app) && ($('#menu', app).onclick = menu);
    window.scrollTo({ top: app.offsetTop - 12 });
  }
  function menu() {
    const top = pay && !unlocked() ? `<div class="card buy"><h3>${L.fullT}</h3><p>${L.wallP(pay.price)}</p><p style="margin:0">${buyLink()} &nbsp; <a href="#" id="ul2">${L.have}</a></p></div>` : '';
    app.innerHTML = top + cfg.parts.map(p => {
      const tops = (p.topics || []).map(id => pool.sections.find(s => s.id === id)).filter(Boolean);
      return `<div class="card"><h3>${esc(p.title)}</h3><p>${L.desc(p.n, p.pass)}${p.note ? ' ' + esc(p.note) : ''}</p><button data-start="${p.id}">${L.start}</button>
      ${tops.length ? `<details><summary>${L.topic}</summary><ul class="topics">${tops.map((s, k) => `<li><a href="#" data-part="${p.id}" data-topic="${s.id}">${k > 0 && !unlocked() ? '🔒 ' : ''}${esc(s.title)}</a></li>`).join('')}</ul></details>` : ''}</div>`;
    }).join('') + (unlocked() ? '' : `<p class="small">${L.freeNote}${pay ? ` <a href="#" id="ul">${L.wallAll}</a>` : ''}</p>`);
    ['#ul', '#ul2'].forEach(id => { $(id, app) && ($(id, app).onclick = e => { e.preventDefault(); wall(cfg.parts[0], 'all'); }); });
    app.querySelectorAll('[data-start]').forEach(b => b.onclick = () => start(b.dataset.start));
    app.querySelectorAll('[data-topic]').forEach(a => a.onclick = e => { e.preventDefault(); start(a.dataset.part, a.dataset.topic); });
  }
  fetch(cfg.data).then(r => r.json()).then(d => { pool = d; menu(); }).catch(() => { app.innerHTML = `<p>${L.err}</p>`; });
})();
