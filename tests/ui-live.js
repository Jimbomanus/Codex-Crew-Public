(() => {
  const passed = []
  const check = (v, text) => { if (!v) throw Error(text); passed.push(text) }
  const $ = s => document.querySelector(s)
  const layout = () => window.testMessages.filter(m => m.op === 'layout').at(-1)
  Crew.boot({ saved: '{}', demo: false })
  const now = Date.now()
  const rows = [
    { id: 'lead-id', parent: null, name: 'Codex', status: 'active', activity: 'think', updated: now },
    { id: 'worker-id', parent: 'lead-id', name: 'Ada Lovelace', status: 'active', activity: 'read', updated: now }
  ]
  Crew.snapshot(rows)
  $('#badge').click()
  const people = document.querySelectorAll('article .person')
  check(people.length === 2, 'live snapshot shows both workers')
  check(people[1].textContent.includes('Ada Lovelace'), 'exact agent nickname is displayed')
  people[1].click()
  check($('article h3').textContent.includes('Ada Lovelace'), 'selected worker retains exact nickname')
  $('#close').click()
  check(!!$('#resize') && !!$('#panelResize'), 'resize handles are available')
  const before = $('canvas').style.width
  Crew.command('larger')
  const larger = $('canvas').style.width
  check(parseFloat(larger) > parseFloat(before), 'larger command increases pixel scale')
  Crew.command('smaller')
  check($('canvas').style.width === before, 'smaller command restores pixel scale')
  Crew.command('office')
  check(layout().mode === 'office', 'office command opens office')
  Crew.command('office')
  check(layout().mode !== 'office', 'office command returns to previous display')
  const w = layout().w
  Crew.snapshot([...rows, { id: 'worker-two', parent: 'lead-id', name: 'Mira', status: 'active', activity: 'test', updated: now + 1 }])
  check(layout().w > w, 'snapshot changes resize native layout')
  return passed
})()
