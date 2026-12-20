#!/usr/bin/env node
/* eslint-env node */
/* global __dirname */
// src/components/asistan-figur/{motor,sekil}.ts -> public/asistan-figur/*.js
// (telefon uygulamasının WebView'da açtığı sayfa bunu yükler).
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const kok = path.join(__dirname, '..');
for (const ad of ['motor', 'sekil']) {
  const kaynak = fs.readFileSync(path.join(kok, `src/components/asistan-figur/${ad}.ts`), 'utf8');
  const { outputText } = ts.transpileModule(kaynak, {
    compilerOptions: { target: 'ES2019', module: 'ESNext', removeComments: true },
  });
  fs.writeFileSync(path.join(kok, `public/asistan-figur/${ad}.js`), `// scripts/figur-uret.js üretir, elle düzenlemeyin.\n${outputText}`);
}
