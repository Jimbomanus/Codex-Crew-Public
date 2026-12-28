// Executed in a nonpersistent WKWebView by tests/ui.swift.
(() => {
  const passed = []
  const check = (v, text) => { if (!v) throw Error(text); passed.push(text) }
  const $ = s => document.querySelector(s)
  const button = (parent, text) => [...document.querySelectorAll(parent + ' button')].find(b => b.textContent === text)
  const click = (parent, text) => {
    const b = button(parent, text)
    if (!b) throw Error('Missing button ' + text)
    b.click()
  }
  const select = (label, index) => {
    const l = [...document.querySelectorAll('article label')].find(e => e.firstChild?.textContent === label)
    const s = l?.querySelector('select')
    if (!s || index >= s.options.length) throw Error('Missing select ' + label)
    s.selectedIndex = index
    s.dispatchEvent(new Event('change', { bubbles: true }))
  }
  check($('#badge').textContent.startsWith('DEMO'), 'browser boots in demo')
  check($('canvas').width > 0 && $('canvas').height > 0, 'canvas has dimensions')
  const pixels = $('canvas').getContext('2d').getImageData(0, 0, $('canvas').width, $('canvas').height).data
  check(pixels.some((v, i) => i % 4 === 3 && v > 0), 'canvas contains rendered pixels')
  $('#badge').click()
  check(!$('#panel').hidden && $('article h3'), 'badge opens inspector')
  click('article', 'Dress up')
  const input = [...document.querySelectorAll('article input')].find(e => e.type === 'text')
  check(!!input, 'wardrobe exposes nickname')
  input.value = 'Test crew'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  select('hat', 3)
  click('article', 'Shuffle')
  click('article', 'Reset')
  click('nav', 'Settings')
  select('Office', 2)
  select('Pixel scale', 1)
  check(!!$('article select'), 'settings controls remain available')
  click('nav', 'Demo lab')
  select('Scenario', Demo.names.indexOf('Nested handoff'))
  click('nav', 'Crew')
  check(document.querySelectorAll('article .person').length === 4, 'nested scenario shows four workers')
  const people = document.querySelectorAll('article .person')
  check(parseInt(people[2].style.paddingLeft) > parseInt(people[1].style.paddingLeft), 'nested worker is indented')
  people[2].click()
  check($('article h3').textContent.includes('read') || $('article h3').textContent.includes('done'), 'worker selection updates inspector')
  click('nav', 'Demo lab')
  select('Scenario', Demo.names.indexOf('Twenty helpers'))
  click('nav', 'Settings')
  click('article', 'To desks')
  check($('canvas').width > 200 && $('canvas').height > 150, 'large office renders')
  click('nav', 'Demo lab')
  select('Animation', Art.actions.indexOf('debug') + 1)
  select('Cast size', 23)
  select('Speed', 3)
  check($('footer').textContent.includes('SIMULATED'), 'animation viewer stays in simulation')
  $('#close').click()
  check($('#panel').hidden, 'close hides inspector')
  $('canvas').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  check(!$('#panel').hidden, 'double-click opens inspector')
  return passed
})()
