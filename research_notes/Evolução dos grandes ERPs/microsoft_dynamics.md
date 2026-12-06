# Evolução dos ERPs da Microsoft: de Navision/Axapta/Great Plains ao Dynamics 365 com Copilot e agentes (até dez/2026)

> Notas de pesquisa (atualizadas em 06/12/2026). Cada fato tem URL. Itens marcados **[NÃO CONFIRMADO]** vêm de conhecimento geral e não foram verificados por fonte nesta rodada; o redator deve tratá-los com cautela ou omitir.

---

## 1. O que a Navision trouxe para as PMEs nos anos 1980–90 (PC Plus, Navigator, Navision Financials, C/AL)?

### Takeaway
A Navision (PC&C A/S, Dinamarca, 1983) saiu de uma contabilidade em DOS para pequenos escritórios (PC Plus, 1984), passou para um ERP multiusuário em modo texto (Navigator, ~1987–1990) e lançou em 1995 o Navision Financials, um dos primeiros ERPs para PME nativos de Windows 95. A grande vantagem para PMEs era um sistema barato, vendido por parceiros e que o próprio parceiro podia personalizar a fundo (o que depois virou a linguagem C/AL).

### Cited Findings
- Empresa fundada em 1983 na Dinamarca como PC&C A/S; o PC Plus foi lançado em 1984 na Dinamarca e na Noruega. Contabilidade em modo texto (MS-DOS) para o mercado SOHO (pequeno escritório e home office). Algumas fontes dão 1985 para o lançamento. — [Microsoft TechNet Wiki: MS Dynamics NAV (PC Plus)](https://learn.microsoft.com/en-us/archive/technet-wiki/20120.ms-dynamics-nav-pc-plus); [Packt: A brief history of NAV](https://packtpub.com/en-jp/product/programming-microsoft-dynamics-nav-2015-9781784394202/chapter/preface-pref/section/a-brief-history-of-nav-preflvl1sec02)
- Navigator multiusuário e o novo nome corporativo Navision: as fontes divergem (1987 em uma, "três anos após 1984" em outra). O Navigator V3 saiu em 1990, ainda em modo texto, embora muito sofisticado. — [TechNet Wiki: MS Dynamics Navigator](https://learn.microsoft.com/en-us/archive/technet-wiki/20121.ms-dynamics-navigator); [Packt (Building ERP Solutions with Dynamics NAV)](https://packtpub.com/en-fi/product/building-erp-solutions-with-microsoft-dynamics-nav-9781787123083/chapter/1-introduction-to-microsoft-dynamics-nav-architectures-1/section/microsoft-dynamics-nav-history-ch01lvl1sec03)
- Primeiro protótipo do Navision Financials para Windows mostrado em 1992; a versão 1.0 saiu em 1995, feita para Windows 95, com o selo "Made for Windows 95". — [TechNet Wiki: Navision Financials](https://learn.microsoft.com/ko-kr/archive/technet-wiki/20122.ms-dynamics-navision-financials); [Packt: Navision Financials for Windows](https://packtpub.com/en-eg/product/programming-microsoft-dynamics-365-business-central-sixth-edition-9781789137798/chapter/preface-pref/section/navision-financials-for-windows-preflvl1sec06)
- Em 2000 a Navision Software A/S se fundiu com a Damgaard A/S, sua principal concorrente dinamarquesa, formando a NavisionDamgaard (depois Navision A/S). — [Packt: Growth and mergers](https://www.packtpub.com/en-ee/product/programming-microsoft-dynamics-365-business-central-sixth-edition-pref-9781789137798/chapter/preface/growth-and-mergers)

### Inferences
- ANTES x DEPOIS para uma PME nos anos 1990: antes havia contabilidade em DOS, monousuário ou em modo texto, ou um sistema sob medida caro. Depois veio um pacote gráfico no Windows, multiusuário, que um revendedor local adaptava ao negócio. Esse modelo de canal de parceiros mais personalização em C/AL é o DNA do NAV e do Business Central.

### Gaps
- Não achei fonte primária para a origem da C/AL, para a data em que surgiu (era Navigator ou Financials) nem para números de clientes da Navision nos anos 1990. **[NÃO CONFIRMADO]** A C/AL e o C/SIDE, ambiente de desenvolvimento integrado ao produto, costumam ser associados ao Navision Financials.
- Não verifiquei com imprensa dinamarquesa (por exemplo Computerworld DK ou Børsen).

---

## 2. Axapta (Damgaard, 1998), Great Plains e Solomon, e as aquisições da Microsoft (2001–2002)

### Takeaway
O Axapta foi criado pelos irmãos Damgaard e saiu em março de 1998, já com suporte a SQL Server e Oracle. No Axapta 2.1 SP3 ganhou o AOS, apresentado como o primeiro ERP totalmente de três camadas do mercado. A Microsoft entrou no ERP comprando a Great Plains (abril de 2001, cerca de US$ 1,1 bi em ações) e depois a Navision (julho de 2002, cerca de US$ 1,45 bi no fechamento).

### Cited Findings
- Os irmãos Erik e Preben Damgaard começaram a desenvolver em 1983, em Copenhague. A IBM comprou 50% da Damgaard entre 1994 e 1996, e o produto chegou aos EUA. — [TechNet Wiki: Dynamics AX Milestones](https://learn.microsoft.com/en-us/archive/technet-wiki/5812.dynamics-ax-milestones)
- Linha do tempo de versões, toda pela mesma fonte ([TechNet Wiki: Dynamics AX Milestones](https://learn.microsoft.com/en-us/archive/technet-wiki/5812.dynamics-ax-milestones)):
  - Axapta 1.0, março de 1998 (EUA e Dinamarca): SQL Server e Oracle; finanças, comércio, estoque, logística e produção.
  - Axapta 1.5, novembro de 1998: outros países da Europa.
  - Axapta 2.0, julho de 1999: Projetos, WMS e um primeiro Axapta Object Server.
  - Axapta 2.1, janeiro de 2000: portal Customer Self-Service. No SP3 veio o AOS, "first fully three-tier ERP-system in the market" (afirmação do próprio texto, não verificada de forma independente).
  - Axapta 2.5, dezembro de 2000.
  - Market Pack, outubro de 2001: CRM, Commerce Gateway e Product Builder.
  - Depois vieram Axapta 3.0, AX 4.0 (a primeira versão construída pela Microsoft, com AOS como serviço Windows, .NET Business Connector e Unicode), AX 2009 (UI baseada em papéis e UTC) e AX 2012 (verticais de varejo e setor público).
- Microsoft concluiu a compra da Great Plains Software em 5 de abril de 2001, por cerca de US$ 1,1 bi em ações (1,1 ação Microsoft por ação Great Plains). O anúncio foi em dezembro de 2000. Mais de 2.000 funcionários vieram junto, e a Microsoft a chamou de sua maior aquisição em número de pessoas. — [Microsoft News 05/04/2001](https://news.microsoft.com/2001/04/05/microsoft-completes-acquisition-of-great-plains/); [Microsoft 10-K 2001](https://www.microsoft.com/investor/reports/ar01/low/form_10-k/notes_operational.htm)
- Navision: anúncio em 7 de maio de 2002, avaliado em cerca de US$ 1,3 bi (oferta de 300 DKK por ação). Na conclusão, em 11 de julho de 2002, o valor ficou em cerca de US$ 1,45 bi, ou 10,97 bi DKK, em ações e dinheiro. — [Microsoft News 07/05/2002](https://news.microsoft.com/2002/05/07/microsoft-to-acquire-navision/); [Microsoft News 11/07/2002](https://news.microsoft.com/2002/07/11/microsoft-acquires-navision/)
- Nota: o número "US$ 1,33 bi" que circula não aparece nas fontes primárias. Use "≈US$ 1,3 bi anunciado / ≈US$ 1,45 bi no fechamento".

### Inferences
- ANTES x DEPOIS: antes das aquisições, a Microsoft vendia só plataforma (Windows, SQL Server) para ERPs de terceiros. Depois de 2001–2002 passou a ter quatro ERPs concorrentes entre si: GP, NAV, AX e SL. Isso gerou anos de dúvida sobre consolidação, que é o próximo marco.

### Gaps
- Solomon: **[NÃO CONFIRMADO]** A Great Plains comprou a Solomon Software em 2000, e o produto entrou na Microsoft junto com a Great Plains (depois virou Dynamics SL). Não busquei fonte nesta rodada.
- **[NÃO CONFIRMADO]** Fim de vida do GP e do SL: Microsoft anunciou o fim de novas vendas do GP em 2025 e do SL em 2024, com suporte do GP até cerca de 2029. Verificar no Lifecycle da Microsoft.

---

## 3. Marca Microsoft Dynamics (2005) e o "Project Green"

### Takeaway
Em 6 de setembro de 2005 a Microsoft trocou a marca "Microsoft Business Solutions" por "Microsoft Dynamics" (AX, NAV, GP, SL e CRM). O plano original, o Project Green, era fundir tudo em uma única base de código. Em 2007 a Microsoft abandonou essa convergência, e as quatro linhas de ERP continuaram separadas por mais de uma década.

### Cited Findings
- Marca Dynamics anunciada em 6 de setembro de 2005, no primeiro Business Summit para empresas de médio porte. Axapta virou Dynamics AX, Navision virou Dynamics NAV, Great Plains virou Dynamics GP e Microsoft CRM virou Dynamics CRM. — [Microsoft News 06/09/2005](https://news.microsoft.com/2005/09/06/microsoft-introduces-microsoft-dynamics-brand/)
- O Project Green começou em 2003 com a meta de base de código única. Em março de 2007, a eWeek informou que a convergência para base única deixou de ser o objetivo. — [eWeek: Project Green is Dead](https://www.eweek.com/enterprise-apps/project-green-is-dead-151-for-the-foreseeable-future-at-least/); [RCPmag 07/09/2005](https://rcpmag.com/Articles/2005/09/07/Project-Green-Renamed-Microsoft-Dynamics.aspx)
- AX 4.0 foi a primeira versão construída pela Microsoft, com integração ao .NET. — [TechNet Wiki: Dynamics AX Milestones](https://learn.microsoft.com/en-us/archive/technet-wiki/5812.dynamics-ax-milestones)

### Inferences
- ANTES x DEPOIS: mudou a marca, mas pouco mudou na prática. Os clientes continuaram em instalações on-premises separadas, cada uma com seu ciclo de upgrade. A convergência real só veio na nuvem (2016–2018), com duas linhas (F&O e Business Central) e o Dataverse como camada comum.

### Gaps
- Não confirmei as datas exatas de lançamento do AX 4.0 (**[NÃO CONFIRMADO]** ~2006), do AX 2012 (**[NÃO CONFIRMADO]** agosto de 2011) e do AX 2012 R3 (**[NÃO CONFIRMADO]** 2014).

---

## 4. AX 2012 e o problema que o "One Version" resolveu

### Takeaway
No modelo AX on-premises, cada cliente ficava com uma combinação própria de versão, hotfixes e customizações, e adotar novidades exigia projetos de upgrade caros. O One Version (anunciado em 2018, em escala a partir de abril de 2019) obrigou todos a rodar a mesma versão na nuvem, com atualizações de serviço contínuas e compatíveis com as extensões.

### Cited Findings
- Problema descrito pela própria Microsoft: os clientes "could not adapt new capabilities without expensive, disruptive upgrade projects" e havia "a landscape of almost every customer running a different combination of software versions and hot fixes". O post também cita "thousands of updates" já feitos em ambientes de clientes durante a adoção inicial. — [Microsoft Dynamics 365 blog, 08/04/2019](https://www.microsoft.com/en-us/dynamics-365/blog/bdm/2019/04/08/one-version-continuous-innovation-for-dynamics-365-finance-operations)
- Microsoft anunciou a nova cadência em 2018. O modelo One Version começou na atualização de abril de 2019, e a documentação cobre a versão 8.1 (outubro de 2018) em diante. — [Microsoft Learn: One Version service updates overview](https://learn.microsoft.com/fr-be/dynamics365/fin-ops-core/dev-itpro/lifecycle-services/oneversion-overview); [Microsoft Learn: release notes abril/2019 "One Version experience"](https://learn.microsoft.com/en-us/business-applications-release-notes/april19/dynamics365-finance-operations/one-version-experience)
- Princípios declarados:
  - Todos os clientes na mesma versão, "no one is stuck on less capable older versions".
  - Atualizações compatíveis funcionalmente e em binário com as customizações, eliminando o merge de código.
  - O cliente escolhe quando aplicar e pode pausar atualizações em períodos críticos.

  Fonte: [Microsoft Learn: Stay current with service updates (Implementation Guide)](https://learn.microsoft.com/ms-my/dynamics365/guidance/implementation-guide/service-solution-service-updates)
- Cadência: a Microsoft reduziu as atualizações de serviço por ano de 7 para 4. Um blog de parceiro lembra que antes estavam planejadas 10 por ano. — [Microsoft blog: New flexible service updates](https://cloudblogs.microsoft.com/dynamics365/?p=74706); [Stoneridge: How One Version affects users](https://stoneridgesoftware.com/how-one-version-affects-dynamics-365-finance-and-operations-users/)
- Dynamics 365 foi lançado em 1º de novembro de 2016. O AX passou a se chamar "Dynamics 365 for Operations", e os clientes do AX online migraram na atualização de dezembro de 2016. O Lifecycle Services (LCS) virou o portal de administração. — [Microsoft Dynamics 365 blog: Now generally available](https://cloudblogs.microsoft.com/dynamics365/?p=2231); [Microsoft blog: Dynamics 365 for Operations is now available](https://cloudblogs.microsoft.com/dynamics365/?p=44167); [Microsoft News Asia 01/11/2016](https://news.microsoft.com/source/asia/2016/11/01/microsoft-announces-general-availability-of-dynamics-365/)
- Separação em apps: com a versão de outubro de 2019, o licenciamento do Finance and Operations foi dividido em Dynamics 365 Finance, Supply Chain Management e Commerce. — [Microsoft Learn: Finance and Operations licensing (2020 wave 1)](https://learn.microsoft.com/en-us/dynamics365-release-plan/2020wave1/finance-operations-crossapp-capabilities/finance-operations-licensing)

### Inferences
- ANTES (AX 2009/2012 on-prem): modificações diretas no código-fonte (overlayering em X++). Cada upgrade de versão maior virava um projeto de meses, por isso muitos clientes ficavam anos parados em uma versão.
- DEPOIS (10.0.x com One Version): customização só por extensões, atualizações frequentes e obrigatórias, mesmo código para todos. Em troca, o cliente assume uma rotina permanente de testes de regressão (RSAT).
- **[NÃO CONFIRMADO]** O fim do overlayering no código de aplicação do F&O (exigência de extensões) se concluiu por volta da versão 8.1/10.0. A fonte Learn sobre "binary compatible" apoia indiretamente.

### Gaps
- Não encontrei dados quantitativos independentes sobre custo de upgrade do AX 2012 ou percentual de clientes na versão atual. O post da Microsoft não traz números.
- **[NÃO CONFIRMADO]** Fim do suporte estendido do AX 2012 R3 em 11/01/2023.

---

## 5. Business Central (2018): o NAV na nuvem

### Takeaway
O Business Central, antes "Tenerife", é o NAV reescrito para a nuvem com extensões em AL. Ficou disponível em 2 de abril de 2018, em 14 países, vendido só por parceiros CSP. Herdou o modelo de duas versões maiores por ano mais atualizações menores mensais.

### Cited Findings
- GA em 2 de abril de 2018 em 14 países: EUA, Canadá, Reino Unido, Dinamarca, Holanda, Alemanha, Espanha, Itália, França, Áustria, Suíça, Bélgica, Suécia e Finlândia. Venda só via Cloud Solution Provider. Austrália e Nova Zelândia em 1º de julho de 2018. Hong Kong em outubro de 2018, quando eram 16 países. — [MSDynamicsWorld](https://msdynamicsworld.com/story/microsoft-launch-dynamics-365-business-central-april-2-14-countries); [Microsoft Learn: April '18 release notes BC](https://learn.microsoft.com/en-us/business-applications-release-notes/april18/dynamics365-business-central/overview); [Microsoft News HK](https://news.microsoft.com/en-hk/?p=20871)
- Antecessor: em 1º de novembro de 2016 ficou disponível o Dynamics 365 for Financials (ex-Project "Madeira") para PMEs. — [Microsoft Dynamics 365 blog](https://cloudblogs.microsoft.com/dynamics365/?p=2231)
- A versão 2026 release wave 2 do BC é a 29.0, de outubro de 2026 (fonte de parceiro). — [Brightpoint Infotech](https://brightpointinfotech.com/business-central-2026-release-wave-2/)

### Inferences
- ANTES (NAV on-prem): C/AL alterado direto no código-base. Cada upgrade exigia merge manual, e a PME ficava "presa" em NAV 2009/2013 por anos.
- DEPOIS (BC SaaS): extensões AL isoladas, upgrade automático duas vezes por ano, venda por assinatura.

### Gaps
- **[NÃO CONFIRMADO]** Número de clientes do BC: a Microsoft já citou mais de 30 mil clientes/empresas, sem fonte nesta rodada. Também não confirmado: fim do C/AL na versão 15 (2019 wave 2).

---

## 6. Release Waves semestrais e planos de lançamento públicos

### Takeaway
Desde 2019 a Microsoft publica no Microsoft Learn, antes de cada onda, planos detalhados por produto, recurso a recurso, com data de preview e GA. Wave 1 vai de abril a setembro e wave 2 de outubro a março. Comparado com SAP e Oracle, é um nível de transparência alto. O lado ruim: as datas mudam com frequência e muita coisa entra como "preview".

### Cited Findings
- As release notes de abril de 2019 (primeira onda no formato "april19") documentam o One Version experience. Planos posteriores existem por onda (2020 wave 1, 2021 wave 2, 2024 wave 2, 2025 wave 2). — [Learn april19](https://learn.microsoft.com/en-us/business-applications-release-notes/april19/dynamics365-finance-operations/one-version-experience); [Learn 2021 wave 2 cross-app planned features](https://learn.microsoft.com/en-us/dynamics365-release-plan/2021wave2/finance-operations/finance-operations-crossapp-capabilities/planned-features); [Learn 2025 wave 2 cross-app](https://learn.microsoft.com/en-us/dynamics365/release-plan/2025wave2/enterprise-resource-planning/finance-operations-crossapp-capabilities/)
- 2026 wave 1: planos publicados em 18 de março de 2026 (segundo parceiro), GA de 1º de abril a setembro, cobrindo Dynamics 365, Power Platform e Microsoft 365 Copilot. — [ERP Today](https://erp.today/dynamics-365-wave-1-puts-agentic-ai-at-the-heart-of-erp/); [Alphavima](https://alphavima.com/blog/dynamics-365-release-wave-2026/)
- Exemplo de granularidade: no plano 2024 wave 2 do BC, o Sales Order Agent aparece como "our first out-of-the-box agent". — [Learn: 2024 wave 2 BC sales order agent](https://learn.microsoft.com/en-us/dynamics365/release-plan/2024wave2/smb/dynamics365-business-central/use-copilot-agent-capabilities-automate-sales-order-taking-process)

### Inferences
- **[NÃO CONFIRMADO]** Cadência típica: planos publicados por volta de janeiro e julho, early access no início de fevereiro e de agosto, GA em 1º de abril e 1º de outubro. As URLs de 2026 wave 2 que tentei deram 404; a estrutura de URL mudou várias vezes (business-applications-release-notes, depois dynamics365-release-plan, depois dynamics365/release-plan).

### Gaps
- Não consegui abrir a página do plano 2026 wave 2 no Learn. Os recursos de 2026 vêm sobretudo de blogs de parceiros.

---

## 7. Power Platform e Dataverse: CRM e ERP unificados

### Takeaway
O dual-write, lançado nas notas de abril de 2019, sincroniza em quase tempo real os apps de finanças e operações com o Dataverse (ex-Common Data Service), onde moram os apps de CRM. Assim, cliente, produto e pedido deixam de viver em dois bancos separados.

### Cited Findings
- Dual-write é uma "out-of-box infrastructure that provides near-real-time interaction between customer engagement apps… and finance and operations apps". — [Learn: release notes abril/2019 Dual Write](https://docs.microsoft.com/en-us/business-applications-release-notes/april19/cdm-data-integration/dual-write-link-common-data-service-apps); [Learn: What's new in dual-write](https://learn.microsoft.com/en-sg/dynamics365/fin-ops-core/dev-itpro/data-entities/dual-write/whats-new-dual-write)
- O modo assíncrono do dual-write aparece no plano 2024 wave 2. — [Learn 2024 wave 2](https://learn.microsoft.com/en-us/dynamics365/release-plan/2024wave2/finance-supply-chain/finance-operations-crossapp-capabilities/enable-support-asynchronous-operation-dual-write-functionality)
- No BC 2026 wave 1, o Model Context Protocol (MCP) permite que agentes do Copilot Studio acessem dados do Business Central (fonte de parceiro). — [Stoneridge: BC 2026 Wave 1](https://stoneridgesoftware.com/dynamics-365-business-central-2026-wave-1-new-tools-and-features/)

### Inferences
- ANTES: Dynamics CRM e AX/NAV eram sistemas separados, integrados por conectores próprios ou planilhas. DEPOIS: dados comuns no Dataverse, com apps low-code (Power Apps), fluxos (Power Automate) e relatórios (Power BI) sobre a mesma base.

### Gaps
- Não busquei fonte para o Power BI embutido no F&O e no BC (**[NÃO CONFIRMADO]** workspaces analíticos embutidos com Power BI Embedded por volta de 2017–2018). Também não busquei a renomeação CDS → Dataverse (**[NÃO CONFIRMADO]** novembro de 2020).

---

## 8. Copilot e agentes (2023–2026): destaques das ondas recentes

### Takeaway
Em 6 de março de 2023 a Microsoft lançou o Dynamics 365 Copilot, que chamou de "primeiro copilot do mundo para CRM e ERP". A partir de 2024–2025 a ênfase passou a agentes autônomos, como o Sales Order Agent e o Payables Agent no BC e o Account Reconciliation e o Supplier Communications no F&SCM. Em 2026 as ondas se apresentam como "ERP agêntico", e vários recursos são exclusivos da nuvem.

### Cited Findings
- 6 de março de 2023: Microsoft Dynamics 365 Copilot, "the world's first copilot in both CRM and ERP", para vendas, atendimento, marketing, operações e supply chain. Incluído sem custo extra em algumas licenças Enterprise (TechCrunch). A TechCrunch observa que a Salesforce já injetava IA no CRM havia anos, ou seja, o "primeiro" é uma afirmação de marketing. — [Microsoft Official Blog 06/03/2023](https://blogs.microsoft.com/blog/2023/03/06/introducing-microsoft-dynamics-365-copilot/); [TechCrunch](https://techcrunch.com/2023/03/06/microsoft-dynamics-copilot/)
- Sales Order Agent (BC): "first prebuilt agent in Business Central". Lê e-mails de clientes, localiza cliente e itens, cria orçamento e pedido e redige a resposta para aprovação humana. Entrou em public preview paga em 3 de abril de 2025, e o post anunciava o Payables Agent para o fim de 2025. Só pode haver um agente por empresa no BC. — [Microsoft Dynamics 365 blog 03/04/2025](https://www.microsoft.com/en-us/dynamics-365/blog/?p=193436); [Learn: Sales Order Agent FAQ](https://learn.microsoft.com/en-us/dynamics365/business-central/faqs-sales-order-taker-agent)
- Um post da Microsoft de 2024 fala em "10 new autonomous agents" no Dynamics 365. **[NÃO CONFIRMADO]** Anúncio de outubro de 2024. — [Microsoft Dynamics 365 blog](https://www.microsoft.com/en-us/dynamics-365/blog/?p=192390)
- Account Reconciliation Agent (Finance) e Supplier Communications Agent (SCM), que processa e-mails de fornecedores. — resultado de busca citando blog Microsoft [p=195704](https://www.microsoft.com/en-us/dynamics-365/blog/?p=195704)
- 2026 wave 1 (fontes de parceiros):
  - Payables Agent no BC e agentes de finanças para faturas, conciliação de pagamentos e rotas de aprovação.
  - Em SCM: separação (picking) assistida por IA, rebalanceamento de estoque e leitura de código sem as mãos no armazém.
  - MCP para Copilot Studio no BC.
  - Alguns recursos só para o BC Online.

  Fontes: [ERP Today](https://erp.today/dynamics-365-wave-1-puts-agentic-ai-at-the-heart-of-erp/); [Stoneridge](https://stoneridgesoftware.com/dynamics-365-business-central-2026-wave-1-new-tools-and-features/); [Cynoteck](https://www.cynoteck.com/news/microsoft-dynamics-365-wave-1-2026-update)
- 2026 wave 2 do BC (v29.0, outubro de 2026): Expense Agent e novidades em finanças, manufatura, Shopify e sustentabilidade (fonte de parceiro). — [Brightpoint Infotech](https://brightpointinfotech.com/business-central-2026-release-wave-2/)

### Inferences
- ANTES: o usuário redigia pedidos a partir de e-mails, conciliava extratos à mão e respondia fornecedores um por um. DEPOIS: um agente faz o rascunho ou executa, e o humano aprova. O valor depende de dados limpos e de estar na nuvem com a versão atual, o que reforça o One Version.

### Gaps
- Não achei métricas independentes de produtividade do Copilot no ERP. Números da Microsoft, se existirem, são de marketing.
- **[NÃO CONFIRMADO]** Modelo de cobrança dos agentes: créditos de Copilot Studio ou "messages".

---

## 9. Críticas e limitações (para equilíbrio)

### Takeaway
As críticas recorrentes são quatro: o custo e o esforço de testar cada atualização obrigatória, regressões em ambientes customizados, a década de indefinição com quatro ERPs paralelos (Project Green abandonado) e o marketing de IA à frente da maturidade, com muitos recursos em preview e alguns só na nuvem.

### Cited Findings
- As regressões aparecem sobretudo em customizações e integrações. — [Stoneridge: regression testing strategy](https://stoneridgesoftware.com/developing-regression-testing-strategy-in-d365-finance-supply-chain/)
- O One Version transfere para as equipes de QA do cliente responsabilidades novas. A resposta da Microsoft foi o RSAT (Regression Suite Automation Tool). — [MSDynamicsWorld: automated regression testing](https://msdynamicsworld.com/node/34412); [MSDW Podcast](https://msdynamicsworld.com/node/34540)
- A própria Microsoft cortou as atualizações de 7 para 4 por ano, o que sinaliza a fadiga dos clientes. — [Microsoft blog: flexible service updates](https://cloudblogs.microsoft.com/dynamics365/?p=74706)
- Um blog de consultoria de 2026 alerta para risco "substancial" de interrupção ao aplicar a 10.0.47. Tem viés comercial. — [ERP Software Blog, 03/2026](https://erpsoftwareblog.com/2026/03/dynamics-365-10-0-47-business-disruptions/)
- Convergência abandonada em 2007. — [eWeek](https://www.eweek.com/enterprise-apps/project-green-is-dead-151-for-the-foreseeable-future-at-least/)
- O "primeiro copilot" é contestável. — [TechCrunch](https://techcrunch.com/2023/03/06/microsoft-dynamics-copilot/)
- Recursos de agente exclusivos do BC Online. — [Stoneridge](https://stoneridgesoftware.com/dynamics-365-business-central-2026-wave-1-new-tools-and-features/)

### Gaps
- Não encontrei artigos de Diginomica ou MSDynamicsWorld com reclamações diretas de clientes. Também faltam dados de analistas (Gartner, IDC) sobre participação de mercado ou satisfação.
