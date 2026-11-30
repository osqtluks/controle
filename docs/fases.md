# Fases

| # | Módulo | Conteúdo | Estado |
|---|---|---|---|
| 0 | Fundação | Monorepo, core (dinheiro/gramas/descontos/níveis), layout, PWA, CI, login Supabase | ✅ pronto |
| 1 | Produtos e estoque | Nome, categoria, foto, descrição, preço/g, 5 níveis (cheio, metade, chegando ao fim, muito baixo, acabou), observações. Entrada por lote com fornecedor, à vista ou a prazo (gera conta a pagar). Card completo. Barra estilo "vida de jogo". | ✅ pronto (conta a pagar automática entra na fase 4) |
| 2 | Pessoas | Clientes e fornecedores no mesmo cadastro. Ranking de quem mais pegou: mês, bimestre, trimestre, semestre, ano. | ✅ pronto (cards A–Z, conquistas, brinde, indicações com bônus, colaborador/entregador, "Tudo que rolou"; falta: rankings por período) |
| 3b | Entregas | Retirada/entrega, frete, confirmação com nota, entregador em haver/pago, pagamento em produto (custo+margem) e crédito. | ✅ pronto |
| 3 | Vendas | Saídas em gramas, 3 tipos de desconto, promoções, baixa automática (FIFO por lote), lucro por venda. | ✅ pronto (+ Desempenho por produto, cancelamento reversível) |
| 4 | Contas | A pagar e a receber. Parcelas fixas ou dinâmicas, baixa de qualquer valor, postergação com histórico e dias postergados. | ✅ pronto (fiado e compras a prazo viram contas sozinhos) |
| 5 | Painel | Atrasos em destaque, estoque acabando, faturamento e lucro. Relatório de pendências (vermelho atrasado / laranja próximo / verde normal) com idade da dívida. | parcial: atrasos no Painel e pendências coloridas em Contas |
| 6 | Calendário | Vencimentos + lembretes pessoais no mesmo calendário. | ✅ pronto (contas, entregas, aniversários, previsão de volta, vendas, lembretes com repetição) |
| 7 | Notificações | Push, e-mail, WhatsApp (escolha no app). Lembrete do fim do dia: "fulano já te pagou?". | parcial: push (entregas 10/10 min, lembretes, resumo do fim do dia) via pg_cron → /api/push/disparar; falta e-mail/WhatsApp |
| 8 | Relatórios | Relatórios e previsão de vendas. | ✅ pronto (períodos com comparação, gráficos, rankings de produtos/clientes/fornecedores, projeção do mês, estoque, fluxo 30 dias, idade das dívidas) |
| 9 | Finanças | Entradas/saídas pessoais, saldo, balanço do dia/semana/mês. | ✅ pronto (carteiras, transferências, categorias com orçamento, estorno reversível) |
| 10 | Cultivo | Diário completo (plantas, fases, medições, fotos, calculadoras). | ✅ pronto (plantas/fases, diário com rega/nutrientes/medição/VPD/fotos/colheita, calculadoras VPD/DLI/EC↔PPM/diluição, desenho do espaço com retângulos medidos e mescláveis; colheita não vira estoque) |
| 11 | Tomada | Status da tomada Coibeu Smart (a investigar: Tuya/Matter). | — |
| 12 | WhatsApp | Envio automático de arquivos com link privado e expirável. | — |

Em todas as tabelas: ordenação completa (maior/menor valor, mais/menos atrasado, quem deve mais/menos).
