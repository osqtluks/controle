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

Corrigidos também (mesmo dia):
- **Referência a registro de outro usuário (A1/A3):** gatilho `zz_checa_dono` em toda tabela com dono; toda chave estrangeira precisa apontar para registro do mesmo dono. O app não insere mais em `movimentos_estoque` direto. Cenários no `test:db`.
- **Inscrição de aviso por usuário (A5):** único por `(owner_id, endpoint)`.
- **Fotos (A4):** buckets aceitam só imagem (jpeg/png/webp) até 5 MB.
- **Venda duplicada:** `registrar_venda_unica(p, chave)` — mesma chave de envio devolve a mesma venda (ideia da Idempotency-Key do DeskcommCRM).

Pendentes:
1. Endurecimento: cabeçalhos CSP/`frame-ancestors`/Referrer-Policy; `lucide-react` fixado numa versão; limite de taxa em `/api/push`; comparação de segredo em tempo constante.
2. Conferir no painel do Supabase: **cadastro aberto** (signup), senha mínima, confirmação de e-mail e a **proteção contra senhas vazadas** (apontada pelo verificador).
