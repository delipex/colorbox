// Monta supabase/functions/jogo/index.ts juntando as regras do jogo com a porta de entrada.
// Uso: node supabase/montar-funcao.js
// Sempre que mudar mapa.js, regras.js ou acoes.js, rode de novo e republique a função.
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const partes = ['src/mapa.js', 'src/regras.js', 'src/acoes.js', 'supabase/funcao-entrada.js'];
const corpo = partes.map((f) => `// ===== ${f} =====\n` + fs.readFileSync(path.join(raiz, f), 'utf8')).join('\n\n');
const saida = `// @ts-nocheck
// ARQUIVO GERADO por supabase/montar-funcao.js: não edite à mão.
import { createClient } from 'npm:@supabase/supabase-js@2';

${corpo}`;

const destino = path.join(__dirname, 'functions', 'jogo', 'index.ts');
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, saida);
console.log(`Função montada em ${destino} (${saida.length} caracteres)`);
