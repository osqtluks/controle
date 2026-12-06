# O Controle comparado aos grandes ERPs e ao WhatsApp Web

*07/12/2026. Baseado em `reports/Evolução dos grandes ERPs.md`, na linha do tempo do WhatsApp Web levantada em 06/12 e no código atual (63 migrations, 20 módulos).*

## Resumo

O relatório diz que o núcleo dos ERPs é "um registro único, gravado na hora, nunca apagado, somado sempre a partir da origem". **O Controle já cumpre quase tudo isso.** Faltam três peças do ciclo contábil:

1. **Fechar o mês**: travar o passado depois de conferido.
2. **Saber de onde veio cada lançamento**: cada movimento de dinheiro deve apontar para a venda, a conta ou o ajuste que o gerou.
3. **Conferir o que é contado**: o estoque do sistema bate com a balança? O saldo da carteira bate com o banco?

Do WhatsApp Web, o que serve é o que deixou o app usável em qualquer aparelho: busca, funcionar sem internet, gestão de aparelhos, filtros e o próprio **WhatsApp integrado** como canal para falar com o cliente.

---

## 1. Comparação item por item

### 1.1 Os princípios dos ERPs

| Princípio (relatório) | Como os ERPs fazem | No Controle hoje | Situação |
|---|---|---|---|
| Uma só fonte de dados | SAP Universal Journal, Dataverse, banco único do Odoo | Clientes, indicações e conquistas calculados das vendas (`@ct/core/clientes`) | ✅ já tem |
| Valores exatos | Prática contábil | Centavos e centigramas inteiros | ✅ já tem |
| Lançamento que não se apaga | Documento de estorno | Finanças e histórico de dívidas só recebem registros novos; estorno reversível | ✅ já tem |
| Estoque corrigido por movimento | Mesmo princípio | `ajustar_lote` / `ajustar_estoque` | ✅ já tem |
| Regra fixa de custo do estoque | Caso Lidl (€ 500 mi perdidos) | FIFO por lote; lucro = recebido − custo real | ✅ já tem |
| Registro de quem mudou o quê | Histórico de alterações | Tabela `historico` + Exclusões com Desfazer | ✅ já tem |
| Totais calculados, não guardados | S/4HANA, tese de Plattner | Visões `lotes_saldo`, `contas_saldo`, `parcelas_saldo`, `produtos_estoque`, `entregadores_saldo`, `produtos_desempenho` | ✅ já tem (conferido nas migrations) |
| Núcleo estável + extensões | One Version, Business Central | `packages/core` puro e testado; módulos não importam telas uns dos outros | ✅ já tem |
| Ambiente de teste separado | Sandbox da Oracle (testa 2 semanas antes) | Sessões de teste isoladas | ✅ já tem |
| Documentos ligados em cadeia | Pedido → entrega → fatura → pagamento | Contas sim (`conta_eventos`, parcela mais antiga primeiro). **`fin_lancamentos` não tem coluna de origem**: o lançamento não sabe se veio de uma venda, de uma conta ou de um extrato | 🟡 parcial |
| Venda que mexe em tudo de uma vez | SAP R/3: a venda baixa o estoque e lança na contabilidade | A venda baixa o estoque e cria a conta (fiado), mas o dinheiro recebido **não cai sozinho numa carteira** de Finanças | 🟡 parcial |
| Fechamento de período | Todos os ERPs | Não existe; dá para lançar com data antiga e mudar um mês já analisado | ❌ falta |
| Conferência física (inventário) | Contagem cíclica | Só ajuste avulso; não há uma "rodada de contagem" com diferença registrada | ❌ falta |
| Sugestão de compra (MRP) | Ponto de pedido, giro, previsão | Níveis de estoque e "acabando" no Painel; não sugere quanto nem quando comprar | 🟡 parcial |
| IA que prepara e você aprova | Sales Order Agent, agentes Oracle | Importação Nubank com regras aprendidas (sem IA) | 🟡 base pronta |
| Plano de novidades publicado | Plano de lançamentos da Microsoft | `docs/fases.md` (interno) | ✅ suficiente |

### 1.2 O que veio do WhatsApp Web

