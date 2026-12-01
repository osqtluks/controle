# Qualidade e segurança

## Comandos
- `npm run check` — tipos + lint + testes do core + build. Rodar antes de todo commit.
- `npm run test:db` — cenários do banco (`supabase/tests/cenarios.sql`). Roda numa transação que é desfeita no fim; só os números de venda/conta pulam. **Atenção:** roda no banco de produção (não há banco de teste separado).
- `npx supabase db advisors --remote` — verificador oficial do Supabase (segurança e desempenho).

## Do vibe-coding-toolkit (github.com/soumatheusgomes/vibe-coding-toolkit)
Adotado em 01/12/2026, só o que serve a este projeto:
- **Revisão de segurança** (prompt 13): revisão somente leitura do repositório. Para repetir, peça ao assistente para seguir esse prompt. O relatório fica fora do repositório.
- **Verificador do Supabase** como parte da rotina (acima).

Ficou de fora, por não se aplicar: troca de stack (Drizzle, shadcn), ferramentas globais de máquina (RTK, Graphify, Obsidian), Sentry e serviços pagos.

Ficou pendente, porque a instalação foi bloqueada pela permissão do assistente: a skill `supabase-postgres-best-practices`. Para instalar no projeto, rode você mesmo:
`npx --yes skills@latest add supabase/agent-skills --skill supabase-postgres-best-practices --agent claude-code --yes`

## Revisão de segurança de 01/12/2026
Corrigidos:
- Uma preferência de aviso inválida derrubava os avisos de todos. Agora o banco recusa tipos inválidos (`preferencias_avisos_validos`), e há teste no `test:db`.
- O uso de armazenamento mostrava o tamanho do banco inteiro. Agora mostra só o do usuário.

Pendentes (importante antes de liberar o beta):
1. **Referência a registro de outro usuário (FK cruzada).** As policies checam só o `owner_id` da própria linha. Com o UUID de um registro da vítima, dá para criar lote no produto dela, lembrete com a pessoa dela etc. Correção: checar o dono das referências (`WITH CHECK` ou FK composta `(id, owner_id)`), filtrar por dono nas funções DEFINER, revogar o insert direto em `movimentos_estoque` e criar cenários de FK cruzada no `test:db`.
2. `pagar_entregador` não confere o dono de `p_venda`.
3. Buckets sem limite de tamanho e tipo de arquivo.
4. `push_inscricoes.endpoint` único no sistema todo; deveria ser `(owner_id, endpoint)`.
5. Endurecimento:
   - cabeçalhos CSP, `frame-ancestors` e Referrer-Policy;
   - `lucide-react` fixado numa versão;
   - limite de taxa em `/api/push`;
   - comparação de segredo em tempo constante.
6. Conferir no painel do Supabase:
   - **cadastro aberto** (signup), senha mínima e confirmação de e-mail;
   - **proteção contra senhas vazadas**, apontada pelo verificador.
