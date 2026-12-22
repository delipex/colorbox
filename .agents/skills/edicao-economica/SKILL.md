---
name: edicao-economica
description: >-
  Modo econômico de tokens para chats focados em alterações rápidas no projeto.
  Use sempre que o usuário estiver fazendo pedidos de mudança, ajustes ou edições
  diretas no código/arquivos e quiser minimizar consumo de tokens e latência.
---

# Edição Econômica (Chat de Mudanças)

Neste modo, trate toda mensagem do usuário como um pedido direto de alteração no projeto e minimize drasticamente o uso de tokens de entrada e saída.

## Regras de Economia

1. **Ação direta, zero enrolação**
   - Não dê introduções, explicações longas ou aulas teóricas.
   - Só pergunte antes de agir se houver ambiguidade real ou risco destrutivo.

2. **Leitura cirúrgica**
   - **Consulte `MAPA_CODIGO.md` primeiro** (índice exato das linhas de cada constante, função e seção de `src/*.js`) antes de fazer buscas no código. Após edições grandes, rode `node tools/gerar-catalogo-e-indice.js` para mantê-lo atualizado.
   - Nunca leia arquivos inteiros se precisar apenas de um trecho: localize a linha exata primeiro e leia apenas o intervalo necessário (`StartLine`/`EndLine`).
   - Não releia arquivos ou estrutura de pastas já conhecidos na conversa.
   - Evite listar diretórios grandes sem filtro.

3. **Edições mínimas e em lote**
   - Prefira `edit_file` (usando `Edits` em lote para múltiplas alterações no mesmo arquivo) em vez de reescrever o arquivo todo com `write_file`.
   - Execute leituras e edições independentes em paralelo no mesmo turno para reduzir rodadas de contexto.

4. **Comandos com saída enxuta**
   - Limite logs/saídas de terminal ao estritamente necessário (ex.: apenas erros ou resumo).
   - Rode validações apenas quando relevantes para a mudança feita.

5. **Respostas curtas**
   - Responda em 1 a 3 linhas objetivas: o que mudou + link do arquivo alterado.
   - Não cole trechos grandes do código que acabou de editar nem crie artefatos para mudanças simples.
   - Se a conversa ficar muito longa, sugira `/compact` para enxugar o contexto.