| Recurso do WhatsApp | No Controle hoje | Situação |
|---|---|---|
| Entrar com QR / aparelho de confiança | Segurança: QR no PC, celular com senha rápida | ✅ já tem |
| Lista de aparelhos com último uso e desconectar | A conferir na tela de Segurança | ❓ a conferir |
| Sair sozinho depois de X dias sem uso | Não encontrado | ❌ falta |
| Bloqueio de tela por inatividade | Não encontrado | ❌ falta |
| Trancar conversas / código secreto | Modo pânico + disfarce (vai além) | ✅ já tem |
| Funcionar sem o celular / sem internet | `sw.js` só cuida de push | ❌ falta |
| Busca global e por data | Só na tela de nova venda | ❌ falta |
| Atalhos de teclado | Atalhos discretos do pânico; não há atalhos de navegação | 🟡 parcial |
| Filtros, listas personalizadas, favoritos | Ordenação completa em todas as tabelas; filtros não são salvos | 🟡 parcial |
| Central de mídia | Fotos espalhadas (produto, cultivo, menu) | ❌ falta |
| Visualização única / link que expira | Fase 12 já prevê link expirável | 📋 planejado |
| Editar com selo "editada" e desfazer apagar | Histórico + Desfazer | ✅ já tem |
| Notificações | Push com pg_cron | ✅ já tem |
| Temas | Aparência nos Ajustes | ✅ já tem |
| Canal "Novidades do WhatsApp" | Não existe | ❌ falta (pequeno) |

---

## 2. Novas fases propostas

Numeradas depois da 12. **Nada disso está aprovado**: as respostas do questionário (seção 3) decidem o que entra e em que ordem.

| # | Fase | De onde vem | O que entrega | Tamanho |
|---|---|---|---|---|
| 12 (ampliada) | **WhatsApp integrado** | Fase 12 + WhatsApp | Envio de cobrança do fiado, recibo da venda, menu com link que expira, aviso de entrega saindo; depois, receber pedido pelo WhatsApp e virar rascunho de venda | G |
| 13 | **Fechamento do mês** | ERPs (lição 2) | Botão "Fechar novembro": antes, confere o estoque e o saldo de cada carteira; depois, trava no banco qualquer registro com data até o fim do mês. Correções caem no mês aberto como estorno ou ajuste | M |
| 14 | **De onde veio este número** | ERPs (lição 3) | Coluna de origem em `fin_lancamentos` (venda, conta, extrato, ajuste); venda recebida cai sozinha na carteira escolhida; link "ver origem" em todo lançamento | M |
| 15 | **Contagem de estoque** | ERPs (contagem cíclica) | Rodada de contagem: pesa, digita, o sistema mostra a diferença e lança um ajuste com motivo ("quebra", "erro de balança"). Histórico das diferenças por produto | P |
| 16 | **Sugestão de compra** | MRP (1964) | Giro por produto, "acaba em X dias", quanto comprar para N semanas, alerta antes do nível baixo; liga com o fornecedor do último lote | M |
| 17 | **Busca global e atalhos** | WhatsApp (busca, atalhos) | Ctrl+K / botão no celular: acha pessoa, produto, venda, conta, lembrete; filtros por data; atalhos N (venda), C (conta), / (busca) | P |
| 18 | **Funcionar sem internet** | WhatsApp (multi-dispositivo) | Vendas, entregas e lembretes registrados sem sinal, numa fila no aparelho, enviados quando a internet voltar, sem duplicar | G |
| 19 | **Aparelhos e bloqueio** | WhatsApp (aparelhos conectados, bloqueio) | Lista com último uso e desconectar; saída sozinha depois de X dias; bloqueio por inatividade com a senha rápida; "desconectar todos" ligado ao pânico | P |
| 20 | **Filtros salvos, favoritos e central de mídia** | WhatsApp (filtros, listas, central de mídia) | Filtros nomeados em Vendas/Contas/Pessoas; fixar no topo; uma tela com todas as imagens do sistema por módulo e data | M |
| 21 | **Assistente que propõe** | ERPs (lição 6) + WhatsApp | Lê um extrato, uma foto de comprovante ou uma mensagem de pedido e **propõe** o lançamento ou a venda; você aprova; passa pelas mesmas regras de estorno, histórico e Desfazer | G |
| 22 | **Novidades do Controle** | WhatsApp (conversa oficial) + Microsoft (plano publicado) | Tela de novidades gerada a partir do `fases.md` e dos commits; um aviso no Painel quando sai algo novo | P |

