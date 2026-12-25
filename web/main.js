import * as T from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import D from './data.json'
import { FLAVOURS } from './cakes.js'
import { makeCity } from './city.js'
import { makeKitchen } from './kitchen.js'
import { points, report, signs, year } from './model.js'

const $ = i => document.getElementById(i), C0 = D.config, N = C0.kitchens, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), mix = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1])
const PLANS = { turn: 'Take turns', cancel: 'Go where most orders are cancelled', score: 'Use the score' }, KIND = { stock: 'Stock in the system is wrong', waste: 'Waste is not written down', guess: 'Counts are guessed', none: 'Everything is true' }
let stage = 'intro', night = null, visit = 0, cur = null, plan = 'score', visits = 2, day = 40, days = null, focus = null
const memo = {}, play = () => days = memo[[plan, visits]] ??= year({ ...C0, visits }, 3, plan, D.weights)

// ---------- drawing ----------
let gl = null; try { gl = new T.WebGLRenderer({ canvas: $('gl'), powerPreference: 'high-performance' }) } catch { $('gl').hidden = true; $('flat').hidden = false; $('flat').src = 'kitchen.jpg' }
const cam = new T.PerspectiveCamera(42, 1, .05, 900); let city, room, comp, pass, bloom, ratio = Math.min(devicePixelRatio, 1.75)
const LAST = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, v: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D tDiffuse;uniform float t,v;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec4 c=texture2D(tDiffuse,u);vec2 d=u-.5;c.rgb*=1.-v*smoothstep(.25,.95,length(d)*1.25)*.62;c.rgb+=(h(u+t)-.5)*.028;gl_FragColor=c;}' }
let last = null
if (gl) {
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; gl.toneMapping = T.ACESFilmicToneMapping
  city = makeCity(N); city.tick(0); pass = new RenderPass(city.scene, cam); comp = new EffectComposer(gl, new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: 2 })); bloom = new UnrealBloomPass(new T.Vector2(8, 8), .55, .7, .72); last = new ShaderPass(LAST); comp.addPass(pass); comp.addPass(bloom); comp.addPass(new OutputPass()); comp.addPass(last)
}
const wake = () => { if (gl && !room) { room = makeKitchen(gl) } }
function size() { const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.updateProjectionMatrix(); if (gl) { gl.setPixelRatio(ratio); gl.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); bloom.setSize(w * ratio / 2, h * ratio / 2) } } addEventListener('resize', size)

// ---------- camera ----------
const pose = { p: new T.Vector3(), yaw: 0, pitch: 0, fov: 42 }, from = { p: new T.Vector3(), yaw: 0, pitch: 0, fov: 42 }, to = { p: new T.Vector3(), yaw: 0, pitch: 0, fov: 42 }; let go = 1, goT = 1
const aim = (p, t) => { const d = new T.Vector3(...t).sub(new T.Vector3(...p)); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) } }
function fly(p, t, fov, sec = 1.3) { const a = aim(p, t); from.p.copy(pose.p); Object.assign(from, { yaw: pose.yaw, pitch: pose.pitch, fov: pose.fov }); to.p.set(...p); to.yaw = a.yaw; to.pitch = a.pitch; to.fov = fov; while (to.yaw - from.yaw > Math.PI) to.yaw -= 2 * Math.PI; while (to.yaw - from.yaw < -Math.PI) to.yaw += 2 * Math.PI; go = sec && !calm ? 0 : 1; goT = sec; if (go === 1) { pose.p.copy(to.p); Object.assign(pose, { yaw: to.yaw, pitch: to.pitch, fov: to.fov }) } }
const wide = () => Math.max(1, Math.min(1.9, 1.35 / cam.aspect))
const CITY = { intro: () => [[-34, 25, 74], [6, 5, 2]], pick: () => [[0, 70 * wide() ** .8, 82 * wide() ** .8], [0, 0, 11]], end: () => [[-6, 62 * wide() ** .8, 86 * wide() ** .8], [0, 0, 12]] }
const cityView = (k, sec) => { const [p, t] = CITY[k](); fly(p, t, 42, sec) }
function stand(name, sec = 1.2) { const s = room.STOPS[name], k = name === 'door' ? 1 : Math.max(1, Math.min(name === 'fridge' ? 1.35 : 1.12, 1.45 / cam.aspect)), p = s.p.map((v, i) => s.t[i] + (v - s.t[i]) * k); p[0] = Math.max(-3, Math.min(3, p[0])); p[2] = Math.max(-3, Math.min(3, p[2])); fly(p, s.t, name === 'door' ? (cam.aspect < 1 ? 74 : 58) : cam.aspect < 1 ? (name === 'fridge' ? 80 : 64) : 54, sec) }

