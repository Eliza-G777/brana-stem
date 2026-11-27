/* Chemistry: hydrocarbon and reaction builder.
   Build a carbon chain (1–10 C) with one double or triple bond, branches (methyl, ethyl), halogens and OH groups.
   The IUPAC name, formulas and molar mass update live, and the reaction board lists what this molecule can do,
   with balanced equations, conditions and what you would see. */
(() => {
const { $, clamp, fit, SIMS, T, kit } = STEM;
const E = STEM.escapeHTML;
const STEMS = ['', 'meth', 'eth', 'prop', 'but', 'pent', 'hex', 'hept', 'oct', 'non', 'dec'];
const MULT = ['', '', 'di', 'tri', 'tetra', 'penta', 'hexa'];
const GROUPS = { methyl: { name: 'methyl', C: 1, H: 3, label: 'CH₃' }, ethyl: { name: 'ethyl', C: 2, H: 5, label: 'CH₂CH₃' }, F: { name: 'fluoro', X: 'F', label: 'F' }, Cl: { name: 'chloro', X: 'Cl', label: 'Cl' }, Br: { name: 'bromo', X: 'Br', label: 'Br' }, I: { name: 'iodo', X: 'I', label: 'I' }, OH: { name: 'hydroxy', O: 1, H: 1, label: 'OH' } };
const MASS = { C: 12.011, H: 1.008, O: 15.999, F: 18.998, Cl: 35.45, Br: 79.904, I: 126.904 };
const SUB = s => String(s).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
const clone = m => JSON.parse(JSON.stringify(m));
// ---- analysis of a molecule {n, bond:{t:1|2|3,pos}, subs:[{pos,g}]}
function analyse(m) {
  const errs = [], n = m.n, b = m.bond.t > 1 ? m.bond : null;
  if (b && (n < 2 || b.pos < 1 || b.pos >= n)) errs.push('A double or triple bond needs two carbons next to each other.');
  const bonds = Array.from({ length: n + 1 }, (_, i) => i ? (i > 1) + (i < n) : 0);
  if (b) { bonds[b.pos] += b.t - 1; bonds[b.pos + 1] += b.t - 1; }
  m.subs.forEach(s => { if (s.pos >= 1 && s.pos <= n) bonds[s.pos]++; });
  for (let i = 1; i <= n; i++) if (bonds[i] > 4) errs.push(`Carbon ${i} has ${bonds[i]} bonds, but carbon can only make 4.`);
  m.subs.forEach(s => { if ((s.g === 'methyl' && (s.pos === 1 || s.pos === n)) || (s.g === 'ethyl' && (s.pos <= 2 || s.pos >= n - 1))) errs.push(`A ${s.g} group on carbon ${s.pos} just makes the main chain longer. Make the chain longer instead.`); });
  const H = []; let cH = 0; for (let i = 1; i <= n; i++) { H[i] = Math.max(0, 4 - bonds[i]); cH += H[i]; }
  const f = { C: n, H: cH, O: 0, F: 0, Cl: 0, Br: 0, I: 0 };
  m.subs.forEach(s => { const g = GROUPS[s.g]; if (g.C) { f.C += g.C; f.H += g.H; } if (g.X) f[g.X]++; if (g.O) { f.O++; f.H++; } });
  const mass = Object.entries(f).reduce((s, [k, v]) => s + MASS[k] * v, 0);
  const formula = ['C', 'H', 'O', 'F', 'Cl', 'Br', 'I'].filter(k => f[k]).map(k => k + (f[k] > 1 ? SUB(f[k]) : '')).join('');
  const condensed = Array.from({ length: n }, (_, k) => { const i = k + 1; const subs = m.subs.filter(s => s.pos === i).map(s => `(${GROUPS[s.g].label})`).join(''); const link = i < n ? (b && b.pos === i ? (b.t === 2 ? '=' : '≡') : '–') : ''; return 'C' + (H[i] ? 'H' + (H[i] > 1 ? SUB(H[i]) : '') : '') + subs + link; }).join('');
  const family = m.subs.some(s => s.g === 'OH') ? 'alcohol' : m.subs.some(s => GROUPS[s.g].X) ? (b ? 'halogenated ' + (b.t === 2 ? 'alkene' : 'alkyne') : 'haloalkane') : b ? (b.t === 2 ? 'alkene' : 'alkyne') : 'alkane';
  return { errs, H, f, mass, formula, condensed, family, name: errs.length ? '–' : name(m) };
}
function name(m) {
  const n = m.n, b = m.bond.t > 1 ? m.bond : null;
  const dir = rev => { const P = p => rev ? n + 1 - p : p; return { subs: m.subs.map(s => ({ g: s.g, pos: P(s.pos) })), bpos: b ? (rev ? n - b.pos : b.pos) : null }; };
  const key = d => { const oh = d.subs.filter(s => s.g === 'OH').map(s => s.pos).sort((x, y) => x - y), other = d.subs.filter(s => s.g !== 'OH').map(s => s.pos).sort((x, y) => x - y);
    const alpha = d.subs.filter(s => s.g !== 'OH').sort((x, y) => GROUPS[x.g].name.localeCompare(GROUPS[y.g].name) || x.pos - y.pos).map(s => s.pos); return [...oh, 99, d.bpos || 0, 99, ...other, 99, ...alpha]; };
  const A = dir(false), B = dir(true), ka = key(A), kb = key(B); let use = A; for (let i = 0; i < Math.max(ka.length, kb.length); i++) { if ((ka[i] ?? 0) !== (kb[i] ?? 0)) { use = (kb[i] ?? 0) < (ka[i] ?? 0) ? B : A; break; } }
  const by = {}; use.subs.filter(s => s.g !== 'OH').forEach(s => (by[GROUPS[s.g].name] = by[GROUPS[s.g].name] || []).push(s.pos));
  const noLoc = n === 1 || (n === 2 && m.subs.length === 1); // chloromethane, bromoethane: only one place it can be
  const pre = Object.keys(by).sort().map(k => `${noLoc ? '' : by[k].sort((x, y) => x - y).join(',') + '-'}${MULT[by[k].length]}${k}`).join('-');
  const ohs = use.subs.filter(s => s.g === 'OH').map(s => s.pos).sort((x, y) => x - y), stem = STEMS[n];
  const short = n <= 2 || (n === 3 && b && !ohs.length && !pre); // ethene, propene, ethyne, propyne need no locant
  let parent;
  if (!ohs.length) parent = !b ? stem + 'ane' : short ? stem + (b.t === 2 ? 'ene' : 'yne') : `${stem}-${use.bpos}-${b.t === 2 ? 'ene' : 'yne'}`;
  else { const loc = ohs.join(','), suf = `${MULT[ohs.length]}ol`, e = ohs.length > 1 ? 'e' : '';
    if (!b) parent = n <= 2 && ohs.length === 1 ? stem + 'anol' : `${stem}an${e}-${loc}-${suf}`; else parent = `${stem}-${use.bpos}-${b.t === 2 ? 'en' : 'yn'}${e}-${loc}-${suf}`; }
  return pre ? pre + (/^[a-z]/.test(parent) ? '' : '-') + parent : parent;
}
// ---- balanced equations
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const termStr = (k, s) => (k === 1 ? '' : k + ' ') + s;
function combustion(f, complete) {
  const x = f.C, y = f.H, z = f.O, X = (f.F || 0) + (f.Cl || 0) + (f.Br || 0) + (f.I || 0), halo = ['F', 'Cl', 'Br', 'I'].find(k => f[k]);
  const water = (y - X) / 2, o2 = complete ? (2 * x + water - z) / 2 : (x + water - z) / 2;
  let k = 1; while (k < 8 && [o2 * k, water * k].some(v => Math.abs(v - Math.round(v)) > 1e-9)) k++;
  const parts = [k, o2 * k, x * k, water * k, X * k].map(Math.round); const g = parts.filter(Boolean).reduce(gcd); const [a, b, c, d, e] = parts.map(v => v / g);
  return { a, b, c, d, e, halo, x, y, z };
}
// products as molecules (or null)
const addAcross = (m, ga, gb) => { const p = clone(m); const i = m.bond.pos; p.bond = m.bond.t === 3 ? { t: 2, pos: i } : { t: 1, pos: 0 }; if (ga) p.subs.push({ pos: i, g: ga }); if (gb) p.subs.push({ pos: i + 1, g: gb }); return p; };
const markov = (m, g) => { const a = analyse(m), i = m.bond.pos, more = a.H[i] >= a.H[i + 1] ? i + 1 : i, p = clone(m); p.bond = { t: 1, pos: 0 }; p.subs.push({ pos: more, g }); return p; }; // X goes to the carbon with fewer H
function reactions(m, a) {
  const R = [], b = m.bond.t > 1 ? m.bond : null, nm = a.name, F = a.formula, onlyCH = !Object.keys(a.f).some(k => !['C', 'H'].includes(k) && a.f[k]);
  const product = p => { const q = analyse(p); return q.errs.length ? null : { m: p, name: q.name, formula: q.formula }; };
  const cc = combustion(a.f, true);
  R.push({ id: 'comb', title: 'Complete combustion', type: 'Oxidation (burning)', cond: 'Plenty of oxygen, a flame', see: 'A clean blue flame; heat is released (exothermic). Limewater turns milky with the CO₂.',
    names: `${nm} + oxygen → carbon dioxide + water${cc.e ? ` + hydrogen ${({ F: 'fluoride', Cl: 'chloride', Br: 'bromide', I: 'iodide' })[cc.halo]}` : ''}`,
    eq: `${termStr(cc.a, F)} + ${termStr(cc.b, 'O₂')} → ${termStr(cc.c, 'CO₂')} + ${termStr(cc.d, 'H₂O')}${cc.e ? ' + ' + termStr(cc.e, 'H' + cc.halo) : ''}` });
  if (onlyCH) { const ic = combustion(a.f, false); R.push({ id: 'incomb', title: 'Incomplete combustion', type: 'Oxidation (not enough oxygen)', cond: 'Limited oxygen', see: 'A smoky yellow flame and soot. Carbon monoxide is a poisonous gas you cannot see or smell.', names: `${nm} + oxygen → carbon monoxide + water`, eq: `${termStr(ic.a, F)} + ${termStr(ic.b, 'O₂')} → ${termStr(ic.c, 'CO')} + ${termStr(ic.d, 'H₂O')}` }); }
  if (b) {
    const h2 = b.t === 2 ? product(addAcross(m)) : product(addAcross(addAcross(m)));
    if (h2) R.push({ id: 'h2', title: 'Hydrogenation', type: 'Addition', cond: 'Nickel catalyst, about 150 °C', see: 'No colour change. Used to turn vegetable oils into margarine.', names: `${nm} + hydrogen → ${h2.name}`, eq: `${F} + ${b.t === 3 ? '2 ' : ''}H₂ → ${h2.formula}`, p: h2 });
    const br = b.t === 2 ? product(addAcross(m, 'Br', 'Br')) : product(addAcross(addAcross(m, 'Br', 'Br'), 'Br', 'Br'));
    if (br) R.push({ id: 'br2', title: 'Bromine water test', type: 'Addition', cond: 'Shake with bromine water at room temperature', see: 'Orange-brown bromine water turns colourless. This shows a C=C (or C≡C) bond.', names: `${nm} + bromine → ${br.name}`, eq: `${F} + ${b.t === 3 ? '2 ' : ''}Br₂ → ${br.formula}`, p: br, test: true });
    if (b.t === 2) {
      const hb = product(markov(m, 'Br')); if (hb) R.push({ id: 'hbr', title: 'Adding hydrogen bromide', type: 'Addition (Markovnikov’s rule)', cond: 'Room temperature', see: 'The H goes to the carbon that already has more H; the Br goes to the other one.', names: `${nm} + hydrogen bromide → ${hb.name}`, eq: `${F} + HBr → ${hb.formula}`, p: hb });
      const hy = product(markov(m, 'OH')); if (hy) R.push({ id: 'hydr', title: 'Hydration: making an alcohol', type: 'Addition', cond: 'Steam, phosphoric acid catalyst, 300 °C, 60 atm', see: 'Industrial way to make ethanol from ethene.', names: `${nm} + steam → ${hy.name}`, eq: `${F} + H₂O → ${hy.formula}`, p: hy });
      if (b.pos === 1 || (m.n === 2)) { const mono = nm.replace(/^(.*?)(ene)$/, '$1ene'); R.push({ id: 'poly', title: 'Addition polymerisation', type: 'Polymerisation', cond: 'High pressure and a catalyst', see: 'Thousands of small molecules join into one long chain: a plastic.', names: `n ${nm} → poly(${mono})${mono === 'chloroethene' ? ' (PVC)' : ''}`, eq: `n ${F} → (${F})ₙ` }); }
    }
  } else if (onlyCH) {
    const cl = product({ n: m.n, bond: { t: 1, pos: 0 }, subs: [...clone(m.subs), { pos: 1, g: 'Cl' }] });
    if (cl) R.push({ id: 'subst', title: 'Free-radical substitution', type: 'Substitution', cond: 'Chlorine and ultraviolet light (sunlight)', see: 'The green chlorine colour fades. A mixture forms; this shows one product.', names: `${nm} + chlorine → ${cl.name} + hydrogen chloride`, eq: `${F} + Cl₂ → ${cl.formula} + HCl`, p: cl });
    if (m.n >= 4 && !m.subs.length) { const alk = product({ n: m.n - 2, bond: { t: 1, pos: 0 }, subs: [] }); R.push({ id: 'crack', title: 'Cracking', type: 'Thermal decomposition', cond: 'Heat with a hot aluminium oxide or zeolite catalyst', see: 'Long, less useful molecules become petrol-size molecules and ethene (for plastics).', names: `${nm} → ${alk.name} + ethene`, eq: `${F} → ${alk.formula} + C₂H₄`, p: alk }); }
  }
  const ohs = m.subs.filter(s => s.g === 'OH');
  if (ohs.length === 1 && !b && m.subs.length === 1) {
    const i = ohs[0].pos, primary = i === 1 || i === m.n, stem = STEMS[m.n];
    if (primary) { R.push({ id: 'ox', title: 'Oxidation of a primary alcohol', type: 'Oxidation', cond: 'Warm with acidified potassium dichromate, distil off', see: 'Orange dichromate turns green.', names: `${nm} → ${stem}anal (aldehyde) → ${stem}anoic acid (carboxylic acid)`, eq: `${F} + [O] → ${stem === 'meth' ? 'HCHO' : `C${SUB(m.n)}H${SUB(2 * m.n)}O`} + H₂O` });
      R.push({ id: 'ester', title: 'Making an ester', type: 'Esterification (condensation)', cond: 'Warm with ethanoic acid and a few drops of concentrated sulfuric acid', see: 'A fruity smell: esters are used in perfumes and flavours.', names: `${nm} + ethanoic acid ⇌ ${stem}yl ethanoate + water`, eq: `${F} + CH₃COOH ⇌ CH₃COOC${SUB(m.n)}H${SUB(2 * m.n + 1)} + H₂O` }); }
    else R.push({ id: 'ox2', title: 'Oxidation of a secondary alcohol', type: 'Oxidation', cond: 'Warm with acidified potassium dichromate', see: 'Orange turns green; a ketone forms.', names: `${nm} → ${m.n === 3 ? 'propanone' : `${stem}an-${Math.min(i, m.n + 1 - i)}-one`} (ketone)`, eq: `${F} + [O] → C${SUB(m.n)}H${SUB(2 * m.n)}O + H₂O` });
    if (m.n >= 2) { const de = product({ n: m.n, bond: { t: 2, pos: i === m.n ? m.n - 1 : i === 1 ? 1 : i }, subs: [] }); if (de) R.push({ id: 'dehyd', title: 'Dehydration', type: 'Elimination', cond: 'Heat with concentrated sulfuric acid at 170 °C (or over hot aluminium oxide)', see: 'Water is removed and an alkene forms: it will decolourise bromine water.', names: `${nm} → ${de.name} + water`, eq: `${F} → ${de.formula} + H₂O`, p: de }); }
  }
  return R;
}
STEM.chem = { analyse, reactions };
SIMS.push({ id: 'molecule-studio', subject: 'chemistry', position: 10, title: 'Hydrocarbon and reaction builder', level: 'Grade 10–12',
  blurb: 'Build alkanes, alkenes and alkynes with branches and halogens. Get the name, formula and mass, then brainstorm reactions: combustion, addition and substitution, balanced for you.',
  mount(el) {
    el.innerHTML = `<div class="kproj"></div>` + kit.shell({ views: ['Structural formula', 'Ball and stick'], aria: 'Molecule drawing', panel: `
      <div class="molname"><small>IUPAC name</small><b class="o-name">–</b><span class="o-form"></span></div>
      <div class="grid2"><label><b>Carbons in the main chain</b><input type="number" class="cn" min="1" max="10" value="4"></label>
      <label><b>Bond</b><select class="bt"><option value="1">All single (alkane)</option><option value="2">One double C=C (alkene)</option><option value="3">One triple C≡C (alkyne)</option></select></label></div>
      <label class="bpw"><b>Position of the double/triple bond: after carbon</b><input type="number" class="bp" min="1" max="9" value="1"></label>
      <div><b class="flabel">Add a group</b><div class="grid2"><label>Group<select class="sg">${Object.entries(GROUPS).map(([k, g]) => `<option value="${k}">${g.label} (${g.name === 'hydroxy' ? 'alcohol OH' : g.name})</option>`).join('')}</select></label><label>On carbon<input type="number" class="sp" min="1" max="10" value="2"></label></div>
        <div class="row tight" style="margin-top:6px"><button type="button" class="btn ghost sm addg">Add group</button><button type="button" class="btn ghost sm clrg">Remove all groups</button></div><div class="chips subl"></div></div>
      <div class="row tight presets"><span class="note">Try:</span><button type="button" class="btn ghost sm" data-m="methane">Methane</button><button type="button" class="btn ghost sm" data-m="ethene">Ethene</button><button type="button" class="btn ghost sm" data-m="iso">2-methylpropane</button><button type="button" class="btn ghost sm" data-m="ethanol">Ethanol</button><button type="button" class="btn ghost sm" data-m="octane">Octane</button></div>
      <div class="stats"><div class="stat"><small>Formula</small><b class="o-f">–</b></div><div class="stat"><small>Molar mass</small><b class="o-m">–</b></div><div class="stat"><small>Family</small><b class="o-fam">–</b></div><div class="stat"><small>Condensed</small><b class="o-c" style="font-size:14px;white-space:normal">–</b></div></div>
      <div class="row"><button type="button" class="btn ghost rec">Record molecule</button></div>`, extra: `<div class="rboard"><div class="row between"><h4>Reaction board: what can this molecule do?</h4><span class="note">Pin ideas to your brainstorm board, then save it as a project.</span></div><div class="rcards"></div><div class="pinned"></div></div>` });
    let m = { n: 4, bond: { t: 1, pos: 1 }, subs: [] }, view = 0, pins = [], an = null;
    kit.views(el, ['Structural formula', 'Ball and stick'], v => view = v);
    const log = kit.logger(el, ['Name', 'Formula', 'Molar mass (g/mol)', 'Family'], { name: 'molecules' });
    $('.rec', el).onclick = () => { if (an.errs.length) { STEM.ui.toast('Fix the molecule first'); return; } log.add([an.name, an.formula, an.mass.toFixed(2), an.family]); };
    const seen = { comb5: false, br2: false };
    const mis = kit.missions(el, [
      { id: 'branch', title: 'Build and name a molecule with 2 or more branches or groups', hint: 'For example 2,3-dimethylbutane. Check: is the main chain really the longest?', check: () => !an.errs.length && m.subs.length >= 2 },
      { id: 'comb', title: 'Balance the combustion of an alkane with 5 or more carbons', hint: 'Build it, then open “Complete combustion” on the reaction board.', check: () => seen.comb5 },
      { id: 'br2', title: 'Do the bromine water test on an alkene', hint: 'Build an alkene, then use the bromine water reaction.', check: () => seen.br2 }
    ], 'molecule-studio');
    kit.projects(el, { kind: 'molecule', defaultTitle: 'My reaction brainstorm', getData: () => ({ m, pins }), setData: d => { if (d && d.m) m = d.m; else m = { n: 4, bond: { t: 1, pos: 1 }, subs: [] }; pins = (d && d.pins) || []; sync(); }, describe: () => `${an.name}: ${pins.length} reactions pinned.` });
    const PRE = { methane: { n: 1, bond: { t: 1, pos: 1 }, subs: [] }, ethene: { n: 2, bond: { t: 2, pos: 1 }, subs: [] }, iso: { n: 3, bond: { t: 1, pos: 1 }, subs: [{ pos: 2, g: 'methyl' }] }, ethanol: { n: 2, bond: { t: 1, pos: 1 }, subs: [{ pos: 1, g: 'OH' }] }, octane: { n: 8, bond: { t: 1, pos: 1 }, subs: [] } };
    el.querySelectorAll('.presets button').forEach(b => b.onclick = () => { m = clone(PRE[b.dataset.m]); sync(); });
    const read = () => { m.n = clamp(Math.round(+$('.cn', el).value || 1), 1, 10); m.bond = { t: +$('.bt', el).value, pos: clamp(Math.round(+$('.bp', el).value || 1), 1, Math.max(1, m.n - 1)) }; m.subs = m.subs.filter(s => s.pos <= m.n); sync(); };
    ['cn', 'bt', 'bp'].forEach(k => $('.' + k, el).addEventListener('change', read));
    $('.addg', el).onclick = () => { const pos = clamp(Math.round(+$('.sp', el).value || 1), 1, m.n); m.subs.push({ pos, g: $('.sg', el).value }); sync(); STEM.markTried('molecule-studio'); };
    $('.clrg', el).onclick = () => { m.subs = []; sync(); };
    function sync() {
      $('.cn', el).value = m.n; $('.bt', el).value = m.bond.t; $('.bp', el).value = m.bond.pos; $('.bp', el).max = Math.max(1, m.n - 1); $('.sp', el).max = m.n; $('.bpw', el).hidden = m.bond.t === 1;
      an = analyse(m);
      $('.subl', el).innerHTML = m.subs.map((s, i) => `<button type="button" data-i="${i}" title="Remove">${GROUPS[s.g].label} on C${s.pos} ✕</button>`).join('');
      el.querySelectorAll('.subl button').forEach(b => b.onclick = () => { m.subs.splice(+b.dataset.i, 1); sync(); });
      $('.o-name', el).textContent = an.name; $('.o-form', el).textContent = an.errs.length ? '' : `${an.formula} · ${an.mass.toFixed(2)} g/mol`;
      $('.o-f', el).textContent = an.formula; $('.o-m', el).textContent = an.mass.toFixed(2) + ' g/mol'; $('.o-fam', el).textContent = an.family; $('.o-c', el).textContent = an.condensed;
      kit.warn(el, an.errs.length ? '<b>Not a real molecule yet:</b> ' + E(an.errs[0]) : null);
      // reaction cards
      const R = an.errs.length ? [] : reactions(m, an);
      $('.rcards', el).innerHTML = R.map((r, i) => `<details class="rcard" data-i="${i}"><summary><b>${E(r.title)}</b><span class="badge soft">${E(r.type)}</span></summary>
        <p class="mathbox">${E(r.eq)}</p><p><b>In words:</b> ${E(r.names)}</p><p><b>Conditions:</b> ${E(r.cond)}</p><p><b>You would see:</b> ${E(r.see)}</p>
        <div class="row tight">${r.p ? `<button type="button" class="btn ghost sm use" data-i="${i}">Build the product</button>` : ''}<button type="button" class="btn ghost sm pin" data-i="${i}">📌 Pin to my board</button></div></details>`).join('') || '<p class="empty">Fix the molecule to see its reactions.</p>';
      el.querySelectorAll('.rcard').forEach(d => d.addEventListener('toggle', () => { if (!d.open) return; const r = R[+d.dataset.i]; if (r.id === 'comb' && an.family === 'alkane' && m.n >= 5) seen.comb5 = true; if (r.id === 'br2' && m.bond.t === 2) seen.br2 = true; }));
      el.querySelectorAll('.use').forEach(b => b.onclick = () => { const r = R[+b.dataset.i]; if (r.id === 'br2' && m.bond.t === 2) seen.br2 = true; m = clone(r.p.m); sync(); STEM.ui.toast('Now showing: ' + r.p.name); });
      el.querySelectorAll('.pin').forEach(b => b.onclick = () => { const r = R[+b.dataset.i]; pins.push({ title: `${an.name}: ${r.title}`, eq: r.eq, note: '' }); drawPins(); STEM.ui.toast('Pinned'); });
      drawPins();
    }
    const drawPins = () => { const box = $('.pinned', el); box.innerHTML = pins.length ? `<h4>My brainstorm board (${pins.length})</h4><ol class="pinlist">${pins.map((p, i) => `<li><div><b>${E(p.title)}</b><div class="mathbox">${E(p.eq)}</div><input class="pnote" data-i="${i}" maxlength="200" placeholder="My note: why is this useful?" value="${E(p.note)}"></div><button type="button" class="btn ghost sm unpin" data-i="${i}" aria-label="Remove">✕</button></li>`).join('')}</ol>` : '';
      box.querySelectorAll('.pnote').forEach(i => i.oninput = () => { pins[+i.dataset.i].note = i.value; });
      box.querySelectorAll('.unpin').forEach(b => b.onclick = () => { pins.splice(+b.dataset.i, 1); drawPins(); }); };
    sync();
    const COL = { C: '#2b2b2b', H: '#f4f4f4', O: '#e5483a', F: '#9acd32', Cl: '#2c9a59', Br: '#8b2e16', I: '#7a4fd6' };
    let t = 0;
    return { frame(dt) {
      mis.check({}); t += dt;
      const cv = $('.fig canvas', el), { c, w, h } = fit(cv); c.fillStyle = T.card; c.fillRect(0, 0, w, h);
      if (an.errs.length) { c.fillStyle = T.mut; c.font = '15px system-ui'; c.textAlign = 'center'; c.fillText('Change the molecule: one carbon has too many bonds.', w / 2, h / 2); }
      const n = m.n, ball = view === 1, gap = clamp((w - 160) / Math.max(1, n - 1), 56, ball ? 120 : 100), x0 = w / 2 - gap * (n - 1) / 2, y0 = h / 2;
      const atoms = [], bonds = [];
      for (let i = 1; i <= n; i++) atoms.push({ el: 'C', x: x0 + (i - 1) * gap, y: y0 + (ball ? (i % 2 ? -14 : 14) : 0), i });
      const C = i => atoms[i - 1];
      for (let i = 1; i < n; i++) bonds.push([C(i), C(i + 1), m.bond.t > 1 && m.bond.pos === i ? m.bond.t : 1]);
      if (!an.errs.length) for (let i = 1; i <= n; i++) {
        const dirs = [[0, -1], [0, 1], ...(i === 1 ? [[-1, 0]] : []), ...(i === n ? [[1, 0]] : [])], used = [];
        m.subs.filter(s => s.pos === i).forEach(s => { const d = dirs.find(dd => !used.includes(dd)); if (!d) return; used.push(d); const g = GROUPS[s.g], L = 62;
          if (s.g === 'methyl' || s.g === 'ethyl') { const a = { el: 'C', x: C(i).x + d[0] * L, y: C(i).y + d[1] * L, sub: true }; atoms.push(a); bonds.push([C(i), a, 1]);
            if (s.g === 'ethyl') { const a2 = { el: 'C', x: a.x + d[0] * L, y: a.y + d[1] * L, sub: true }; atoms.push(a2); bonds.push([a, a2, 1]); a2.h = 3; a.h = 2; } else a.h = 3; }
          else if (s.g === 'OH') { const o = { el: 'O', x: C(i).x + d[0] * L, y: C(i).y + d[1] * L }; atoms.push(o); bonds.push([C(i), o, 1]); const hh = { el: 'H', x: o.x + (d[0] || 1) * 34, y: o.y + d[1] * 18 }; atoms.push(hh); bonds.push([o, hh, 1]); }
          else { const x = { el: g.X, x: C(i).x + d[0] * L, y: C(i).y + d[1] * L }; atoms.push(x); bonds.push([C(i), x, 1]); } });
        // hydrogens on the chain carbon
        let need = an.H[i]; for (const d of dirs) { if (!need) break; if (used.includes(d)) continue; used.push(d); const hh = { el: 'H', x: C(i).x + d[0] * 44, y: C(i).y + d[1] * 44 }; atoms.push(hh); bonds.push([C(i), hh, 1]); need--; }
        if (need > 0) { [[-.7, -.7], [.7, .7]].forEach(d => { if (need-- > 0) { const hh = { el: 'H', x: C(i).x + d[0] * 44, y: C(i).y + d[1] * 44 }; atoms.push(hh); bonds.push([C(i), hh, 1]); } }); }
      }
      // hydrogens on branch carbons
      atoms.filter(a => a.sub && a.h).forEach(a => { const ang = [-2.4, -0.7, 0.9, 2.5]; for (let k = 0; k < a.h; k++) { const hh = { el: 'H', x: a.x + Math.cos(ang[k]) * 34, y: a.y + Math.sin(ang[k]) * 34 }; atoms.push(hh); bonds.push([a, hh, 1]); } });
      // draw bonds
      bonds.forEach(([a, b, k]) => { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * 4, ny = dx / L * 4; c.strokeStyle = ball ? '#8a8f99' : T.ink; c.lineWidth = ball ? 5 : 2;
        const offs = k === 1 ? [0] : k === 2 ? [-1, 1] : [-1.6, 0, 1.6]; offs.forEach(o => { c.beginPath(); c.moveTo(a.x + nx * o, a.y + ny * o); c.lineTo(b.x + nx * o, b.y + ny * o); c.stroke(); }); });
      // atoms
      atoms.forEach(a => { if (ball) { const r = a.el === 'H' ? 9 : a.el === 'C' ? 15 : 17; const gr = c.createRadialGradient(a.x - r / 3, a.y - r / 3, 2, a.x, a.y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(1, COL[a.el]); c.fillStyle = gr; c.beginPath(); c.arc(a.x, a.y, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.stroke(); }
        else { c.fillStyle = T.card; c.beginPath(); c.arc(a.x, a.y, 11, 0, 7); c.fill(); c.fillStyle = a.el === 'C' ? T.ink : a.el === 'H' ? T.mut : COL[a.el]; c.font = `${a.el === 'C' ? 'bold ' : ''}17px system-ui`; c.textAlign = 'center'; c.fillText(a.el, a.x, a.y + 6); } });
      if (!ball) { c.fillStyle = T.mut; c.font = '11px system-ui'; c.textAlign = 'center'; atoms.filter(a => a.i).forEach(a => c.fillText(a.i, a.x + 12, a.y - 12)); }
      c.fillStyle = T.ink; c.font = 'bold 16px system-ui'; c.textAlign = 'left'; c.fillText(an.name, 14, 26); c.font = '13px system-ui'; c.fillStyle = T.mut; c.fillText(an.errs.length ? '' : `${an.formula} · ${an.mass.toFixed(2)} g/mol · ${an.family}`, 14, 46);
    } };
  } });
})();