P = pequeno (1 sessão), M = médio (2–3), G = grande (várias, em partes).

**Ordem sugerida, se você concordar com tudo:** 13 → 14 → 17 → 19 → 15 → 12 → 16 → 18 → 20 → 21 → 22.

O relatório diz que **"o próximo passo natural não é adicionar módulos, é fechar o ciclo contábil"**, por isso 13 e 14 vêm primeiro. A 17 e a 19 são baratas e se sentem todo dia. O WhatsApp depende de um provedor pago, então entra quando você decidir qual. A 18 (sem internet) é a mais trabalhosa e só compensa se a rua sem sinal for um problema real.

---

## 3. Questionário

Responda só o que quiser; o que ficar em branco eu decido pelo mais simples e aviso. Dá para responder como "3.4: b".

### 3.1 Prioridade geral
1. Das fases 12 a 22, quais são **indispensáveis**, quais são **bom ter** e quais **descartar**?
2. Você prefere **firmar o que já existe** (fechamento, origem, contagem) ou **ganhar recursos novos** (WhatsApp, busca, sem internet) primeiro?
3. Tem alguma dor de hoje que não aparece em lugar nenhum desta lista?

### 3.2 Fechamento do mês (fase 13)
4. Você já usou um relatório de um mês e depois o número mudou porque você lançou algo com data antiga? Com que frequência?
5. Fechar o mês deve ser **manual** (você aperta o botão) ou **automático** (por exemplo, todo dia 5 fecha o mês anterior)?
6. Depois de fechado: **nunca mais abre** ou pode **reabrir com senha**, deixando registro de que reabriu?
7. Na conferência antes de fechar, quer pesar o estoque todo, só os produtos com movimento, ou pular a pesagem?
8. Quer conferir o saldo de cada carteira contra o banco (Nubank) no fechamento?
9. Corrigir uma venda de um mês fechado: o estorno cai no **mês aberto** (padrão dos ERPs) ou você prefere ser **impedido** de corrigir?

### 3.3 De onde veio cada número (fase 14)
10. Hoje, quando você recebe uma venda (Pix ou dinheiro), você também lança isso em Finanças, ou Finanças é só a vida pessoal?
11. Quer que a **venda recebida caia sozinha numa carteira** ("Caixa do negócio", "Nubank")? Uma carteira fixa ou escolhida na hora?
12. E o pagamento de uma conta a pagar (fornecedor), também deve sair sozinho de uma carteira?
13. Com o modo pânico ligado, o lançamento automático de uma venda deve **sumir de Finanças** como as contas de negócio?
14. Vale juntar o negócio e o pessoal num **balanço único**, ou mantê-los sempre separados?

### 3.4 Contagem de estoque (fase 15)
15. De quanto em quanto tempo você pesa o estoque de verdade?
16. Quando a balança e o sistema não batem, qual costuma ser o motivo (quebra, umidade, erro de digitação, consumo não lançado)? Quer esses motivos como opções fixas?
17. Quer ver a **perda acumulada em R$** por produto e por mês?

### 3.5 Sugestão de compra (fase 16)
18. Você compra de **poucos fornecedores fixos** ou varia muito?
19. Quanto tempo leva da decisão de comprar até a mercadoria chegar? Muda por fornecedor?
20. O alerta deve sair com antecedência fixa (por exemplo, 7 dias antes de acabar) ou pelo tempo de entrega de cada fornecedor?
21. A sugestão deve considerar dinheiro em caixa ("não sugerir comprar se você não tem saldo")?

### 3.6 WhatsApp integrado (fase 12)
22. O que você mais quer mandar pelo WhatsApp? Ordene: (a) cobrança do fiado, (b) recibo da venda, (c) menu do dia/semana, (d) aviso "entrega saindo", (e) aniversário com cupom, (f) promoção para um grupo de clientes.
23. As mensagens devem ser **enviadas sozinhas** ou o sistema **prepara e você confirma** (abre o WhatsApp com o texto pronto)?
24. **Provedor**:
    - (a) **sem provedor**: botão que abre o WhatsApp com o texto pronto (grátis, sem risco, você aperta enviar);
    - (b) **API oficial do WhatsApp Business (Meta)**: envio automático, cobrado por conversa, exige número comercial e modelos aprovados;
    - (c) **serviço não oficial** (Z-API e parecidos): mais fácil, mas o número **pode ser banido**, e o WhatsApp avisa sobre clientes não oficiais desde set/2026.
