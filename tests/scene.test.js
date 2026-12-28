'use strict';
// Run with node tests/scene.test.js. No browser, package installation, or local sessions needed.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const root = path.join(__dirname, '..', 'web')
let draws = 0, depth = 0, time = 0
function canvas() {
  const ctx = {
    fillStyle: '', globalAlpha: 1,
    save() { depth++ }, restore() { assert.ok(depth > 0); depth-- },
    fillRect(...v) { assert.ok(v.every(Number.isFinite), 'nonfinite rectangle'); draws++ },
    clearRect(...v) { assert.ok(v.every(Number.isFinite)) },
    translate(...v) { assert.ok(v.every(Number.isFinite)) },
    scale(...v) { assert.ok(v.every(Number.isFinite)) },
    beginPath() {}, rect() {}, clip() {}, drawImage() { draws++ }
  }
  return { width: 0, height: 0, getContext() { return ctx } }
}
const sandbox = { document: { createElement: canvas }, performance: { now: () => time }, Date, Math, console }
sandbox.window = sandbox
vm.createContext(sandbox)
for (const file of ['art.js', 'office.js', 'motion.js', 'scene.js', 'demo.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file })
}
const { Art, Office, Scene, Demo, Motion } = sandbox.window
assert.ok(Art.actions.length > 35)
const motionActor = { action: '', since: 0 }
assert.equal(Motion.transition(motionActor, 'give', 1, 1, false), undefined)
assert.equal(Motion.transition(motionActor, 'give', 1.4, 1.4, false), 'paper')
assert.equal(Motion.transition(motionActor, 'give', 1.5, 1.5, false), undefined)
Motion.transition(motionActor, 'idle', 1.5, 1.5, false)
assert.equal(motionActor.action, 'give', 'gesture holds before idle')
Motion.transition(motionActor, 'error', 1.6, 1.6, false)
assert.equal(motionActor.action, 'error', 'errors interrupt gestures')
for (let seed = 0; seed < 100; seed++) assert.equal(Motion.idle(seed, 10), Motion.idle(seed, 10))

for (const [key, values] of Object.entries(Art.wardrobe)) {
  assert.ok(values.length > 1, key)
  for (const small of [true, false]) for (let seed = 0; seed < 100; seed++) {
    const d = Art.defaults(seed, small)
    assert.ok(values[d[key]] !== undefined, key)
  }
}
const c = canvas(), ctx = c.getContext()
for (const action of Art.actions) for (const small of [false, true]) {
  for (const faceDir of [-1, 1]) for (let tick = 0; tick < 4; tick++) {
    Art.draw(ctx, 64, 64, { action, small, faceDir, seed: tick * 103, t: tick / 5,
      blink: tick === 3, style: Art.defaults(tick * 1234, true) })
    assert.equal(depth, 0)
  }
}
for (const [key, values] of Object.entries(Art.wardrobe)) for (let i = 0; i < values.length; i++) {
  for (const action of ['idle', 'write', 'sleep']) {
    Art.draw(ctx, 64, 64, { action, style: { [key]: i }, t: .3 })
    assert.equal(depth, 0)
  }
}
const viewer = { action: '', speed: 1, count: 1, dir: 1, layers: {} }
for (let i = 0; i < Demo.names.length; i++) {
  for (const ms of [0, 2400, 4800, 12000, 30000]) {
    const rows = Demo.rows(i, ms, viewer), ids = new Set(rows.map(r => r.id))
    assert.equal(ids.size, rows.length)
    for (const row of rows) {
      assert.ok(Art.actions.includes(row.activity) || ['offline'].includes(row.activity), row.activity)
      assert.ok(!row.parent || ids.has(row.parent), row.id)
    }
  }
}
const cfg = { mode: 'attached', reduce: false, focus: false, theme: 0, palette: -1, defaults: {}, people: {} }
const scene = new Scene(c)
const many = Demo.rows(Demo.names.indexOf('Twenty helpers'), 0, viewer)
scene.layout(many, cfg, viewer, 0)
assert.equal(scene.pages, 2)
assert.equal(scene.actors.size, 16)
for (let i = 0; i < 10; i++) { time += 16; scene.draw(time / 1000); assert.equal(depth, 0) }
scene.layout(many, cfg, viewer, 1)
assert.equal(scene.actors.size, 6)
assert.equal(scene.page, 1)
scene.react(many[0].id, 'wave')
assert.equal(scene.actors.get(many[0].id).override, 'wave')
for (let theme = 0; theme < Office.themes.length; theme++) {
  scene.layout(many, { ...cfg, mode: 'office', theme }, viewer, 0)
  time += 16; scene.draw(time / 1000); assert.equal(depth, 0)
}
scene.layout(many, { ...cfg, mode: 'minimal' }, viewer, 0)
assert.equal(scene.actors.size, 1)
assert.ok(draws > 1000)
console.log('PASS scene, demo, wardrobe and office rendering (' + draws + ' drawing operations)')
