# KROMATIKE - MMORPG

RPG online tático por turnos, em pixel art isométrica, num reino que perdeu as cores.
Roda no navegador e no celular.

- Jogar: https://delipex.github.io/prizmak/
- Servidor: Supabase (contas, banco e a Edge Function `jogo`, que confere lutas e progresso).

## Rodar no seu computador

```
node server.js
```

Depois abra http://localhost:8080 (ou http://localhost:8080/?offline para testar sem servidor).

## Servidor

As regras ficam em `src/mapa.js`, `src/regras.js` e `src/acoes.js`, compartilhadas entre o jogo e o servidor.
Depois de mudar qualquer uma delas, rode `node supabase/montar-funcao.js` e republique a função `jogo` no Supabase.