25. O número que vai enviar é o seu pessoal ou um segundo número só do negócio?
26. Com o modo pânico, o histórico de mensagens enviadas deve sumir junto?
27. Quer **receber** mensagens (pedido do cliente vira rascunho de venda)? Isso exige a API oficial (b).
28. O menu compartilhado deve expirar depois de quanto tempo? Ou depois de aberto uma vez?
29. Cobrança: quantos dias de atraso antes do primeiro lembrete? Quantos lembretes no máximo? Qual tom (amigável, direto)?

### 3.7 Busca e atalhos (fase 17)
30. O que você mais procura hoje e demora para achar?
31. No celular: busca no topo da tela, botão flutuante ou dentro do menu?
32. Quer atalhos de teclado no PC? Quais ações mais usa?

### 3.8 Sem internet (fase 18)
33. Você já ficou sem conseguir registrar uma venda ou entrega por falta de sinal? Com que frequência?
34. Sem internet, basta **registrar venda e entrega**, ou precisa também **consultar** estoque, fiado e contas?
35. Se o mesmo lote for vendido em dois aparelhos sem internet ao mesmo tempo: aceitar e mostrar o estoque negativo para você corrigir, ou travar a venda sem internet quando o estoque estiver baixo?

### 3.9 Aparelhos e bloqueio (fase 19)
36. Quantos aparelhos você usa no Controle (PC, celular, outro)?
37. Bloqueio por inatividade: depois de quantos minutos no PC? E no celular?
38. Saída automática de um aparelho parado: 7, 14 ou 30 dias?
39. O pânico deve **desconectar todos os outros aparelhos** na hora?

### 3.10 Organização (fase 20)
40. Quais filtros você refaz toda vez? (exemplos: "fiado acima de R$ 100", "clientes sumidos há 30 dias", "entregas de hoje")
41. O que gostaria de **fixar no topo**: clientes, produtos, contas?
42. Uma central com todas as fotos (produtos, cultivo, menu, comprovantes) seria útil, ou cada foto fica bem no seu lugar?

### 3.11 Assistente que propõe (fase 21)
43. Quer usar IA no Controle? Se sim, onde ajudaria mais: (a) ler extratos de outros bancos além do Nubank, (b) ler foto de comprovante Pix, (c) transformar uma mensagem de pedido em venda, (d) responder perguntas ("quanto vendi de X em novembro?").
44. Aceita pagar uma API de IA (alguns reais por mês) para isso?
45. A IA deve **só propor** (você aprova sempre) ou pode **gravar sozinha** coisas pequenas, como categorizar um lançamento?

### 3.12 Outras ideias dos ERPs (sem fase ainda)
46. **Orçamento de vendas**: meta mensal de faturamento ou de gramas, com barra de progresso no Painel?
47. **Centro de custo**: separar despesas por atividade (vendas, cultivo, pessoal) para ver o lucro real de cada uma?
48. **Recibo em PDF** para o cliente, com o mesmo visual do menu?
49. **Preço de custo de reposição**: mostrar o lucro também pelo preço da próxima compra, não só pelo custo do lote?
50. **Notas fiscais / Reforma Tributária**: isso se aplica a você? (Se não, fica de fora de vez.)
51. **Fornecedores**: avaliar fornecedor (preço por grama ao longo do tempo, atrasos, qualidade)?
52. **Cultivo → estoque**: hoje a colheita não vira estoque (decisão sua). Continua assim?
53. **Painel de saúde do sistema**: uma tela que roda checagens ("a soma dos lotes bate com o estoque?", "existe venda sem baixa?") e mostra verde ou vermelho?

---

## 4. Cuidados que o relatório ensina

- **Mudança grande entra aos poucos e fora do pico.** Testar cada fase numa sessão de teste antes da conta real e não trocar regra de custo ou estoque na semana de mais vendas.
- **A queda de produtividade logo depois de uma mudança é normal.** Não é sinal de erro.
- **A IA nunca grava fora das regras** (estorno, histórico, Desfazer). Ela propõe; a regra decide.
- **Cada aparelho a mais é uma porta a mais.** O WhatsApp e o "sem internet" aumentam o que precisa ser protegido no pânico, e isso tem de ser pensado em cada fase.
