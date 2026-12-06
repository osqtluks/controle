# Marcos conceituais do ERP (independentes de fornecedor), evidências de impacto, fracassos e princípios de projeto

Notas de pesquisa, dezembro de 2026. Legenda: **[CONFIRMADO]** = há fonte citada; **[NÃO CONFIRMADO]** = não achei fonte primária, vai também em Gaps. Os "ANTES vs DEPOIS" são descrições conceituais. Quando não há fonte direta, estão marcados como inferência.

## 1. Linha do tempo dos conceitos: data, quem, ANTES vs DEPOIS

### Takeaway
A sequência MRP (anos 1960, Orlicky/IBM; livro de 1975) → MRP II (Oliver Wight, anos 1980) → ERP (Gartner, 1990) → ERP II (Gartner, 2000) → ERP pós-moderno (Gartner, 2013/14) → ERP composável (Gartner, ~2020) → agentes de IA (2025-2026) é bem documentada nos marcos centrais. Várias datas exatas, como o relatório de Wylie de 1990 e o documento de 2020 sobre ERP composável, só se confirmam por fontes secundárias.

### Cited Findings

**MRP (Material Requirements Planning)**
- Joseph Orlicky, engenheiro da IBM, desenvolveu os princípios do MRP em 1964. Ele publicou *The Successful Computer System* (McGraw-Hill, 1969) e *Material Requirements Planning: The New Way of Life in Production and Inventory Management* (McGraw-Hill, 1975). Quando o livro de 1975 saiu, cerca de 700 empresas já tinham adotado MRP. — [QAD blog: Joseph Orlicky](https://www.qad.com/blogs/joseph-orlicky-hero-materials-requirements-planning)
- ANTES: as empresas usavam "variações de métodos estatísticos ou de ponto de pedido" (reorder point) e mantinham grandes estoques de segurança. DEPOIS: a necessidade de cada componente passou a ser calculada a partir do plano de produção e da estrutura do produto (BOM). — [QAD](https://www.qad.com/blogs/joseph-orlicky-hero-materials-requirements-planning)
- A J.I. Case e a IBM teriam desenvolvido o que se considera o primeiro sistema MRP, no início dos anos 1960. A fonte é secundária. — [NetSuite: ERP history](https://www.netsuite.com/portal/resource/articles/erp/erp-history.shtml)
- Uma revisão acadêmica brasileira (SciELO, "MRP: 25 anos de história") usa o livro de Orlicky de 1975 como marco inicial. — [SciELO Gestão & Produção](https://www.scielo.br/j/gp/a/Tf9H5Pff88mcNrrcStc3bPD/?ilang=es&lang=pt)

**MRP II (Manufacturing Resource Planning)**
- O termo "MRP II" é atribuído a Oliver Wight ("pai do MRP II"). Ele manteve a sigla para mostrar continuidade com o MRP. As fontes divergem na data: uma diz 1983, outras dizem "anos 1980". — [G2: history of ERP](https://g2.com/articles/history-of-erp); [Wikipedia: MRP II](https://wikipedia.com/wiki/MRP_II)
- ANTES (só MRP): o cálculo cobria apenas materiais, e capacidade, finanças e vendas ficavam em sistemas separados. DEPOIS (MRP II): planejamento em circuito fechado, com capacidade, plano mestre e tradução do plano em valores financeiros. **[Inferência conceitual; não achei fonte primária com essa descrição exata]**

**ERP (termo cunhado pelo Gartner)**
- Segundo a Wikipedia, o Gartner Group foi o primeiro a usar a sigla ERP "nos anos 1990". O texto não traz o ano exato. — [Wikipedia: ERP](https://en.wikipedia.org/wiki/Enterprise_resource_planning)
- T. Lee Wylie (Gartner) é citado como criador do conceito. Um artigo assinado por ele diz que o ERP, "quando foi descrito em 1990", aparecia como extensão lógica de MRP → MRP II → ERP. — [IndustryWeek](https://industryweek.com/technology-and-iiot/article/21963558/buyers-beware-not-all-erps-are-manufacturing-erps)
- **[NÃO CONFIRMADO]** O título do relatório, "ERP: A Vision of the Next-Generation MRP II" (Wylie, Gartner, abril de 1990), é muito citado na literatura, mas não achei o documento nem uma referência bibliográfica primária.
- Em meados dos anos 1990, os sistemas ERP já cobriam todas as funções centrais da empresa, e governos e organizações sem fins lucrativos também passaram a usá-los. — [Wikipedia: ERP](https://en.wikipedia.org/wiki/Enterprise_resource_planning)

**Banco de dados único integrado (a ideia central do ERP)**
- Davenport, "Putting the Enterprise into the Enterprise System", *Harvard Business Review* 76(4): 121-131, jul-ago 1998. Teses principais: o sistema "impõe a sua própria lógica" à estratégia, à organização e à cultura da empresa; empurra a empresa para processos genéricos, mesmo quando processos próprios seriam vantagem competitiva; os maiores problemas são de negócio, não técnicos; só um gestor geral consegue arbitrar entre o sistema e o negócio. O artigo cita a FoxMeyer, que diz que o sistema ajudou a levá-la à falência. — [HBR Store](https://store.hbr.org/product/putting-the-enterprise-into-the-enterprise-system/98401); [Resumo MAAW](https://maaw.info/ArticleSummaries/ArtSumDavenport98.htm); [PDF (ISEG)](https://fenix.iseg.ulisboa.pt/downloadFile/281608120778205/HBR_1998_Davenport_ES.pdf)
- ANTES: cada departamento (vendas, estoque, contabilidade, compras) tinha seu próprio sistema e cadastro. Os dados se duplicavam e era preciso conciliar à mão. DEPOIS: um banco comum em que uma transação (por exemplo, um pedido) atualiza estoque, contas a receber e contabilidade ao mesmo tempo. É o argumento central de Davenport (1998), aqui parafraseado pelo resumo. **[A descrição concreta do "antes" é inferência; o artigo trata disso de forma geral]**

**Lançamento em tempo real vs. batch**
- O SAP R/2 (sistema de mainframe) é de 1979. O R/3 (cliente-servidor) saiu em julho de 1992. — [Wikipedia: SAP R/3](https://wikipedia.com/wiki/SAP_R/3); [SAP: história 1991-2000](https://www.sap.com/uk/about/company/history/1991-2000.html)
- **[NÃO CONFIRMADO]** Que o "R" de R/1-R/2-R/3 significa "real-time" e que antes o processamento era em lote noturno com cartões perfurados. A página de história da SAP de 1972-1980 devolveu 403. É uma afirmação comum, mas sem fonte aqui.
- ANTES: transações acumuladas e processadas em lote durante a noite; os relatórios mostravam a situação do dia anterior. DEPOIS: o lançamento é feito na hora da transação, e estoque e razão ficam atualizados. **[Inferência conceitual]**

**"Best practices" embutidas**
- A maioria dos ERPs traz embutida a visão do fornecedor sobre processos eficazes. Isso ajuda no cumprimento de IFRS, Sarbanes-Oxley e Basel II. — [Wikipedia: ERP (Monk & Wagner 2009)](https://en.wikipedia.org/wiki/Enterprise_resource_planning)
- O contraponto é Davenport (1998): os processos genéricos podem destruir uma diferenciação da empresa. — [MAAW](https://maaw.info/ArticleSummaries/ArtSumDavenport98.htm)

**Onda de adoção puxada pelo Y2K (1997-1999)**
- Muitas empresas aproveitaram o problema do ano 2000 para trocar sistemas antigos por ERP. — [Wikipedia: ERP (Wagner & Monk 2008)](https://en.wikipedia.org/wiki/Enterprise_resource_planning)
- A CFO.com chamou o Y2K de "bonanza" para os grandes fornecedores de ERP em 1997 e 1998. Segundo um sócio da PwC, as grandes empresas viam o ERP como "estratégia de substituição para o Y2K", em vez de consertar código legado. — [CFO.com](https://www.cfo.com/news/nothing-but-net/684414/)
- Dados da AMR indicam que o mercado de ERP desacelerou bastante em 1999. Os fornecedores culparam o Y2K, consolidações e orçamentos travados. A Oracle cortou consultoria por causa da queda na demanda depois do Y2K. — [CIO.com: rise and fall and rise of ERP](https://www.cio.com/article/272358/enterprise-resource-planning-tracking-the-rise-and-fall-and-rise-of-erp.html); [PSU: erp.pdf](https://faculty.ist.psu.edu/yen/421/erp.pdf)

**Era web/portal e ERP II (2000)**
- O Gartner cunhou "ERP II" em 2000, no artigo "ERP Is Dead – Long Live ERP II" (4 de outubro de 2000). A ideia era acesso pela web, em tempo real, para funcionários e parceiros. — [Wikipedia: ERP](https://en.wikipedia.org/wiki/Enterprise_resource_planning)
- Na mesma época, SAP, Oracle e PeopleSoft se reposicionaram para internet e e-business. Em 1999 a SAP entrou em CRM e cadeia de suprimentos. — [CFO.com](https://www.cfo.com/news/new-execs-at-erp-vendors-look-to-web/683455/)

**SaaS / ERP na nuvem**
- A NetLedger (depois NetSuite) foi fundada em 1998 por Evan Goldberg, com dinheiro inicial de Larry Ellison, e vendia contabilidade hospedada na web. Mudou de nome para NetSuite em setembro de 2003. A Business Insider fala em 1999, o que diverge. — [Wikipedia: NetSuite](https://en.wikipedia.org/wiki/NetSuite); [Business Insider](https://www.businessinsider.in/how-a-five-minute-phone-call-with-oracles-larry-ellison-led-to-the-creation-of-the-first-cloud-software-company-and-a-9-3-billion-acquisition/articleshow/68622633.cms)
- A partir de 1999, a indústria passou da instalação local para o ERP hospedado na nuvem. — [Wikipedia: ERP](https://en.wikipedia.org/wiki/Enterprise_resource_planning)
- ANTES: licença perpétua, servidor próprio, upgrades caros a cada vários anos. DEPOIS: assinatura, multi-tenant e atualizações contínuas do fornecedor. **[Inferência conceitual]**

**ERP de duas camadas (two-tier)**
- O conceito vem de Nigel Montgomery (Gartner), "Two-Tier ERP Suite Strategy: Considering Your Options", de 28 de julho de 2010, segundo fontes secundárias. A matriz usa um ERP tier 1 para finanças e processos comuns; divisões e subsidiárias usam um ERP tier 2. — [TechTarget](https://www.techtarget.com/enterprise-software/definition/two-tier-ERP); [Plex/Rockwell](https://plex.rockwellautomation.com/en-us/blog/meeting-challenge-future-growth-using-two-tier-erp-strategies.html)

**Computação em memória**
- Hasso Plattner, "A common database approach for OLTP and OLAP using an in-memory column database", SIGMOD 2009 (DOI 10.1145/1559845.1559846). Propõe rodar transacional (OLTP) e analítico (OLAP) num único banco colunar em memória. Diz que o difícil no OLTP é manter agregados para análise rápida, não as atualizações em si. — [HPI PDF](https://hpi.de/oldsite/fileadmin/user_upload/fachgebiete/plattner/teaching/inmemorydataprocessing/2010/ShareOneDB.pdf); [InformationWeek](https://www.informationweek.com/data-management/hasso-plattner-calls-for-in-memory-oltp-column-stores)
- ANTES: os totais (agregados) eram gravados em tabelas à parte e o data warehouse era alimentado em lote. DEPOIS: os totais são calculados na hora, a partir dos documentos de item. **[Inferência; o papel fala dos agregados, mas não verifiquei o lançamento do HANA em 2011]**

**ERP pós-moderno (Gartner, 2013/2014)**
- O Gartner cunhou o termo em 2013, na série "Predicts 2014". A ideia é trocar a suíte monolítica por aplicações fracamente acopladas, misturando nuvem e local. SAP e Software Advice datam a definição de 2014. — [Wikipedia: ERP](https://en.wikipedia.org/wiki/Enterprise_resource_planning); [TechTarget](https://techtarget.com/searcherp/podcast/Evolution-of-postmodern-ERP-to-composable-ERP-explained); [Gartner Strategic Road Map 2015 (PDF)](https://www.cesis.gouv.qc.ca/fileadmin/documents/Malenfant/74_P-1225_article_Gartner_Strategic_Road_Map_Postmodern_ERP_20150225.pdf)
- Definição do Gartner: "ERP is neither defined as a single integrated suite, nor is it a specific set of modules". A previsão era que as empresas com estratégia de ERP pós-moderno passassem de cerca de 15% para mais de 40% até 2020. — [NetSuite citando o Gartner](https://www.netsuite.com/portal/resource/articles/erp/how-does-netsuite-fit-gartners-definition-of-postmodern-erp.shtml)
- Houve ceticismo: Ray Wang (Constellation) disse que muitos ainda preferem comprar de um só fornecedor, e George Lawrie (Forrester) se disse menos "bullish". — [TechTarget](https://www.techtarget.com/enterprise-software/feature/Postmodern-ERP-countered-by-continued-appeal-of-single-suite)

**ERP composável (Gartner, ~2020)**
- Definição do Gartner: "adaptive technology strategy" para montar uma base de capacidades administrativas e operacionais e responder mais rápido a mudanças. É sucessor do pensamento pós-moderno: capacidades modulares, ligadas por API. — [TechTarget](https://techtarget.com/searcherp/podcast/Evolution-of-postmodern-ERP-to-composable-ERP-explained)
- Mike Guay (Gartner) participou das discussões iniciais antes de ir para a Infor em 2020. O Gartner Predicts 2023 diz que o ERP composável ganha popularidade, mas muitas vezes sem foco em valor de negócio. — [TechTarget](https://techtarget.com/searcherp/podcast/Evolution-of-postmodern-ERP-to-composable-ERP-explained); [Infor/Gartner Predicts 2023](https://www.infor.com/apac/resources/gartner-will-erp-come-to-rescue)
- **[NÃO CONFIRMADO]** O documento exato do Gartner de 2020 ("The Future of ERP Is Composable") e a sua autoria.

**IA / ERP com agentes (2023-2026)**
- Gartner, 26/08/2025: 40% dos aplicativos corporativos terão agentes de IA específicos para tarefas até o fim de 2026, contra menos de 5% em 2025. No melhor cenário, a IA com agentes geraria cerca de 30% da receita de software de aplicação até 2035 (mais de US$ 450 bi). — [Gartner press release](https://www.gartner.com/en/newsroom/press-releases/2025-08-26-gartner-predicts-40-percent-of-enterprise-apps-will-feature-task-specific-ai-agents-by-2026-up-from-less-than-5-percent-in-2025)
- Gartner, 25/06/2025: mais de 40% dos projetos de IA com agentes serão cancelados até o fim de 2027 (custo, valor incerto, controle de risco). Até 2028, 33% do software corporativo terá IA com agentes (eram menos de 1% em 2024), e 15% das decisões do dia a dia serão autônomas. — [Gartner press release](https://www.gartner.com/en/newsroom/press-releases/2025-06-25-gartner-predicts-over-40-percent-of-agentic-ai-projects-will-be-canceled-by-end-of-2027)
- Gartner, 02/04/2026: até 2028, mais da metade das empresas deixará de pagar por IA assistiva (copilots) em favor de plataformas que garantem o resultado do fluxo. Fornecedores que só "acoplam" IA em sistemas legados podem ter compressão de margem de até 80% até 2030. — [Gartner press release](https://www.gartner.com/en/newsroom/press-releases/2026-04-02-gartner-expects-most-enterprises-to-abandon-assistive-ai-for-outcome-focused-workflow-by-2028)

### Inferences
- O padrão é: cada marco **amplia o escopo do dado único**. O MRP integra materiais, o MRP II integra capacidade e finanças, o ERP integra a empresa inteira, o ERP II os parceiros, e o modelo pós-moderno/composável abre a suíte por APIs. Os conceitos de 2013 em diante **desfazem parcialmente** a suíte monolítica, mas mantêm o núcleo financeiro único.
- O ganho em tempo real (lançamento na hora) e o ganho em memória (totais calculados a partir dos documentos) são o mesmo movimento: eliminar cópias derivadas que precisam de conciliação.

### Gaps
- Fonte primária do relatório Wylie/Gartner de 1990 (título e mês).
- Data exata e autoria do primeiro documento do Gartner sobre "composable ERP" (2019 ou 2020).
- Ano exato em que Oliver Wight cunhou "MRP II" (1983 é citado só por fonte secundária).
- Confirmação de que o "R" da SAP = real-time e de como era o processamento em lote antes; a página da SAP devolveu 403.
- Data do lançamento do SAP HANA (2010/2011) não verificada nesta rodada.

## 2. O que mediu o ERP como "incrível": evidências quantitativas

### Takeaway
As evidências acadêmicas mostram **ganho real, mas com queda temporária depois da entrada em produção**. Adotantes têm valor de mercado maior (Tobin's q) e melhoria contínua de prazo de pedido, e o desempenho piora logo após o go-live. Não achei números consolidados confiáveis de redução de estoque.

### Cited Findings
- Hitt, Wu & Zhou, "Investment in Enterprise Resource Planning: Business Impact and Productivity Measures", *JMIS* 19(1): 71-98, 2002 (DOI 10.1080/07421222.2002.11045716). Pelo resumo: as empresas que investem em ERP têm valorização de mercado maior (Tobin's q); o desempenho e a produtividade caem por um período depois da implantação; faltam dados de médio e longo prazo. — [JMIS](https://jmis-web.org/articles/426); [PDF Georgia Tech](https://www.scheller.gatech.edu/directory/research/information-technology-management/wu/pdf/hitt_wu_zhou_jmis_2002.pdf)
- McAfee, "The Impact of Enterprise Technology Adoption on Operational Performance: An Empirical Investigation", *Production and Operations Management* 11 (primavera 2002): 33-53. Segundo citações secundárias, prazo de entrega e pontualidade pioraram depois do go-live e depois se recuperaram e melhoraram ("performance dip"). — [Springer (citação)](https://link.springer.com/article/10.1007/s12063-009-0022-6)
- Cotteleer & Bendoly, "Order Lead-Time Improvement Following Enterprise Information Technology Implementation", *MIS Quarterly* 30(3): 643-660, set. 2006. Estudo de caso longitudinal (empresa chamada "Tristen"): o prazo de atendimento de pedidos, métrica que motivou o projeto, melhorou significativamente logo após o go-live e entrou numa **tendência contínua de melhoria**, contra um desempenho estável antes. — [Marquette e-Publications](https://epublications.marquette.edu/mgmt_fac/65); [MISQ](https://misq.org/order-lead-time-improvement-following-enterprise-information-technology-implementation-an-empirical-study.html)
- Referência para o fechamento contábil (benchmark APQC, ~2018, 2.300 organizações): o quartil superior fecha o mês em **4,8 dias ou menos**, a mediana em **6,4 dias** e o quartil inferior em **10 dias ou mais** (dias corridos, do balancete às demonstrações consolidadas). Não é medida específica de ERP. — [CFO.com / APQC](https://www.cfo.com/news/metric-of-the-month-cycle-time-for-monthly-close/); [APQC](https://www.apqc.org/knowledge-base/documents/cycle-time-perform-monthly-close)
- MRP: cerca de 700 empresas tinham adotado MRP até 1975, contra o modelo anterior de ponto de pedido com muito estoque de segurança. É dado de adoção, não de ganho medido. — [QAD](https://www.qad.com/blogs/joseph-orlicky-hero-materials-requirements-planning)

### Inferences
- A literatura sustenta que o ganho do ERP vem da **visibilidade e da redução de variabilidade**, e não de automação pura: as palavras-chave de Cotteleer & Bendoly são "visibility, variability reduction, continuous improvement".
- A "queda pós-go-live" é recorrente em Hitt 2002, McAfee 2002 e nos casos Hershey e Nike. Deve ser planejada, não tratada como surpresa.

### Gaps
- Não consegui extrair os números detalhados de Hitt et al. 2002 (tamanho da amostra, diferença de giro de estoque e ROA). O PDF não foi lido pela ferramenta, e números que circulam de memória não foram verificados.
- Não achei estudo independente confiável sobre "% de redução de estoque com ERP/MRP". Os números que circulam vêm de fornecedores ou consultorias.
- Não achei estudo que isole o efeito do ERP sobre o tempo de fechamento contábil.

## 3. Padrões de fracasso recorrentes (para equilíbrio)

### Takeaway
Os três casos clássicos (FoxMeyer 1996, Hershey 1999, Nike/i2 2000-2001) repetem o mesmo padrão: **prazo agressivo, testes encurtados, entrada em produção de uma só vez em período crítico e usuários sem treinamento**, mais do que defeito do software.

### Cited Findings
- **Hershey (1999):** sistema de pedidos e distribuição de US$ 112 milhões (SAP ERP + Siebel CRM, + Manugistics). Em setembro de 1999, o CEO Kenneth Wolfe admitiu os problemas aos analistas. Os pedidos do Halloween não foram atendidos. — [CIO.com: Hershey's Bittersweet Lesson](https://www.cio.com/article/2440386/supply-chain-management/supply-chain---hershey-s-bittersweet-lesson.html); [Computerworld](https://www.computerworld.com/article/1377294/it-woes-contribute-to-hershey-sales-profits-decline.html)
- Hershey, causas: prazo comprimido, atalhos e fase de testes encurtada. A ação caiu cerca de 8% em um dia. Os números de "US$ 150 mi" e "US$ 100 mi em pedidos não atendidos" aparecem só em fontes secundárias. — [Panorama Consulting](https://panorama-consulting.com/hersheys-erp-failure); [Computerworld: 10 famous ERP disasters](https://www.computerworld.com/article/1591363/10-famous-erp-disasters-dustups-and-disappointments-3.html)
- Hershey, recuperação: no ano seguinte o sistema estabilizou, e a SAP passou a chamar a Hershey de "happy customer". — [Computerworld 2000](https://www.computerworld.com/article/1577198/halloween-less-spooky-for-hershey-s-this-year.html)
- **FoxMeyer (1996):** o projeto "Delta III" (SAP R/3, começou em 1993 e foi implantado em 1994-95) falhou. A empresa pediu recuperação judicial (Chapter 11) em agosto de 1996 e foi comprada pela McKesson por cerca de US$ 80 mi. Em 1998, o administrador da falência processou SAP e Andersen Consulting em US$ 500 mi cada, alegando "gross negligence". — [The Register 1998](https://www.theregister.co.uk/1998/08/27/sap_software_quot_hastened_quot/); [Wired](https://wirednews.pages.dev/1998/08/sap-sued-for-firms-collapse); [Processo, Delaware](https://www.inforuptcy.com/browse-filings/delaware-bankruptcy-court/1:96-bk-01329/bankruptcy-case-foxmeyer-corporation)
- **Nike / i2 (2000-2001):** o planejador de demanda da i2 gerou pedidos a mais de modelos fracos (Air Garnett) e a menos de modelos populares (Air Jordan). Foram mais de US$ 100 mi em vendas perdidas e queda de cerca de 20% na ação. A eWeek fala em US$ 80-100 mi. Phil Knight: "This is what you get for $400 million, huh?" (versão da CIO.com; a eWeek tem outra redação). Causas segundo a Nike: sistema lento, integração ruim, bugs e planejadores sem treino. Na primavera de 2001, a Nike passou o planejamento de curto e médio prazo para o SAP. — [CIO.com: Nike Rebounds](https://www.cio.com/article/2439601/nike-rebounds--how--and-why--nike-recovered-from-its-supply-chain-disaster.html); [eWeek](https://www.eweek.com/news/nikes-supply-woes-could-signal-broader-trend/)
- Davenport (1998): a causa principal dos fracassos é de negócio, não técnica. — [MAAW](https://maaw.info/ArticleSummaries/ArtSumDavenport98.htm)

### Inferences
- Padrões: (1) entrada em produção de uma vez, em pico sazonal (Hershey no Halloween); (2) dado mestre e treinamento negligenciados (Nike); (3) escopo estratégico grande demais para a capacidade da empresa (FoxMeyer); (4) depois da queda inicial, a recuperação é possível (Hershey, Nike).

### Gaps
- Não achei fonte primária (relatório anual/10-K) para os valores exatos de perda da Hershey e da Nike. Os números vêm da imprensa.
- O valor de US$ 65 mi às vezes citado para o projeto FoxMeyer não foi confirmado.

## 4. Princípios de projeto comuns aos melhores ERPs

### Takeaway
"Fonte única de verdade" (banco integrado) e "processos padronizados" estão bem documentados na literatura (Davenport 1998, Gartner). Lançamento imutável, estorno em vez de exclusão, fluxo de documentos, períodos de lançamento e governança de dado mestre são práticas universais de contabilidade e auditoria, mas **nesta rodada não achei fontes acadêmicas independentes de fornecedor**. Ficam marcados como não confirmados.

### Cited Findings
- **Fonte única de verdade / banco integrado:** central em Davenport (1998), para quem o ERP integra os fluxos de informação da empresa num sistema único. — [MAAW](https://maaw.info/ArticleSummaries/ArtSumDavenport98.htm)
- **Processos de "melhores práticas" e conformidade (SOX/IFRS):** o processo embutido ajuda na conformidade. — [Wikipedia: ERP](https://en.wikipedia.org/wiki/Enterprise_resource_planning)
- **Integração > suíte:** a partir de 2013 o Gartner diz que o ERP não é "uma suíte única nem um conjunto fixo de módulos". O princípio passa a ser o núcleo íntegro com capacidades ligadas por API. — [NetSuite citando o Gartner](https://www.netsuite.com/portal/resource/articles/erp/how-does-netsuite-fit-gartners-definition-of-postmodern-erp.shtml)
- **Totais derivados dos itens (sem tabelas de agregados):** é a tese de Plattner (2009). — [HPI PDF](https://hpi.de/oldsite/fileadmin/user_upload/fachgebiete/plattner/teaching/inmemorydataprocessing/2010/ShareOneDB.pdf)

### Inferences
Princípios de projeto, com o nível de documentação de cada um:
1. **Fonte única de verdade:** bem documentado (Davenport; definição do Gartner).
2. **Lançamento imutável, trilha de auditoria e estorno em vez de exclusão:** prática contábil universal, presente na documentação de todos os grandes ERPs (documento de estorno, "reversal"). **[Não confirmado com fonte nesta rodada]** Dialoga diretamente com as regras do projeto Controle: lançamentos "só de acrescentar" e estoque corrigido por movimento de "ajuste".
3. **Fluxo de documentos** (pedido → remessa → fatura → pagamento, cada etapa ligada à anterior): padrão nos ERPs. **[Não confirmado]**
4. **Períodos de lançamento abertos/fechados** (o fechamento trava o passado): **[Não confirmado]**. Relaciona-se ao benchmark APQC de fechamento.
5. **Governança de dado mestre** (cadastro único de cliente, produto e fornecedor): os casos Nike e Hershey sugerem que o fracasso vem de dado e treino. **[Inferência]**
6. **Totais calculados a partir dos lançamentos, nunca guardados à parte:** documentado em Plattner (2009).
7. **Implantação gradual e fora de pico, com testes integrados:** lição dos casos Hershey e Nike (fontes acima).

### Gaps
- Faltam fontes independentes (normas de auditoria como PCAOB AS 2201 e ISA 315, livros de AIS como Romney & Steinbart) para os princípios 2 a 4. Precisa de outra rodada de busca.
- Não achei literatura acadêmica específica sobre o "fluxo de documentos" como princípio de projeto.
