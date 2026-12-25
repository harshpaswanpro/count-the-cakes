import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'fs'
const r = await build({ entryPoints: ['web/main.js'], bundle: true, minify: true, write: false, format: 'iife', loader: { '.json': 'json' } })
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'), font = (n, f, w) => `@font-face{font-family:${n};font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${readFileSync(`web/fonts/${f}.woff2`, 'base64')}) format("woff2")}`
writeFileSync('docs/index.html', readFileSync('web/index.html', 'utf8').replace('/*FONTS*/', () => font('Young', 'serif', 400) + font('Sans', 'sans', '400 700')).replace('<!--APP-->', () => `<script>${js}</script>`))