// ---------- sound, made in code and off at the start ----------
let audio = null, sound = false; function hum() { if (!sound) { audio?.g.gain.linearRampToValueAtTime(0, audio.c.currentTime + .4); return } if (!audio) { const c = new AudioContext(), g = c.createGain(), b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { v = .985 * v + .015 * (Math.random() * 2 - 1); d[i] = v * 6 } const n = c.createBufferSource(); n.buffer = b; n.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const o = c.createOscillator(), og = c.createGain(); o.frequency.value = 100; og.gain.value = 0; n.connect(f).connect(g); o.connect(og).connect(g); g.gain.value = 0; g.connect(c.destination); n.start(); o.start(); audio = { c, g, f, og } } audio.c.resume(); const t = audio.c.currentTime; audio.g.gain.linearRampToValueAtTime(.09, t + .6); audio.og.gain.linearRampToValueAtTime(stage === 'inside' ? .16 : 0, t + .6); audio.f.frequency.linearRampToValueAtTime(stage === 'inside' ? 260 : 620, t + .6) }
const ding = ok => { if (!sound || !audio) return; const c = audio.c; (ok ? [660, 880, 1320] : [330, 262]).forEach((q, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .11; o.type = 'triangle'; o.frequency.value = q; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .55) }) }

// ---------- the night ----------
const HOMES = [10, 13, 16, 19, 22, 25, 28, 31, 34]
function newNight() {
  const side = s => 1 + s * (2 * Math.random() - 1), kinds = mix(['stock', 'waste', 'guess', null, null, null, null, null, null])
  night = { k: kinds.map((kind, j) => {
    const q = { sold: C0.sold * side(C0.size_spread), cancel: C0.cancel * side(C0.cancel_spread), waste: C0.waste * side(C0.waste_spread) }, past = Array.from({ length: 7 }, () => report(C0, q, kind, [0, 0, 0, 0].map(Math.random))), since = ri(8, 29), s = c => past.reduce((a, x) => a + x[c], 0)
    const shelf = FLAVOURS.map(() => ri(3, 6)), system = shelf.slice(); if (kind === 'stock') mix([0, 1, 2, 3]).slice(0, 2).forEach((f, i) => { shelf[f] -= i ? 1 : 2 })
    const tray = kind === 'waste' ? ri(8, 11) : ri(4, 8), sheet = kind === 'waste' ? tray - ri(4, 6) : tray, base = [24, 19, 28, 14]
    const counts = Array.from({ length: 5 }, () => base.map(b => { let v = b + ri(-6, 6); const round = Math.random() < (kind === 'guess' ? .86 : .1); if (round) return Math.round(v / 5) * 5; return v % 5 === 0 ? v + 1 : v }))
    return { home: HOMES[j], name: `Kitchen ${HOMES[j] + 1}`, kind, shelf, system, tray, sheet, counts, cancel: s(1), waste: 100 * s(2) / s(0), round: 100 * s(3) / (7 * C0.items), since, p: points(D.weights, signs(C0, past), since), said: null }
  }) }; visit = 0
}
const veil = f => { if (calm) { f(); return } $('veil').classList.add('on'); setTimeout(() => { f(); setTimeout(() => $('veil').classList.remove('on'), 80) }, 520) }
const title = (a, b) => { $('where').hidden = !a; $('wt').textContent = a ?? ''; $('ws').textContent = b ?? '' }
function show(s) { stage = s; for (const i of ['intro', 'pick', 'inside', 'end']) $(i).hidden = i !== s; $('hots').hidden = s !== 'inside'; $('shade').classList.toggle('low', s === 'inside'); hum() }
function intro() { show('intro'); title(); cityView('intro', 0) }
function pick(sec = 2.6) {
  if (visit === 3) return results(true); show('pick'); title(`Visit ${visit + 1} of 3`, 'Which kitchen do you want to check?'); focus = null; if (gl) { swap(city.scene); cityView('pick', sec) }
  $('cards').innerHTML = night.k.map((k, i) => `<button data-i="${i}" ${k.said ? 'disabled' : ''}><b>${k.name}</b><span>${k.cancel} cancelled</span><span>${k.waste.toFixed(1)}% waste</span><span>${Math.round(k.round)}% round counts</span><span>visited ${k.since} days ago</span></button>`).join('')
  $('cards').querySelectorAll('button').forEach((b, i) => { b.onmouseenter = b.onfocus = () => focus = night.k[i].home; b.onmouseleave = b.onblur = () => focus = null; b.onclick = () => enter(i) })
}
function enter(i) {
  cur = night.k[i]; focus = cur.home; const h = city?.shops[cur.home]; if (h) fly([h.x, 3.2, h.z + 11], [h.x, 1.7, h.z], 40, 1.5)
  setTimeout(() => veil(() => { wake(); show('inside'); title(cur.name, `Visit ${visit + 1} of 3. Do its numbers match what is really here?`); if (room) { room.setVisit(cur); swap(room.scene); gl.shadowMap.needsUpdate = true; if (!room.baked) { room.bake(); room.baked = true } here = 'door'; room.mixer.visible = true; stand('door', 0) } seen.clear(); stops(); ask(false) }), calm || !gl ? 0 : 1150)
}
const seen = new Set(), SAY = { fridge: () => 'In the fridge: ' + FLAVOURS.map((f, i) => `${f} ${cur.shelf[i]}`).join(', '), tablet: () => 'The system says: ' + FLAVOURS.map((f, i) => `${f} ${cur.system[i]}`).join(', '), waste: () => `The tray holds ${cur.tray} slices. The sheet says ${cur.sheet}.`, counts: () => 'Evening counts: ' + cur.counts.map(r => r.join(', ')).join('; ') }, LABEL = { fridge: 'Cake fridge', tablet: 'Tablet', waste: 'Waste tray', counts: 'Evening counts' }, TIP = { fridge: 'Count the cakes on each shelf, then compare with the tablet.', tablet: 'This is what the system believes is in the fridge.', waste: 'Count the slices in the tray. Is that what the sheet says?', counts: 'Real counts end in every digit. Guessed ones often end in 0 or 5.' }
let here = 'door'; function look(s) { here = s; if (room) { stand(s); room.mixer.visible = !(s === 'fridge' && cam.aspect < 1) } seen.add(s); $('hint').textContent = TIP[s]; $('live').textContent = SAY[s](); if (!gl) $('hint').textContent = SAY[s](); stops() }
let hot = []; function stops() {
  $('stops').innerHTML = Object.keys(LABEL).map(s => `<button data-s="${s}">${LABEL[s]}</button>`).join('') + '<button class="go" id="decide">Decide</button>'; $('stops').querySelectorAll('[data-s]').forEach(b => b.onclick = () => look(b.dataset.s)); $('decide').onclick = () => ask(true)
  if (!gl) return; $('hots').innerHTML = Object.keys(LABEL).map(s => `<button class="hot ${seen.has(s) ? 'seen' : ''}" data-s="${s}" tabindex="-1" aria-hidden="true">${LABEL[s]}</button>`).join(''); hot = [...$('hots').children].map(b => { b.onclick = () => look(b.dataset.s); return [b, new T.Vector3(...room.STOPS[b.dataset.s].hot)] })
}
function ask(on) {
  $('ask').hidden = !on; $('stops').hidden = $('hint').hidden = on; if (!on) { $('hint').textContent = matchMedia('(pointer:coarse)').matches ? 'Drag to look around. Tap a label to go there.' : 'Drag to look around. Walk with the arrow keys.'; return }
  $('ask').innerHTML = `<h2>What did you find in ${cur.name}?</h2><div class="row">${Object.entries(KIND).map(([k, v]) => `<button data-k="${k}">${v}</button>`).join('')}<button id="back">Look again</button></div>`; $('back').onclick = () => ask(false)
  $('ask').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const true_ = cur.kind ?? 'none', ok = b.dataset.k === true_; cur.said = b.dataset.k; visit++; ding(ok); const f = FLAVOURS.filter((_, i) => cur.shelf[i] !== cur.system[i]), why = { stock: `The system has more ${f.map(v => v.toLowerCase()).join(' and ')} cakes than the fridge.`, waste: `${cur.tray} slices are in the tray, but the sheet says ${cur.sheet}.`, guess: 'Almost every evening count ends in 0 or 5.', none: 'The fridge, the tray and the counts all agree.' }[true_]; $('ask').innerHTML = `<h2>${ok ? 'Yes, you are right' : `Not quite. ${KIND[true_]}`}</h2><p>${why}${true_ === 'none' && visit < 3 ? ' This visit found nothing, and you have fewer left.' : ''}</p><div class="row"><button class="go" id="on">${visit === 3 ? 'End the night' : 'Back to the city'}</button></div>`; if (room) stand({ stock: 'fridge', waste: 'waste', guess: 'counts', none: 'door' }[true_]); $('on').onclick = () => veil(() => pick(calm ? 0 : 2)); $('on').focus() }); $('ask').querySelector('button').focus()
}
function results(played) {
  show('end'); title(); if (gl) { swap(city.scene); cityView('end', played ? 2.4 : 2.2) } day = 40; focus = null
  if (played) { const been = night.k.filter(k => k.said), best = [...night.k].sort((a, b) => b.p - a.p).slice(0, 3), n = been.filter(k => k.kind).length; $('et').textContent = `Your three visits met ${n} of 3 problems`; $('es').textContent = `The score would have sent you to ${best.map(k => k.name.slice(8)).join(', ').replace(/, (\d+)$/, ' and $1')}, and met ${best.filter(k => k.kind).length}. Now see the same choice every day for a year.` } else { $('et').textContent = 'Two visits a day, 45 kitchens'; $('es').textContent = 'Red cakes are kitchens with wrong numbers. Choose a plan and watch a year go by.' }
  table()
}
function table() {
  play(); const r = D.table[visits], m = [1, 2, 3, 4, 5].find(v => D.table[v].turn.wrong <= r.score.wrong); $('plans').innerHTML = Object.entries(PLANS).map(([p, n]) => `<button data-p="${p}" aria-pressed="${p === plan}"><b>${r[p].wrong.toFixed(1)}</b><span>${n}</span></button>`).join(''); $('plans').querySelectorAll('button').forEach(b => b.onclick = () => { plan = b.dataset.p; day = 40; table(); $('plans').querySelector(`[data-p=${plan}]`).focus() })
  $('say').textContent = `The number is how many of the 45 kitchens have wrong numbers on an average day. ` + { score: `The score leaves ${Math.round(100 * (1 - r.score.wrong / r.turn.wrong))}% fewer than taking turns.${m > visits ? ` Taking turns would need ${m} visits a day to match it.` : ''}`, turn: `Taking turns is fair, but a new problem waits ${Math.round(r.turn.days)} days for its turn.`, cancel: 'This is worse than taking turns. It hardly ever sees hidden waste or guessed counts.' }[plan]; $('vv').textContent = visits; $('less').disabled = visits === 1; $('more').disabled = visits === 5
}
const swap = s => { if (pass) pass.scene = s }

