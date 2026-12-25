// The same model as src/count/model.py. tests/test_count.py checks that both agree.
const { exp, log, min, trunc } = Math, KINDS = ['stock', 'waste', 'guess']
export const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const poisson = (m, u) => { let p = exp(-m), s = p, k = 0; while (u > s && k < 200) { k++; p *= m / k; s += p } return k }
const binomial = (n, q, u) => { let p = (1 - q) ** n, s = p, k = 0; while (u > s && k < n) { k++; p *= (n - k + 1) / k * q / (1 - q); s += p } return k }
export const kitchens = (c, seed) => { const r = rng(seed * 7919 + 5 | 0), side = s => 1 + s * (2 * r() - 1); return Array.from({ length: c.kitchens }, () => ({ sold: c.sold * side(c.size_spread), cancel: c.cancel * side(c.cancel_spread), waste: c.waste * side(c.waste_spread) })) }
export const report = (c, k, kind, u) => { const sold = poisson(k.sold, u[0]); return [sold, poisson(k.cancel * (kind === 'stock' ? c.cancel_wrong : 1), u[1]), poisson(k.waste * sold * (kind === 'waste' ? c.waste_wrong : 1), u[2]), binomial(c.items, kind === 'guess' ? c.round_wrong : c.round, u[3])] }
export const signs = (c, past) => { const d = past.slice(-c.look), n = d.length, s = [0, 1, 2, 3].map(j => d.reduce((a, x) => a + x[j], 0)), b = 2; return [(s[1] + b * c.cancel) / (n + b), 100 * (s[2] + b * c.waste * c.sold) / (s[0] + b * c.sold), 100 * (s[3] + b * c.round * c.items) / (c.items * (n + b))] }
export const points = (w, x, since) => { const q = exp(-w.rate * since); return w.base + (w.signs[0] * x[0] + w.signs[1] * x[1] + w.signs[2] * x[2]) + log((1 - q) / q) }
export function year(c, seed, plan, w) {
  const n = c.kitchens, K = kitchens(c, seed), r = rng(Number(BigInt.asIntN(32, BigInt(seed) * 1000003n + 77n))), kind = Array(n).fill(null), began = Array(n).fill(0), past = Array.from({ length: n }, () => []), last = Array.from({ length: n }, (_, i) => -(i % 23) - 1), days = []
  for (let day = 0; day < c.days; day++) {
    const u = Array.from({ length: n }, () => Array.from({ length: 7 }, r)), x = past.map(p => signs(c, p)), key = x.map((s, i) => plan === 'turn' ? day - last[i] : plan === 'cancel' ? s[0] : points(w, s, day - last[i])), before = kind.slice()
    const go = key.map((_, i) => i).sort((a, b) => key[b] - key[a] || a - b).slice(0, c.visits), found = go.map(i => { const f = kind[i] !== null && u[i][6] < c.find; if (f) kind[i] = null; past[i] = []; last[i] = day; return f })
    for (let i = 0; i < n; i++) { if (kind[i] === null && u[i][4] < c.start) { kind[i] = KINDS[min(2, trunc(u[i][5] * 3))]; began[i] = day } past[i].push(report(c, K[i], kind[i], u[i])) }
    days.push({ go, found, before, kind: kind.slice(), key })
  }
  return days
}
