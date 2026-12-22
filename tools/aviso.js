// Põe o aviso de direitos no topo dos arquivos que o jogo entrega. Uso: node tools/aviso.js (rodar antes de publicar; não repete).
const fs = require('fs'), path = require('path'), raiz = path.join(__dirname, '..');
const LINHAS = [
  '© 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).',
  'Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,',
  'nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.',
  'All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly',
  'reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.',
];
const alvos = [...fs.readdirSync(path.join(raiz, 'src')).filter((f) => /\.(js|css)$/.test(f)).map((f) => 'src/' + f), 'config.js', 'index.html'];
let n = 0;
for (const a of alvos) {
  const f = path.join(raiz, a); if (!fs.existsSync(f)) continue;
  const t = fs.readFileSync(f, 'utf8'); if (t.includes(LINHAS[0])) continue;
  const nl = t.includes('\r\n') ? '\r\n' : '\n', corpo = LINHAS.map((l) => (a.endsWith('.html') ? '  ' : ' * ') + l).join(nl);
  if (a.endsWith('.html')) fs.writeFileSync(f, t.replace(/(<!doctype html>\r?\n)/i, (m) => `${m}<!--${nl}${corpo}${nl}-->${nl}`));
  else fs.writeFileSync(f, `/*!${nl}${corpo}${nl} */${nl}${t}`);
  n++;
}
fs.writeFileSync(path.join(raiz, 'LICENSE'), LINHAS.join('\n') + '\n');
console.log(n, 'arquivos com aviso novo de', alvos.length);