// ---------- controls ----------
$('start').onclick = () => { newNight(); pick() }; $('skip').onclick = () => results(false); $('redo').onclick = () => { newNight(); pick() }; $('less').onclick = () => { visits--; day = 40; table() }; $('more').onclick = () => { visits++; day = 40; table() }; $('about').onclick = () => $('info').showModal(); $('shut').onclick = () => $('info').close(); $('sound').onclick = () => { sound = !sound; $('sound').setAttribute('aria-pressed', sound); hum() }
let drag = null; const key = {}; $('gl').onpointerdown = e => { drag = [e.clientX, e.clientY]; $('gl').setPointerCapture(e.pointerId) }; $('gl').onpointerup = $('gl').onpointercancel = () => drag = null
$('gl').onpointermove = e => { if (!drag) return; const k = stage === 'inside' ? .0034 : .0012; go = 1; pose.yaw += (e.clientX - drag[0]) * k; pose.pitch = Math.max(-1.2, Math.min(stage === 'inside' ? 1.1 : .2, pose.pitch + (e.clientY - drag[1]) * k)); drag = [e.clientX, e.clientY] }
addEventListener('keydown', e => { if ($('info').open) return; key[e.key.toLowerCase()] = true; if (stage === 'inside' && e.key.startsWith('Arrow')) e.preventDefault() }); addEventListener('keyup', e => key[e.key.toLowerCase()] = false); addEventListener('blur', () => { for (const k in key) key[k] = false })
function walk(dt) { const f = (key.arrowup || key.w ? 1 : 0) - (key.arrowdown || key.s ? 1 : 0), s = (key.d ? 1 : 0) - (key.a ? 1 : 0), r = (key.arrowleft ? 1 : 0) - (key.arrowright ? 1 : 0); if (!f && !s && !r) return; go = 1; pose.yaw += r * 1.7 * dt; const v = 1.7 * dt, x = pose.p.x + (-Math.sin(pose.yaw) * f + Math.cos(pose.yaw) * s) * v, z = pose.p.z + (-Math.cos(pose.yaw) * f - Math.sin(pose.yaw) * s) * v, free = (a, b) => Math.abs(a) < room.X - .35 && Math.abs(b) < room.Z - .35 && !room.blocks.some(q => a > q[0] - .25 && a < q[1] + .25 && b > q[2] - .25 && b < q[3] + .25); if (free(x, z) || !free(pose.p.x, pose.p.z)) { pose.p.x = Math.max(-3.2, Math.min(3.2, x)); pose.p.z = Math.max(-3, Math.min(3, z)) } else if (free(x, pose.p.z)) pose.p.x = x; else if (free(pose.p.x, z)) pose.p.z = z; pose.p.y += (1.6 - pose.p.y) * Math.min(1, dt * 4) }

