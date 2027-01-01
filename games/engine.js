/* =====================================================================
 * Fold engine — pure puzzle logic, shared by the game (browser) and the
 * level generator / solver (Node, tools/gen.js). No DOM access here.
 *
 * Model
 *  - The paper lives on an integer grid. A sheet is a Map from cell key to
 *    a stack of layers (bottom .. top).
 *  - A layer is a small int:  bit0 = flipped (white back facing up)
 *                             bits1-3 = front colour (1..7)
 *                             bits4-7 = crease edges L,R,T,B (render only)
 *                             bits8+  = original cell id (render only)
 *  - A fold is [axis, line, side]: axis 0 = vertical crease x=line,
 *    axis 1 = horizontal crease y=line. side 0 moves the low part
 *    (x<line), side 1 moves the high part (x>=line). The moving cells are
 *    mirrored across the crease, their stacks reversed and flipped, and
 *    laid on top of whatever is there.
 *  - The goal is ABSOLUTE: the visible top colours must fill exactly the
 *    target outline on the board (colour 0 = white back of the paper).
 * ===================================================================== */
(function (root) {
  'use strict';
  const OFF = 32, ROW = 128;
  const key = (x, y) => (x + OFF) * ROW + (y + OFF);
  const kx = k => Math.floor(k / ROW) - OFF;
  const ky = k => (k % ROW) - OFF;
  const BACK = 0;                 // colour index of the paper's back
  const E_L = 1, E_R = 2, E_T = 4, E_B = 8;

  const lf = l => l & 1;                    // flipped?
  const lc = l => (l >> 1) & 7;             // front colour
  const lid = l => l >> 8;                  // original cell id
  const top = st => { const l = st[st.length - 1]; return (l & 1) ? BACK : (l >> 1) & 7; };

  /** Parse "11.2/1122" style rows ('.' = no paper) into a sheet. */
  function make(rows) {
    const s = new Map();
    const R = Array.isArray(rows) ? rows : rows.split('/');
    R.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        const c = +ch;
        s.set(key(x, y), [(c << 1) | ((y * 16 + x) << 8)]);
      }
    });
    return s;
  }

  function clone(s) { const o = new Map(); for (const [k, st] of s) o.set(k, st.slice()); return o; }

  function bbox(s) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const k of s.keys()) {
      const x = kx(k), y = ky(k);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { x0, y0, x1, y1 };
  }

  /** Is cell key k on the moving side of fold f? */
  function moves(k, f) {
    const v = f[0] === 0 ? kx(k) : ky(k);
    return f[2] === 0 ? v < f[1] : v >= f[1];
  }

  /** Every legal fold: any grid line strictly inside the paper's bounding box, either side. */
  function folds(s) {
    const b = bbox(s), out = [];
    for (let c = b.x0 + 1; c <= b.x1; c++) { out.push([0, c, 0]); out.push([0, c, 1]); }
    for (let c = b.y0 + 1; c <= b.y1; c++) { out.push([1, c, 0]); out.push([1, c, 1]); }
    return out;
  }

  /** Reject a final move as soon as any cell would land outside the target.
   * A positive result still needs a full check for missing cells and colours. */
  function fitsTarget(s, f, target) {
    const axis = f[0], mirror = 2 * f[1] - 1;
    for (const k of s.keys()) {
      const dest = !moves(k, f) ? k : axis ? key(kx(k), mirror - ky(k)) : key(mirror - kx(k), ky(k));
      if (!target.has(dest)) return false;
    }
    return true;
  }

  /** Apply fold f and return a new sheet (input untouched). */
  function fold(s, f) {
    const [ax, c, side] = f, o = new Map(), mv = [];
    // crease edge bit for layers whose cell touches the crease, before mirroring
    const edgeBit = ax === 0 ? (side === 0 ? E_R : E_L) : (side === 0 ? E_B : E_T);
    const adj = side === 0 ? c - 1 : c;
    for (const [k, st] of s) {
      if (moves(k, f)) mv.push(k); else o.set(k, st.slice());
    }
    for (const k of mv) {
      const x = kx(k), y = ky(k);
      const nx = ax === 0 ? 2 * c - 1 - x : x, ny = ax === 1 ? 2 * c - 1 - y : y;
      const onCrease = (ax === 0 ? x : y) === adj;
      const st = s.get(k), add = [];
      for (let i = st.length - 1; i >= 0; i--) {
        let l = st[i];
        if (onCrease) l |= edgeBit << 4;
        l = mirrorEdges(l, ax) ^ 1;
        add.push(l);
      }
      const nk = key(nx, ny), d = o.get(nk);
      o.set(nk, d ? d.concat(add) : add);
    }
    return o;
  }

  /** Swap crease-edge bits L<->R (vertical fold) or T<->B (horizontal fold). */
  function mirrorEdges(l, ax) {
    const e = (l >> 4) & 15;
    let n;
    if (ax === 0) n = (e & ~3) | ((e & 1) << 1) | ((e & 2) >> 1);
    else n = (e & ~12) | ((e & 4) << 1) | ((e & 8) >> 1);
    return (l & ~(15 << 4)) | (n << 4);
  }

  /** Visible top colours: Map key -> colour. */
  function view(s) { const v = new Map(); for (const [k, st] of s) v.set(k, top(st)); return v; }

  /** Canonical string of the visible picture (absolute positions). */
  function viewKey(s) {
    const a = [];
    for (const [k, st] of s) a.push(k * 8 + top(st));
    a.sort((p, q) => p - q);
    return a.join(',');
  }
  function footKey(s) { return [...s.keys()].sort((p, q) => p - q).join(','); }

  /** Full logical state (stack colours + flips, positions) — used to dedupe search. */
  function stateKey(s) {
    const ks = [...s.keys()].sort((p, q) => p - q);
    let out = '';
    for (const k of ks) { out += k + ':'; for (const l of s.get(k)) out += (l & 15).toString(16); out += ';'; }
    return out;
  }

  /** Target picture from a level: Map key -> colour. */
  function targetOf(rows, sol) { let s = make(rows); for (const f of sol) s = fold(s, f); return view(s); }

  /**
   * Match between the current paper and the target picture.
   * score = correct cells / |paper ∪ target|  (1 = solved).
   */
  function match(s, target) {
    let ok = 0, union = target.size;
    for (const [k, st] of s) {
      const t = target.get(k);
      if (t === undefined) union++;
      else if (t === top(st)) ok++;
    }
    return { ok, union, score: union ? ok / union : 0, solved: ok === union };
  }

  /** Lower bound of folds still needed to shrink paper extent to the target extent. */
  function lowerBound(b, tb) {
    const need = (cur, want) => {
      if (cur < want) return 99;
      let n = 0; while (cur > want) { cur = Math.ceil(cur / 2) > want ? Math.ceil(cur / 2) : want; n++; }
      return n;
    };
    return need(b.x1 - b.x0 + 1, tb.x1 - tb.x0 + 1) + need(b.y1 - b.y0 + 1, tb.y1 - tb.y0 + 1);
  }
  function bboxOfKeys(keys) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const k of keys) { const x = kx(k), y = ky(k); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { x0, y0, x1, y1 };
  }

  /**
   * Depth-limited search for a fold sequence of length <= maxD that reaches the
   * target picture. Returns the first move list found (shortest first), or null.
   * budget caps the number of expanded nodes (in-game hints use a small budget).
   */
  function solve(s, target, maxD, budget) {
    const tb = bboxOfKeys(target.keys());
    let nodes = 0;
    budget = budget || 5e6;
    for (let d = 0; d <= maxD; d++) {
      const seen = new Map();
      const path = [];
      const r = dfs(s, d);
      if (r) return r;
      if (nodes > budget) return null;
      function dfs(cur, left) {
        if (++nodes > budget) return null;
        if (left === 0) return match(cur, target).solved ? path.slice() : null;
        if (lowerBound(bbox(cur), tb) > left) return null;
        const sk = stateKey(cur);
        if ((seen.get(sk) || -1) >= left) return null;
        seen.set(sk, left);
        for (const f of folds(cur)) {
          // Preserve the search budget and move order when skipping a leaf.
          if (nodes >= budget) { nodes++; return null; }
          if (left === 1 && !fitsTarget(cur, f, target)) { nodes++; continue; }
          path.push(f);
          const r2 = dfs(fold(cur, f), left - 1);
          path.pop();
          if (r2) return r2;
        }
        return null;
      }
    }
    return null;
  }

  // ---- compact level codec: "v1a h-2b" <-> [[0,1,0],[1,-2,1]] ----
  function encMoves(m) { return m.map(f => (f[0] ? 'h' : 'v') + f[1] + (f[2] ? 'b' : 'a')).join(' '); }
  function decMoves(str) {
    if (!str) return [];
    return str.split(' ').map(t => [t[0] === 'h' ? 1 : 0, parseInt(t.slice(1, -1), 10), t[t.length - 1] === 'b' ? 1 : 0]);
  }
  function sameMove(a, b) { return a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }

  /** Deterministic PRNG (mulberry32). */
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const api = { key, kx, ky, BACK, E_L, E_R, E_T, E_B, lf, lc, lid, top, make, clone, bbox, bboxOfKeys, moves, folds, fold, fitsTarget,
    view, viewKey, footKey, stateKey, targetOf, match, lowerBound, solve, encMoves, decMoves, sameMove, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FoldEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
