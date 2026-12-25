// KROMATIKE: peças dos acampamentos dos mapas altos (barracas, estandartes, cercas, fogueira, carga e uma peça própria de cada lugar).
// Entram no catálogo de arte/cenario.js. Uso: node arte/cenario.js barraca_prisma ... (ou ACAMP=1 node arte/cenario.js para redesenhar todas)
module.exports = ({ v, elip, cone, caixaR, mat, emissivo, cena, DIR_MURO }) => {
  const madeira = mat('#7a573a'), madeiraEsc = mat('#4a3426'), corda = mat('#b8a27a'), ferro = mat('#4c4b52'), dentro = mat('#1c1620'), neve = mat('#eef2f6', { luz: '#ffffff' }), osso = mat('#d8d0bc'), pedra = mat('#7a7780'), pedraEsc = mat('#565460');
  const KIT = {
    // Serra do Prisma: lona lilás de caravana, com cristais nas pontas
    prisma: { a: mat('#d9cfe8'), b: mat('#6a55b0'), barra: mat('#d8b04a', { brilho: '#fff3c4' }), pau: madeira, ponta: emissivo('#7fe4ff'), luz: emissivo('#ffd88a'), poste: madeira, saco: mat('#a89468'), gomos: [mat('#7a68bc'), mat('#63509f')] },
    // Picos do Silêncio: couro costurado, com neve por cima
    neve: { a: mat('#a87850'), b: mat('#c79a6c'), barra: mat('#5a3c28'), pau: madeiraEsc, ponta: osso, luz: emissivo('#ffb050'), poste: mat('#6a5442'), saco: mat('#5a6a7a'), neve: true },
    // Planalto Astral: seda azul-noite com estrelas douradas
    astral: { a: mat('#2f4a96', { luz: '#4a6cc4' }), b: mat('#e4e8f4'), barra: mat('#e0b850', { brilho: '#fff3c4' }), pau: mat('#b8bcd0'), ponta: emissivo('#ffe28a'), luz: emissivo('#9ff4ff'), poste: mat('#a8acc4'), saco: mat('#3d8a94'), estrela: true, gomos: [mat('#34509e', { luz: '#4a6cc4' }), mat('#273c80')] },
    // Fronteira do Eclipse: lona escura de guerra, presa com ossos
    eclipse: { a: mat('#40323e'), b: mat('#862b40'), barra: mat('#c8bda4'), pau: osso, ponta: emissivo('#ff7a5a'), luz: emissivo('#ff6a4a'), poste: mat('#3a2c30'), saco: mat('#54404a'), osso: true },
  };
  const base = () => { const { S, add_ } = cena(), a = (m, f) => add_('x', m, f); return { S, a, cx: (m, x, y, z, w, h, d, r = 0.3) => a(m, (p) => caixaR(p, v(x, y, z), v(w, h, d), r)), vara: (m, A, B, r, r2 = r) => a(m, (p) => cone(p, A, B, r, r2)) }; };

  // barraca de cumeeira: abertura na frente (z positivo), panos presos por cordas
  function barraca(k) {
    const { S, a, cx, vara } = base(), K = KIT[k], l = 20, pr = 19, h = 46, n = Math.hypot(h, l);
    const cede = (y) => 2.2 * Math.sin(Math.PI * Math.max(0, Math.min(1, y / h)));
    const lona = (folga = 0) => (p) => Math.max((Math.abs(p[0]) * h + (p[1] - h) * l) / n + cede(p[1]) - folga, Math.abs(p[2]) - pr - folga * 0.3, -p[1]) * 0.85;
    a(K.a, lona());
    for (const z of k === 'eclipse' ? [-13, 1, 15] : k === 'astral' ? [-17.6, 17.6] : [-14.5, 0, 14.5]) a(K.b, (p) => Math.max(lona(0.35)(p), Math.abs(p[2] - z) - (k === 'neve' ? 3.4 : k === 'astral' ? 1.7 : 3.2)));
    a(K.barra, (p) => Math.max(lona(0.8)(p), p[1] - 3.2)); // barra de baixo
    // boca da barraca: triângulo escuro, com os dois panos abertos
    const boca = (larg, alto, z, esp) => (p) => Math.max((Math.abs(p[0]) * alto + (p[1] - alto) * larg) / Math.hypot(alto, larg), Math.abs(p[2] - z) - esp, -p[1]);
    a(K.barra, boca(13.4, 37, pr + 0.4, 0.6)); a(dentro, boca(11.4, 34.4, pr + 0.9, 0.6));
    a(K.luz, (p) => elip(p, v(0, 16, pr + 1), v(2, 2.6, 1.1)));
    for (const s of [-1, 1]) a(K.b, (p) => { const q = [s * p[0], p[1], p[2]], t = q[1] / 32; return Math.max(Math.abs(q[0] - (10.6 * (1 - t) + 2.6 * Math.sin(Math.PI * Math.max(0, t)) * 0.5)) - 2.5 * (1 - t * 0.7), Math.abs(q[2] - pr - 1.8) - 0.9, -q[1], q[1] - 31) * 0.8; });
    // cumeeira e varas cruzadas nas pontas
    vara(K.pau, v(0, h + 0.4, -pr - 3.4), v(0, h + 0.4, pr + 4), 1.1); for (const s of [-1, 1]) for (const z of [pr + 2.6, -pr - 2.4]) vara(K.pau, v(s * (l + 1.4), 0, z), v(-s * 3.6, h + 7, z), 1.1, 0.9);
    if (K.osso) for (const s of [-1, 1]) vara(osso, v(s * 3.4, h + 6, pr + 2.6), v(s * 8, h + 12, pr + 4), 1.3, 0.3); else for (const s of [-1, 1]) a(K.ponta, (p) => elip(p, v(s * 3.8, h + 8, pr + 2.6), v(1.5, 2.2, 1.5)));
    for (const s of [-1, 1]) for (const z of [-11, 11]) { vara(corda, v(s * 8, 28, z), v(s * (l + 8), 0.4, z), 0.34); vara(madeiraEsc, v(s * (l + 8.6), 0, z), v(s * (l + 7), 3.4, z), 0.8, 0.6); }
    if (K.estrela) for (const [y, z, r] of [[14, -8, 2.6], [27, 6, 2.2], [18, 9, 1.6], [34, -9, 1.6], [9, 1, 1.7]]) a(K.barra, (p) => { const u = p[2] - z, w = p[1] - y, d = Math.abs(u) ** 0.62 + Math.abs(w) ** 0.62 - r ** 0.62 * 1.25; return Math.max(d * 0.7, lona(0.75)(p), p[0]); });
    if (K.neve) { a(neve, (p) => Math.max(lona(1.5)(p), 27 + 3 * Math.sin(p[2] * 0.42 + (p[0] > 0 ? 1 : 0)) + 1.4 * Math.sin(p[2] * 1.1) - p[1])); for (const [x, z, r] of [[-l - 1, 8, 6], [-l, -10, 7], [l - 2, pr, 5]]) a(neve, (p) => elip(p, v(x, 0, z), v(r, r * 0.42, r))); }
    if (k === 'eclipse') for (const z of [-6, 8]) for (const s of [-1, 1]) a(osso, (p) => Math.max(Math.abs((Math.abs(p[0]) * h + (p[1] - h) * l) / n + cede(p[1])) - 1.1, Math.abs(p[2] - z) - 0.9, -p[1], -s * p[0]) * 0.85);
    S.raio = 34; S.alto = h + 14; return S;
  }

  // tenda redonda: parede baixa, teto em cone com gomos e um enfeite no alto
  function tenda(k) {
    const { S, a, cx, vara } = base(), K = { ...KIT[k] }, [ga, gb] = K.gomos || [K.a, K.b], r = k === 'neve' ? 25 : 23, hp = k === 'neve' ? 17 : 21, topo = k === 'neve' ? 44 : k === 'astral' ? 58 : 52, G = 12;
    const gomo = (p) => Math.abs(Math.floor((Math.atan2(p[2], p[0]) + Math.PI) / (Math.PI * 2) * G)) % 2;
    const parede = (f = 0) => (p) => Math.max(Math.hypot(p[0], p[2]) - r - f, p[1] - hp, -p[1]);
    const teto = (f = 0) => (p) => { const t = Math.max(0, Math.min(1, (p[1] - hp) / (topo - hp))), rr = (r + 3.4) * (k === 'neve' ? Math.sqrt(Math.max(0, 1 - t * t * 0.98)) : (1 - t) ** (k === 'astral' ? 1.35 : 1.1)) + 0.6, g = Math.cos(Math.atan2(p[2], p[0]) * G) * 0.6; return Math.max((Math.hypot(p[0], p[2]) - rr - g - f) * 0.62, hp - 1.6 - p[1], p[1] - topo); };
    a(ga, parede()); a(K.barra, (p) => Math.max(parede(0.6)(p), p[1] - 2.6)); a(ga, teto());
    a(gb, (p) => Math.max(teto(0.3)(p), gomo(p) ? 0.4 : -0.4) * 0.8); if (k !== 'neve') a(gb, (p) => Math.max(parede(0.3)(p), gomo(p) ? 0.4 : -0.4) * 0.8);
    a(K.barra, (p) => { const g = Math.cos(Math.atan2(p[2], p[0]) * G * 2) * 1.6; return Math.max(Math.abs(Math.hypot(p[0], p[2]) - r - 3.6) - 0.8, Math.abs(p[1] - hp + 1.4 - g * 0.5) - 2.4) * 0.8; }); // babado
    // porta virada para a frente da tela, meio de lado
    const ax = -0.2, az = 0.98, porta = (m, w, h, f) => a(m, (p) => { const u = p[0] * az - p[2] * ax, d = p[0] * ax + p[2] * az; return Math.max(Math.abs(u) - w, p[1] - h + (Math.abs(u) / w) ** 2 * 3, -p[1], Math.abs(d - r) - f); });
    porta(K.barra, 9, 20.4, 1.6); porta(dentro, 7.2, 18.6, 2.2);
    for (const s of [-1, 1]) a(K.b, (p) => { const u = (p[0] * az - p[2] * ax) * s, d = p[0] * ax + p[2] * az, t = p[1] / 18; return Math.max(Math.abs(u - 7.2) - 2.6 * (1 - t * 0.55), Math.abs(d - r - 1.6) - 1, -p[1], p[1] - 18) * 0.85; });
    a(K.luz, (p) => elip(p, v(0.6, 13, r + 1.4), v(1.7, 2.2, 1.3)));
    if (k === 'neve') { a(neve, (p) => Math.max(teto(1.6)(p), hp + 9 + 2.6 * Math.sin(Math.atan2(p[2], p[0]) * 5) + 1.2 * Math.sin(Math.atan2(p[2], p[0]) * 11) - p[1])); for (const [x, z, q] of [[-22, 14, 8], [-10, -24, 8], [20, 17, 6]]) a(neve, (p) => elip(p, v(x, 0, z), v(q, q * 0.4, q))); for (let i = 0; i < 5; i++) { const t = i * 1.257; vara(K.pau, v(Math.cos(t) * 2, topo - 4, Math.sin(t) * 2), v(Math.cos(t) * -4, topo + 10, Math.sin(t) * -4), 0.9, 0.7); } a(ferro, (p) => Math.max(Math.hypot(p[0], p[2]) - 4.6, Math.abs(p[1] - topo) - 1.2)); }
    else { vara(K.pau, v(0, topo - 4, 0), v(0, topo + 11, 0), 1.1, 0.8); if (k === 'prisma') { a(K.ponta, (p) => cone(p, v(0, topo + 11, 0), v(0, topo + 20, 0), 3, 0.3)); a(K.ponta, (p) => cone(p, v(0, topo + 11, 0), v(0, topo + 6, 0), 3, 0.3)); }
      if (k === 'astral') { a(K.barra, (p) => elip(p, v(0, topo + 13, 0), v(3.6, 3.6, 3.6))); a(K.barra, (p) => { const q = Math.hypot(p[0], p[2]); return Math.max(Math.abs(q - 7.4) - 0.7, Math.abs(p[1] - topo - 13 + p[0] * 0.4) - 0.7) * 0.8; }); a(K.ponta, (p) => elip(p, v(6.6, topo + 10.6, 3), v(1.6, 1.6, 1.6))); }
      if (k === 'eclipse') { a(K.b, (p) => { const u = p[2], w = p[1] - topo - 7; return Math.max(Math.abs(p[0] + Math.sin(u * 0.5)) - 0.5, -u, u - 13, Math.abs(w) - 3.6 * (1 - u / 16)) * 0.8; }); a(osso, (p) => elip(p, v(0, topo + 12, 0), v(2, 2, 2))); } }
    if (K.estrela) for (const [t, y, q] of [[2.6, 32, 2.4], [1.9, 27, 2], [3.3, 27, 1.7], [2.2, 41, 1.6], [1.2, 33, 2]]) a(K.barra, (p) => { const d = Math.atan2(p[2], p[0]) - t, R = Math.hypot(p[0], p[2]), u = d * R, w = p[1] - y; return Math.max((Math.abs(u) ** 0.62 + Math.abs(w) ** 0.62 - q ** 0.62 * 1.25) * 0.7, teto(0.8)(p)); });
    if (K.osso) for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3 + 0.3, c = Math.cos(t), s = Math.sin(t); vara(osso, v(c * (r + 5), 0, s * (r + 5)), v(c * (r + 4.6), hp + 2, s * (r + 4.6)), 1.3, 1); vara(osso, v(c * (r + 4.6), hp + 2, s * (r + 4.6)), v(c * r * 0.72, hp + 14, s * r * 0.72), 1, 0.5); }
    else if (k !== 'neve') for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4 + 0.35, c = Math.cos(t), s = Math.sin(t); if (s > 0.8) continue; vara(corda, v(c * (r + 3), hp - 1, s * (r + 3)), v(c * (r + 12), 0.4, s * (r + 12)), 0.34); vara(madeiraEsc, v(c * (r + 12.6), 0, s * (r + 12.6)), v(c * (r + 11), 3, s * (r + 11)), 0.8, 0.5); }
    S.raio = 40; S.alto = topo + 24; return S;
  }

  // estandarte: mastro com travessa e o símbolo do lugar no pano
  function estandarte(k) {
    const { S, a, cx, vara } = base(), K = KIT[k], h = 62;
    a(k === 'neve' ? neve : pedra, (p) => elip(p, v(0, 0, 0), v(6, 3, 6))); vara(K.pau, v(0, 0, 0), v(0, h, 0), 1.5, 1.1); vara(K.pau, v(-10, h - 5, 1), v(10, h - 5, 1), 1); for (const s of [-1, 1]) a(K.barra, (p) => elip(p, v(s * 10.4, h - 5, 1), v(1.6, 1.6, 1.6)));
    const onda = (p) => Math.sin(p[1] * 0.22) * 0.7, pano = (w, topo, fim, z, e) => (p) => Math.max(Math.abs(p[0]) - w, p[1] - topo, fim + (1 - Math.abs(p[0]) / w) * 6 - p[1], Math.abs(p[2] - z - onda(p)) - e) * 0.85;
    a(K.barra, pano(9, h - 5, 20, 2, 0.7)); a(k === 'neve' ? mat('#35507a') : k === 'prisma' ? K.b : K.a, pano(7.6, h - 7, 23, 2.6, 0.7));
    const sim = (m, f, z = 0) => a(m, (p) => Math.max(f(p[0], p[1] - 42), Math.abs(p[2] - 3.2 - z - onda(p)) - 0.8) * 0.85);
    if (k === 'prisma') { sim(K.a, (x, y) => Math.abs(x) * 1.5 + Math.abs(y) - 8.4); sim(K.ponta, (x, y) => Math.max(Math.abs(x) * 1.5 + Math.abs(y) - 6, x)); }
    if (k === 'neve') { sim(neve, (x, y) => { const R = Math.hypot(x, y), t = Math.atan2(y, x); return Math.max(R - 6.6, Math.abs(Math.sin(t * 3)) * R / 3 - 0.75); }); sim(neve, (x, y) => Math.abs(Math.hypot(x, y) - 3.6) - 0.55); }
    if (k === 'astral') sim(K.barra, (x, y) => (Math.abs(x) ** 0.6 + Math.abs(y) ** 0.6 - 7.4 ** 0.6) * 0.8);
    if (k === 'eclipse') { sim(K.ponta, (x, y) => Math.hypot(x, y) - 6.4); sim(dentro, (x, y) => Math.hypot(x - 1.5, y - 0.9) - 5.3, 0.8); }
    if (k === 'prisma') a(K.ponta, (p) => cone(p, v(0, h, 0), v(0, h + 8, 0), 2.2, 0.3)); else if (k === 'eclipse') { a(osso, (p) => elip(p, v(0, h + 3, 0.6), v(3, 3, 3.2))); for (const s of [-1, 1]) { vara(osso, v(s * 2.4, h + 4.6, 0), v(s * 7, h + 9, 0), 1.1, 0.3); a(dentro, (p) => elip(p, v(s * 1.2, h + 3, 3.4), v(0.8, 0.9, 0.7))); } } else if (k === 'astral') a(K.ponta, (p) => elip(p, v(0, h + 2.4, 0), v(2.4, 2.4, 2.4))); else a(K.ponta, (p) => cone(p, v(0, h, 0), v(0, h + 6, 0), 1.6, 0.3));
    S.raio = 14; S.alto = h + 12; return S;
  }

  // cerca baixa: um pano entre duas casas vizinhas, para ninguém sumir atrás dela
  function cerca(k, dir) {
    const { S, a } = base(), K = KIT[k], [X, Z] = DIR_MURO[dir], L = Math.hypot(X, Z), ux = X / L, uz = Z / L, P = (p) => [p[0] * ux + p[2] * uz, p[1], -p[0] * uz + p[2] * ux];
    const c = (m, A, B, r, r2 = r) => a(m, (p) => cone(P(p), A, B, r, r2)), sorte = { e: 0, se: 1, so: 2 }[dir];
    if (k === 'eclipse') { // estacas inclinadas para fora
      for (let i = 0; i < 4; i++) { const u = (i + 0.5) * L / 4, h = [13, 16, 12.4, 15][(i + sorte) % 4]; c(i % 2 ? K.poste : madeiraEsc, v(u, 0, 1), v(u + (i % 2 ? 1.6 : -1.2), h - 4, -1.4), 1.9, 1.6); c(osso, v(u + (i % 2 ? 1.6 : -1.2), h - 4, -1.4), v(u + (i % 2 ? 2 : -1.6), h + 1, -2.2), 1.6, 0.2); }
      c(corda, v(-0.6, 6, 0.2), v(L + 0.6, 6.6, 0.2), 0.8);
    } else if (k === 'astral') { // marcos de pedra clara ligados por corrente dourada
      for (const u of [0, L]) { a(K.poste, (p) => caixaR(P(p), v(u, 5.4, 0), v(1.9, 5.4, 1.9), 0.4)); a(K.barra, (p) => caixaR(P(p), v(u, 10.8, 0), v(2.5, 0.7, 2.5), 0.3)); a(K.luz, (p) => elip(P(p), v(u, 13.6, 0), v(1.6, 2.4, 1.6))); }
      a(K.barra, (p) => { const q = P(p), t = q[0] / L, y = 9 - 16 * t * (1 - t); return Math.max(Math.hypot(q[1] - y, q[2]) - 0.75, -q[0], q[0] - L) * 0.8; });
    } else { // mourões e duas travessas
      for (const u of [0, L / 2, L]) { const h = u === L / 2 ? 11 : 14; c(K.poste, v(u, 0, 0), v(u, h, 0), 1.8, 1.5); if (K.neve) a(neve, (p) => elip(P(p), v(u, h + 1, 0), v(2.2, 1.4, 2.2))); else if (u !== L / 2) c(K.ponta, v(u, h, 0), v(u, h + 4.4, 0), 1.4, 0.3); }
      c(K.pau, v(-0.4, 4.6, 0.5), v(L + 0.4, 5.6, 0.5), 0.95); c(K.pau, v(-0.4, 10, 0.5), v(L + 0.4, 8.8, 0.5), 0.95); if (K.neve) c(neve, v(1, 11, 0.4), v(L - 1, 9.8, 0.4), 0.8);
    }
    S.raio = L + 7; S.alto = 22; return S;
  }

  // fogueira: roda de pedras e lenha cruzada (a chama é animada pelo jogo)
  function fogueira(k) {
    const { S, a, cx, vara } = base(), K = KIT[k];
    a(mat('#2a2220'), (p) => elip(p, v(0, 0, 0), v(9, 1.2, 9)));
    for (let i = 0; i < 9; i++) { const t = i * Math.PI * 2 / 9 + 0.2, r = 9.6; a(i % 3 ? pedra : pedraEsc, (p) => elip(p, v(Math.cos(t) * r, 1.6, Math.sin(t) * r), v(3.1, 2.5 + (i % 2) * 0.6, 2.7))); }
    for (let i = 0; i < 5; i++) { const t = i * 1.257 + 0.5; vara(i % 2 ? madeira : madeiraEsc, v(Math.cos(t) * 7, 1.4, Math.sin(t) * 7), v(-Math.cos(t) * 1.6, 8, -Math.sin(t) * 1.6), 1.5, 1.2); }
    a(emissivo(k === 'astral' ? '#5ad8ff' : k === 'eclipse' ? '#c070ff' : '#ff8a30'), (p) => elip(p, v(0, 2, 0), v(4.6, 1.8, 4.6)));
    if (k === 'prisma') { for (const [x, z] of [[-12, 8], [12, -8], [-9, -9]]) vara(ferro, v(x, 0, z), v(0, 33, 0), 0.7); vara(ferro, v(0, 33, 0), v(0, 24, 0), 0.4); a(ferro, (p) => Math.max(elip(p, v(0, 19, 0), v(6, 5.6, 6)), p[1] - 22)); a(mat('#8a5a34'), (p) => elip(p, v(0, 21.6, 0), v(4.8, 1, 4.8))); } // caldeirão
    if (k === 'neve') { for (const s of [-1, 1]) { vara(madeiraEsc, v(s * 11, 0, s * 11), v(s * 10, 19, s * 10), 1.1, 0.9); vara(madeiraEsc, v(s * 10, 17, s * 10), v(s * 12, 22, s * 12), 0.8, 0.6); } vara(madeira, v(-12, 19, -12), v(12, 19, 12), 0.8); for (const u of [-3.6, 0, 3.6]) a(mat('#b0623c'), (p) => elip(p, v(u, 18, u), v(2.5, 2.9, 2.5))); } // assado no espeto
    if (k === 'eclipse') { a(osso, (p) => elip(p, v(-11, 3, 12), v(3.4, 3.2, 3.6))); for (const s of [-1, 1]) a(dentro, (p) => elip(p, v(-11 + s * 1.3, 3.2, 15.2), v(0.9, 1, 0.7))); vara(osso, v(-13, 5, 11), v(-18, 9, 11), 1.1, 0.3); vara(osso, v(-9, 5, 11), v(-5, 9.6, 11), 1.1, 0.3); }
    if (k === 'astral') for (const [x, z, h] of [[-12, 6, 9], [11, 7, 7], [3, -13, 10]]) a(K.ponta, (p) => cone(p, v(x, 0, z), v(x * 1.05, h, z), 2, 0.3));
    S.raio = 21; S.alto = 36; return S;
  }

  // carga: caixotes, saco e um pano da cor do acampamento
  function carga(k) {
    const { S, a, cx, vara } = base(), K = KIT[k], caixa = (x, y, z, w, h, d) => { cx(madeira, x, y + h, z, w, h, d); for (const q of [0.2, 1, 1.8]) cx(madeiraEsc, x, y + h * q, z, w + 0.35, 0.5, d + 0.35, 0.1); for (const s of [-1, 1]) { cx(madeiraEsc, x + s * w, y + h, z + d, 0.9, h, 0.9, 0.2); cx(madeiraEsc, x - w, y + h, z + s * d, 0.9, h, 0.9, 0.2); } };
    caixa(-7, 0, -4, 7.4, 6, 7.4); caixa(8, 0, -6, 6, 5, 6); caixa(-5, 12.2, -5, 5.4, 4.4, 5.4);
    a(K.saco, (p) => elip(p, v(3, 4.6, 9), v(5.4, 5.2, 4.8))); a(K.saco, (p) => elip(p, v(3.4, 10, 8.8), v(2.2, 1.9, 2.2))); vara(corda, v(1.6, 9, 9), v(5, 9, 9), 0.7);
    a(K.b, (p) => Math.max(caixaR(p, v(8, 6, -6), v(6.8, 4.8, 6.8), 0.5), 4.4 + Math.sin(p[0] * 0.9 + p[2] * 0.7) * 1.1 - p[1])); if (K.neve) { a(neve, (p) => elip(p, v(-5, 21.4, -5), v(5.6, 1.4, 5.6))); a(neve, (p) => elip(p, v(-13, 0, 6), v(6, 2, 6))); }
    if (k === 'prisma') a(K.ponta, (p) => cone(p, v(10, 10, -5), v(12, 18, -4), 2, 0.3)); if (k === 'eclipse') vara(ferro, v(12, 0, 4), v(5, 26, -3), 0.8, 0.5);
    S.raio = 20; S.alto = 26; return S;
  }

  // a peça que só existe em um dos acampamentos
  function propria(k) {
    const { S, a, cx, vara } = base(), K = KIT[k];
    if (k === 'prisma') { // carrinho de minério com cristais
      cx(madeira, 0, 9.4, 0, 8, 4.4, 12, 0.4); cx(madeiraEsc, 0, 13.6, 0, 8.7, 0.8, 12.7, 0.2); for (const y of [7.6, 10.6]) cx(madeiraEsc, 0, y, 0, 8.3, 0.3, 12.3, 0.1);
      for (const x of [-9, 9]) for (const z of [-7, 7]) { a(ferro, (p) => Math.max(Math.abs(Math.hypot(p[1] - 5, p[2] - z) - 4.4) - 0.8, Math.abs(p[0] - x) - 0.8)); a(ferro, (p) => elip(p, v(x, 5, z), v(1.2, 1.4, 1.4))); }
      for (const [x, z, h, r, c] of [[0, 0, 13, 3.2, '#8ad4ff'], [-4, 5, 9, 2.6, '#d4a4ff'], [4, -5, 10, 2.8, '#d4a4ff'], [3, 6, 8, 2.4, '#8ad4ff'], [-4, -5, 8, 2.4, '#ff9ac8']]) a(mat(c, { brilho: '#ffffff' }), (p) => cone(p, v(x, 12, z), v(x * 1.5, 13 + h, z * 1.2), r, 0.3));
    }
    if (k === 'neve') { // trenó carregado
      for (const x of [-7, 7]) { vara(madeiraEsc, v(x, 1.6, -17), v(x, 1.6, 13), 1.1); vara(madeiraEsc, v(x, 1.6, 13), v(x, 8, 19), 1.1, 0.8); for (const z of [-11, 0, 9]) vara(madeira, v(x, 1.6, z), v(x, 6, z), 0.9); }
      cx(madeira, 0, 6.6, -1, 8.4, 0.9, 14); a(K.a, (p) => elip(p, v(0, 11, -5), v(7.4, 5.6, 7.6))); a(K.saco, (p) => elip(p, v(1, 10.4, 7), v(5.6, 4.6, 5))); for (const z of [-8, -2]) a(corda, (p) => Math.max(Math.abs(elip(p, v(0, 11, -5), v(7.6, 5.8, 7.8))) - 0.5, Math.abs(p[2] - z) - 0.7)); a(neve, (p) => elip(p, v(0, 16, -5), v(5, 1.4, 5))); a(neve, (p) => elip(p, v(0, 0, 0), v(13, 1.4, 18)));
    }
    if (k === 'astral') { // luneta apontada para o céu
      for (const [x, z] of [[-9, 6], [9, 6], [0, -10]]) vara(K.poste, v(x, 0, z), v(0, 24, 0), 1.3, 1); a(K.barra, (p) => elip(p, v(0, 25, 0), v(3, 3, 3)));
      const A = v(-7, 20, -5), B = v(10, 42, 7), m = (t) => v(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
      vara(K.a, m(0), m(1), 2.6, 4.2); for (const t of [0.02, 0.5, 1]) vara(K.barra, m(t - 0.03), m(t + 0.03), 3 + t * 1.7, 3 + t * 1.8); a(K.luz, (p) => elip(p, m(1.09), v(3.2, 3.2, 3.2)));
    }
    if (k === 'eclipse') { // caveira de draco num mastro cruzado
      for (const s of [-1, 1]) vara(K.poste, v(s * 10, 0, 0), v(-s * 5, 32, 0), 1.6, 1.3); vara(corda, v(-2, 21, 1), v(2, 23, 1), 2.4);
      a(osso, (p) => elip(p, v(0, 32, 2), v(6.4, 5.8, 7))); a(osso, (p) => cone(p, v(0, 30, 6), v(0, 25, 15), 4, 2.2)); for (const s of [-1, 1]) { a(dentro, (p) => elip(p, v(s * 3.6, 32.6, 7), v(1.9, 1.9, 1.8))); a(K.ponta, (p) => elip(p, v(s * 3.6, 32.6, 8), v(0.8, 0.8, 0.9))); vara(osso, v(s * 5, 35, 0), v(s * 13, 42, -4), 2, 1.3); vara(osso, v(s * 13, 42, -4), v(s * 14, 50, -1), 1.3, 0.3); vara(osso, v(s * 1.6, 25, 15), v(s * 1.8, 22, 15.6), 0.8, 0.2); }
    }
    S.raio = 22; S.alto = 52; return S;
  }

  const P = {};
  for (const k of Object.keys(KIT)) {
    P['barraca_' + k] = { f: () => barraca(k), W: 220, H: 240, CY: 190, sombra: [30, 14] }; P['tenda_' + k] = { f: () => tenda(k), W: 220, H: 260, CY: 205, sombra: [32, 15] };
    P['estandarte_' + k] = { f: () => estandarte(k), H: 220, CY: 195, sombra: [6, 2.6] }; P['fogueira_' + k] = { f: () => fogueira(k), sombra: [12, 5] }; P['carga_' + k] = { f: () => carga(k), sombra: [16, 6.4] }; P['propria_' + k] = { f: () => propria(k), sombra: [14, 6] };
    for (const d of ['e', 'se', 'so']) P[`cerca_${k}_${d}`] = { f: () => cerca(k, d), sombra: [1, 1] };
  }
  for (const n in P) P[n].semCinza = true; // esses mapas são sempre coloridos
  return P;
};
