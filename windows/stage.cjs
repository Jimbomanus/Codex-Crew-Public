'use strict';

const { copyFileSync, mkdirSync } = require('node:fs');
const path = require('node:path');

for (const [dir, names] of [
  ['web', ['index.html', 'style.css', 'art.js', 'office.js', 'demo.js', 'motion.js', 'scene.js', 'app.js']],
  ['assets', ['Icon.png']],
]) {
  const dest = path.join(__dirname, '.stage', dir);
  mkdirSync(dest, { recursive: true });
  for (const name of names) copyFileSync(path.join(__dirname, '..', dir, name), path.join(dest, name));
}