// ---------- every frame ----------
const v3 = new T.Vector3(), ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
function draw(now, dt) {
  if (go < 1) { go = Math.min(1, go + dt / goT); const k = ease(go); pose.p.lerpVectors(from.p, to.p, k); for (const a of ['yaw', 'pitch', 'fov']) pose[a] = from[a] + (to[a] - from[a]) * k } else if (stage === 'inside') walk(dt)
  const sway = calm || stage === 'inside' ? 0 : 1; cam.position.copy(pose.p); if (stage === 'intro' && sway) cam.position.x += 9 * Math.sin(now / 16000); cam.rotation.set(pose.pitch + sway * .006 * Math.sin(now / 5200), pose.yaw + sway * .03 * Math.sin(now / 9000), 0, 'YXZ'); if (Math.abs(cam.fov - pose.fov) > .01) { cam.fov = pose.fov; cam.updateProjectionMatrix() }
  cam.updateMatrixWorld()
  if (pass.scene === city.scene) {
    gl.toneMappingExposure = 1.15; bloom.strength = .5; bloom.threshold = .8; LAST.uniforms.v.value = 1; if (!calm) city.tick(now / 1000); let state = () => 'ok'
    if (stage === 'pick' || (stage === 'inside')) { const nine = new Set(night.k.map(k => k.home)); state = i => focus === i ? 'now' : nine.has(i) ? (night.k.find(k => k.home === i).said ? 'off' : 'ok') : 'off' }
    if (stage === 'end') { day = (day + dt * (calm ? 0 : 5)) % C0.days; const d = days[Math.floor(day)]; state = i => d.kind[i] ? 'bad' : d.go.includes(i) ? 'now' : 'ok' } city.paint(state)
  } else {
    gl.toneMappingExposure = 1.02; bloom.strength = .2; bloom.threshold = 1.25; room.tick(now); const w = innerWidth, h = innerHeight; for (const [b, p] of hot) { v3.copy(p).project(cam); const near = b.dataset.s === here && go >= 1 && cam.position.distanceTo(p) < 3.4, off = v3.z > 1 || Math.abs(v3.x) > .96 || Math.abs(v3.y) > .9 || near || !$('ask').hidden; b.style.visibility = off ? 'hidden' : ''; if (!off) b.style.transform = `translate(${(v3.x + 1) * w / 2}px,${(1 - v3.y) * h / 2}px) translate(-50%,-50%)` }
  }
  last.uniforms.t.value = now / 1000 % 10; comp.render()
}
let old = performance.now(), slow = 0, count = 0
function loop(now) { const dt = Math.min(.05, (now - old) / 1000), raw = now - old; old = now; draw(now, dt); if (raw < 400 && ++count > 30) { slow += ((raw > 42) - slow) * .03; if (slow > .75) { slow = 0; count = 0; if (ratio > 1.2) ratio = 1.2; else if (ratio > 1) ratio = 1; else if (bloom.enabled) bloom.enabled = false; else if (ratio > .8) ratio = .8; else return; size() } } }
size(); intro(); if (gl) gl.setAnimationLoop(loop)
window.__still = (t = 1e4) => { gl.setAnimationLoop(null); go = 1; pose.p.copy(to.p); Object.assign(pose, { yaw: to.yaw, pitch: to.pitch, fov: to.fov }); for (let i = 0; i < 30 && pass.scene === city.scene && i < 30; i++) { const s = comp.render; comp.render = () => { }; draw(t, 0); comp.render = s } draw(t, 0) }
window.__night = () => night; window.__info = () => [ratio, bloom.enabled]
