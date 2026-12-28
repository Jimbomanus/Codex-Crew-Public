// Bundle the offline lab with hash-restricted scripts for opening as one local file.
const fs = require('node:fs')
const { createHash } = require('node:crypto')
const read = name => fs.readFileSync('web/' + name, 'utf8')
const digests = []
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + read('style.css') + '</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g, (_, file) => {
    const source = read(file).replace(/\r\n/g, '\n')
    digests.push("'sha256-" + createHash('sha256').update(source).digest('base64') + "'")
    return '<script>' + source + '</script>'
  })
  .replace("script-src 'self'", () => 'script-src ' + digests.join(' '))
fs.writeFileSync('../Codex-Crew-Demo.html', html)
