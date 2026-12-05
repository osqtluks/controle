# Fases

| # | Módulo | Conteúdo | Estado |
|---|---|---|---|
| 0 | Fundação | Monorepo, core (dinheiro/gramas/descontos/níveis), layout, PWA, CI, login Supabase | ✅ pronto |
| 1 | Produtos e estoque | Nome, categoria, foto, descrição, preço/g, 5 níveis (cheio, metade, chegando ao fim, muito baixo, acabou), observações. Entrada por lote com fornecedor, à vista ou a prazo (gera conta a pagar). Card completo. Barra estilo "vida de jogo". | ✅ pronto (conta a pagar automática entra na fase 4) |
| 2 | Pessoas | Clientes e fornecedores no mesmo cadastro. Ranking de quem mais pegou: mês, bimestre, trimestre, semestre, ano. | ✅ pronto (cards A–Z, conquistas, brinde, indicações com bônus, colaborador/entregador, "Tudo que rolou", ranking por período: gasto, compras ou gramas) |
| 3b | Entregas | Retirada/entrega, frete, confirmação com nota, entregador em haver/pago, pagamento em produto (custo+margem) e crédito. | ✅ pronto |
| 3 | Vendas | Saídas em gramas, 3 tipos de desconto, promoções, baixa automática (FIFO por lote), lucro por venda. | ✅ pronto (+ Desempenho por produto, cancelamento reversível, trocar cliente, venda com data passada, editar data/obs, **corrigir venda** substituindo a antiga com os pagamentos, com Desfazer; brinde; consumo próprio) |
| 4 | Contas | A pagar e a receber. Parcelas fixas ou dinâmicas, baixa de qualquer valor, postergação com histórico e dias postergados. | ✅ pronto (fiado e compras a prazo viram contas sozinhos; parcelas editáveis; data do negócio; editar pessoa/descrição; corrigir pagamento) |
| 5 | Painel | Atrasos em destaque, estoque acabando, faturamento e lucro. Relatório de pendências (vermelho atrasado / laranja próximo / verde normal) com idade da dívida. | ✅ pronto (atrasadas/vencendo, hoje · 7 dias · mês comparando com o período anterior, projeção do mês, me devem/devo, consumo do mês, estoque acabando, entregas e lembretes) |
| 6 | Calendário | Vencimentos + lembretes pessoais no mesmo calendário. | ✅ pronto (contas, entregas, aniversários, previsão de volta, vendas, lembretes com repetição) |
| 7 | Notificações | Push, e-mail, WhatsApp (escolha no app). Lembrete do fim do dia: "fulano já te pagou?". | parcial: push (entregas 10/10 min, lembretes, resumo do fim do dia) via pg_cron → /api/push/disparar; falta e-mail/WhatsApp |
| 8 | Relatórios | Relatórios e previsão de vendas. | ✅ pronto (períodos com comparação, gráficos, rankings de produtos/clientes/fornecedores, projeção do mês, estoque, fluxo 30 dias, idade das dívidas) |
| 9 | Finanças | Entradas/saídas pessoais, saldo, balanço do dia/semana/mês. | ✅ pronto (carteiras, transferências, categorias com orçamento, estorno reversível, corrigir lançamento, **importar extrato Nubank CSV** com abatimento de Pix nas contas e regras aprendidas) |
| 10 | Cultivo | Diário completo (plantas, fases, medições, fotos, calculadoras). | ✅ pronto (plantas/fases, diário com rega/nutrientes/medição/VPD/fotos/colheita, calculadoras VPD/DLI/EC↔PPM/diluição, desenho do espaço com retângulos medidos e mescláveis; colheita não vira estoque) |
| 11 | Tomada | Status da tomada Coibeu Smart (Tuya Cloud). | parcial: módulo pronto; falta você ligar a conta Tuya (chaves do projeto Tuya IoT) |
| 12 | WhatsApp | Envio automático de arquivos com link privado e expirável. | — |

Em todas as tabelas: ordenação completa (maior/menor valor, mais/menos atrasado, quem deve mais/menos).

## Extras já entregues (fora das fases originais)
- **Promoções e cupons** (editar cupom; código travado depois de usado).
- **Consumo próprio**: tirar do estoque pelo custo real (FIFO), com Desfazer.
- **Corrigir entrada de estoque**: valor pago/data de lote à vista; recalcula custo de vendas e consumo.
- **Sessões de teste**: ambientes limpos e isolados (conta à parte) escolhidos no topo; apagar sessão leva tudo dela.
- **Segurança**: RLS por dono em tudo, referências checadas por dono, cabeçalhos (CSP, sem iframe, HSTS, nosniff).
- **Backup** em JSON com lembrete semanal no Painel.

## O que falta (depende de você)
- **Tomada**: criar o projeto na Tuya IoT e colar as chaves em Tomadas.
- **E-mail/WhatsApp** (fase 7 e 12): precisa de um provedor (ex.: Resend para e-mail; API oficial do WhatsApp Business ou Z-API) e das chaves.
