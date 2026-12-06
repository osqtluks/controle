# Evolução do ERP da SAP (1972–2026): marcos, antes vs depois, evidências

Observação de método: as páginas oficiais de história da SAP (sap.com/about/company/history/...) devolveram HTTP 403 na leitura direta; os trechos delas vieram dos resumos dos resultados de busca (URL citada). Números de fornecedor (SAP) estão marcados como "alegação da SAP". Atualizado até dez/2026.

## 1. O que "tempo real" significava no RF/R/1 e no R/2, e por que foi revolucionário em relação ao lote em cartão perfurado?

### Takeaway
No começo dos anos 1970, "tempo real" queria dizer gravar os lançamentos num banco de dados compartilhado e consultável na hora, em vez de perfurar cartões e processá-los em lote durante a noite. O RF (1973) foi a contabilidade financeira construída sobre essa ideia; o R/2 (1979, mainframe) estendeu essa integração para várias áreas da empresa e dominou os anos 1980.

### Cited Findings
- **Fundação:** a SAP (SystemAnalyse Programmentwicklung) foi fundada em 1º/04/1972 por cinco ex-funcionários da IBM: Dietmar Hopp, Hasso Plattner, Claus Wellenreuther, Klaus Tschira e Hans-Werner Hector. O primeiro cliente foi a filial alemã da ICI, onde fizeram programas de folha e contabilidade em mainframe. — [SAP history 1972–1980](https://www.sap.com/about/company/history/1972-1980.html); [ERP Today, "SAP's history – fifty years and counting"](https://erp.today/fifty-years-and-counting/)
- **Data divergente:** a Wikipedia diz que a empresa foi constituída em junho/1972 como sociedade privada, enquanto a SAP fala em 1º/04/1972. — [Wikipedia SAP](https://en.wikipedia.org/wiki/SAP)
- **Como era antes e como ficou:** a equipe guardava os dados num banco compartilhado, e não em cartões perfurados, e por isso chamou o software de sistema "real-time": não era mais preciso processar os cartões durante a noite. — [Wikipedia SAP](https://en.wikipedia.org/wiki/SAP)
- **RF e R/1 (1973):** a SAP lançou seu primeiro sistema de contabilidade financeira, o RF, em que "R" significa "real time". Ele virou a base de um sistema modular depois chamado "SAP R/1". — [SAP history 1972–1980](https://www.sap.com/about/company/history/1972-1980.html)
- **1977:** a linha do tempo da SAP registra que "os cartões perfurados viram história e começa a era dos terminais". — [SAP history 1972–1980](https://www.sap.com/about/company/history/1972-1980.html)
- **R/2 (1979):** sistema para mainframe. Foi uma suíte de aplicações empresariais "muito bem-sucedida nos anos 1980 e início dos 1990". — [Wikipedia SAP R/3 (lista de versões)](https://en.wikipedia.org/wiki/SAP_R/3)

### Inferences
- **Antes:** os documentos (notas, recibos) eram perfurados em cartões e rodados em lote à noite; os saldos e relatórios só saíam no dia seguinte ou no fim do mês.
- **Depois (RF/R/2):** o lançamento era digitado no terminal, ia direto para o banco e ficava visível na hora para todas as funções que compartilhavam aquele banco.
- **Por que a SAP passou a dominar:** ela vendia software padrão e reutilizável, e não programas sob medida para cada cliente, e integrava as áreas num único banco.

### Gaps
- Não encontrei números verificados de receita, funcionários ou clientes do período R/1–R/2, porque a página da SAP deu 403.
- Não confirmei quais módulos exatos o R/2 tinha (RF, RM, RK, RP etc.) com fonte primária.

## 2. O que o R/3 cliente-servidor e os módulos integrados (FI, CO, SD, MM, PP, HR) mudaram para as empresas? Qual foi o papel do Y2K na adoção?

### Takeaway
O R/3 (apresentado na CeBIT em 1991 e lançado em 1992) levou o ERP integrado do mainframe para uma arquitetura de três camadas (apresentação, aplicação e banco), acessível a empresas médias e a multinacionais. Com ele, a receita da SAP foi de US$ 513 milhões (1992) para US$ 5,1 bilhões (1998). O Y2K coincidiu com o pico de 1998 e com a desaceleração de 1999, mas não achei fonte que quantifique quanto do boom veio do Y2K.

### Cited Findings
- **CeBIT 1991:** a SAP apresentou as primeiras aplicações R/3 na CeBIT de Hannover. Depois de instalações em clientes-piloto, lançou o R/3 no mercado em 1992. — [SAP history 1991–2000](https://www.sap.com/about/company/history/1991-2000.html)
- **Primeira versão:** a Enterprise Edition 1.0 A é de julho/1992. A arquitetura tem camada de apresentação (GUI), camada de aplicação e camada de banco de dados ("3" = três camadas). — [Wikipedia SAP R/3](https://en.wikipedia.org/wiki/SAP_R/3)
- **Primeiro ano:** o lançamento norte-americano foi na conferência de clientes do outono de 1992. Plattner: "We got close to 200 customers in the first year". — [IndustryWeek](https://www.industryweek.com/leadership/companies-executives/article/21963787/hasso-plattner-growing-softwares-quiet-giant)
- **Canal de parceiros:** a SAP ampliou a estratégia de parceiros, com consultorias independentes ("logo partners") implantando o R/3. — [SAP history 1991–2000](https://www.sap.com/about/company/history/1991-2000.html)
- **Escala do maior contrato:** a Deutsche Telekom fechou o maior contrato da história da SAP em 1995, com 30.000 estações de trabalho R/3. — [SAP history 1991–2000](https://www.sap.com/about/company/history/1991-2000.html)
- **Alcance:** em 1997, mais de 2 milhões de pessoas trabalhavam com soluções SAP. — [SAP history 1991–2000](https://www.sap.com/about/company/history/1991-2000.html)
- **1998 (números da SAP, não confirmados):** a linha do tempo da SAP citaria "mais de 2.200 clientes em 31 países" e quadro de funcionários acima de 19.000 (+50%). Esse resumo veio da busca e é suspeito, porque 2.200 clientes parece baixo para 1998; não usar sem conferir. — [SAP history 1991–2000](https://www.sap.com/about/company/history/1991-2000.html)
- **Receita:** foi de US$ 513 milhões (1992) para US$ 5,1 bilhões (1998), puxada pelo R/3. O mercado de ERP em 1998 somou US$ 16,6 bilhões (+39% sobre 1997). — material acadêmico de ERP [Penn State IST (PDF)](https://faculty.ist.psu.edu/yen/421/erp.pdf); [Berkeley (Marti, PDF)](https://courses.ischool.berkeley.edu/i290-4/s02/readings/marti.pdf). Fontes secundárias e acadêmicas.
- **Desaceleração de 1999:** o mercado de ERP desacelerou fortemente em 1999. A AMR Research relatou vendas de licença em queda "apesar das complicações do Y2K", e a SAP reduziu sua previsão de crescimento. — [Berkeley (PDF)](https://courses.ischool.berkeley.edu/i290-4/s02/readings/marti.pdf); [ITWeb/AMR](https://www.itweb.co.za/article/amr-research-predicts-erp-market-will-reach-666-billion-by-2003/P3gQ2qGX1wEvnRD1); [CFO.com](https://www.cfo.com/news/nothing-but-net/684414/)
- **Depois do Y2K:** a demanda pelo R/3 começou a cair, e a SAP respondeu com o mySAP.com (1999), que se conectava ao R/3 já instalado. — [CFO.com](https://www.cfo.com/news/new-execs-at-erp-vendors-look-to-web/683455/); [Computerworld](https://www.computerworld.com/article/1432916/net-presents-erp-vendors-with-new-challenges.html)

### Inferences
- **Antes do R/3:**
  - Cada área tinha seu próprio sistema (folha, contas a pagar, estoque, vendas), muitas vezes feito em casa.
  - Os dados eram reconciliados por interfaces em lote.
  - O R/2 exigia mainframe caro.
- **Depois do R/3:**
  - Um pedido de venda (SD) baixava o estoque (MM), gerava o lançamento contábil (FI) e alimentava o resultado (CO) na mesma transação, no mesmo banco.
  - Rodava em servidores Unix/Windows mais baratos, com SAP GUI no PC.
- **Y2K:** é uma inferência plausível, e comum na literatura, que trocar sistemas legados não preparados para o ano 2000 por um R/3 compatível foi um gatilho de compra em 1996–1998. A fonte acadêmica sugere esse padrão (pico em 1998, queda em 1999), mas não o quantifica.

### Gaps
- Não achei fonte primária que quantifique a parcela das vendas de 1996–1999 motivada pelo Y2K.
- A contagem oficial de clientes R/3 por ano não foi verificada (página SAP com 403).

## 3. mySAP / ECC 6.0 (2004–2006): o que mudou?

### Takeaway
O ECC 6.0 (mySAP ERP 2005, renomeado SAP ERP 6.0) virou o núcleo estável por quase duas décadas, com novidades entregues em "enhancement packages" (EhP 1 a 8). Foi esse núcleo longo e estável que criou a enorme base instalada que agora precisa migrar até 2027/2030/2033.

### Cited Findings
- **Nomes e datas:**
  - mySAP ERP 2004 corresponde ao ECC 5.0.
  - mySAP ERP 2005 = ECC 6.0, datado de 01/09/2006 em uma fonte.
  - O NetWeaver 2004s foi renomeado NetWeaver 7.0.
  - Fontes: [Wikiwand SAP ERP](https://wikiwand.com/en/SAP_ERP); [SAP blog 2007](https://blogs.sap.com/2007/06/12/sap-netweaver-2004s-becomes-sap-netweaver-70/)
- **Estratégia de release:** manter uma versão de ERP estável e longeva, sobre a qual se aplicam enhancement packages conforme a necessidade. O primeiro pacote chegou em dez/2006, e o EhP 8 saiu em 2016. — [CIO.de](https://www.cio.de/article/3662054/sap-patches-den-kern-einfach-erweitern.html); [eWeek](https://www.eweek.com/enterprise-apps/sap-enhances-erp-6-0/)
- **Fim da manutenção:**
  - Sistemas ECC 6.0 sem EhP ou com EhP 1–5 saíram da manutenção principal em 31/12/2025.
  - Com EhP 6–8, a manutenção principal vai até 31/12/2027.
  - Fonte: [SAPinsider](https://sapinsider.org/blogs/sap-support-deadlines-2027-2030-2033/)

### Inferences
- **Antes:** upgrade de versão inteira do R/3 (4.6C → 4.7), um projeto caro.
- **Depois:** o núcleo ficava parado e as funções novas eram ativadas uma a uma por "switch". Isso trouxe previsibilidade e ajudou a reter clientes, mas acumulou customizações (código Z) que hoje encarecem a migração para o S/4HANA.

### Gaps
- Não verifiquei com fonte primária a data oficial de disponibilidade geral do ECC 6.0 (há divergência: 2005 ou 2006).
- Não encontrei número oficial de clientes ECC.

## 4. HANA (2010–2011) e Business Suite on HANA: o que o banco em memória e o Universal Journal eliminaram? Antes e depois do fechamento mensal

### Takeaway
O HANA (disponibilidade geral em 21/06/2011) é um banco colunar em memória, rápido o bastante para somar os itens de lançamento na hora. Isso permitiu à SAP eliminar as tabelas de totais e índices, que eram cópias redundantes. O Universal Journal (ACDOCA) juntou numa só linha os lançamentos de contabilidade geral, CO, ativos, material ledger e ledgers especiais. Com isso, sumiram a reconciliação FI×CO, várias liquidações de fim de período e a transferência para o data warehouse só para relatório. A redução do fechamento em dias, porém, só tem evidência como benchmark da SAP ou de consultorias; não achei caso nomeado e auditado de "dias para horas".

### Cited Findings
- **HANA disponível:**
  - Disponibilidade geral do HANA em 21/06/2011. O antecessor tinha sido entregue a clientes selecionados em novembro/2010.
  - A cobertura da época fala em cerca de 1 ano após o anúncio, o que aponta para 2010, mas a Sapphire 2010 não foi confirmada diretamente.
  - Fontes: [Manufacturing Management](https://manufacturingmanagement.co.uk/content/news/sap-hana-appliance-software-goes-on-general-availability); [PRNewswire](https://prnewswire.com/news-releases/sap-hana-now-generally-available-to-customers-worldwide-124263379.html); [InfoWorld](https://www.infoworld.com/article/2268718/sap-s-hana-in-memory-analytics-engine-now-available-2.html)
- **Tabelas consolidadas no Universal Journal (ACDOCA):**
  - Contabilidade geral: GLT0 / FAGLFLEX.
  - Ledgers especiais.
  - CO: COEP.
  - Ativos: ANEP.
  - Material ledger: MLIT.
  - Plano vai para ACDOCP e consolidação para ACDOCU.
  - BKPF/BSEG continuam existindo, por exemplo para gestão de partidas em aberto.
  - Um documento ACDOCA aceita até 999.999 linhas; no BSEG o limite era de 3 dígitos.
  - Fonte: [SAP PRESS – Universal Journal](https://blog.sap-press.com/sap-s/4hana-finance-innovations-part-3-the-universal-journal)
- **Fim das tabelas de totais e índices:**
  - GLT0 (totais), BSIS/BSAS (índices de partidas em aberto e compensadas) e similares deixam de ser necessárias; os totais são calculados na hora a partir de ACDOCA.
  - Leituras antigas são redirecionadas para "compatibility views" (ex.: GLT0 → V_GLT0; COEP → V_COEP_ORI).
  - Fontes: [SAP PRESS – What is SAP's Universal Journal](https://blog.sap-press.com/what-is-saps-universal-journal); [help.sap.com (sFIN 2.0)](https://help.sap.com/saphelp_sfin200/helpdata/en/1f/cd9254f55aa327e10000000a441470/content.htm); [SAP Community](https://groups.community.sap.com/t5/enterprise-resource-planning-blogs-by-members/all-you-need-to-know-about-universal-journal-acdoca-sap-s-4-hana-2020/bc-p/13545298)
  - Nuance: algumas fontes ainda listam BSIS/BSAS no modelo como views; elas "existem" como views, não como tabelas gravadas.
- **Fechamento, antes e depois** (SAP PRESS; texto sem números):
  - Antes:
    - Vários passos de fim de período, com intervenção do usuário e jobs em lote.
    - Liquidação para o resultado por segmento de mercado.
    - Liquidação do reconhecimento de receita para a contabilidade geral.
    - Reconciliação entre DRE, reconhecimento de receita e rentabilidade.
    - Transferência para o BW só para relatório.
  - Depois:
    - Os itens da contabilidade geral já carregam os atributos de rentabilidade, então a liquidação fica obsoleta.
    - O reconhecimento de receita por evento lança direto no ACDOCA.
    - "Não há esforço de reconciliação entre fontes."
    - Relatórios saem direto dos itens de lançamento.
    - Resta apenas um passo de fim de período, o reconhecimento de receita para eventos sem lançamento.
  - Fonte: [SAP PRESS – 7 simplifications of period-end close](https://blog.sap-press.com/7-simplifications-of-period-end-close-with-sap-s4hana-finance)
- **Quantitativo, só de fornecedor ou consultoria:**
  - Benchmark da SAP: com contabilidade geral integrada e sem reconciliações, as empresas gastam 26% menos dias para fechar o balanço anual. — [SAP PRESS – How S/4HANA improved financial close](https://blog.sap-press.com/how-sap-s4hana-has-improved-financial-close)
  - LeverX (marketing): fechamentos de "10+ dias para menos de 3". — [LeverX](https://leverx.com/en-gb/blog/sap-month-end-close-automation-uk)
  - Ressalva SAP/BlackLine: o Universal Journal sozinho não prepara nem processa as transações antes do lançamento, então o ganho depende do desenho do processo. — [SAP blog 2019](https://blogs.sap.com/2019/05/03/the-universal-journal-and-journal-entry-functionality-in-sap-account-reconciliation-and-automation-by-blackline-explained/)
- **Fechamento em 2026:** na Sapphire de 12/05/2026 a SAP anunciou o "Autonomous Close Assistant" (agentes Joule), que promete encurtar o fechamento "de semanas para dias". É promessa, não resultado medido. — [SAP News, 05/2026](https://news.sap.com/2026/05/sap-sapphire-sap-unveils-autonomous-enterprise/)
- **MRP Live (MD01N):**
  - A lógica de planejamento roda no banco, em SQLScript: faltas e propostas de compra são calculadas num único procedimento, minimizando a troca de dados entre servidor de aplicação e banco. — [SAP blog 2016](https://blogs.sap.com/2016/06/01/how-mrp-live-md01n-runs-on-s4hana-with-s4core-after-logistics-simplifications/); [SAP blog 2019](https://blogs.sap.com/2019/11/13/mrp-live-by-s-4-hana-next-generation-planning-engine/)
  - A SAP Learning cita "redução de 50% no tempo de execução do MRP" (alegação da SAP). — [SAP Learning](https://learning.sap.com/courses/exploring-production-planning-in-sap-s-4hana-jp/outlining-material-requirements-planning-with-mrp-live-1)
  - Ressalvas: é rápido para muitos materiais, mas pode ser lento para um ou poucos materiais simples (KBA 2640393); materiais com restrições voltam à lógica clássica (Nota 1914010). — [SAP KBA 2640393](https://userapps.support.sap.com/sap/support/knowledge/en/2640393); [SAP blog 2022](https://blogs.sap.com/2022/11/27/mrp-live-vs-classic-as-per-sap-note-2640393/)

### Inferences
- **Antes (ECC em banco relacional tradicional):**
  - Cada lançamento gravava o documento e mais N tabelas de totais e índices.
  - FI e CO eram livros separados, reconciliados no fechamento (ledger de reconciliação).
  - A rentabilidade (CO-PA) recebia dados por liquidação.
  - Os relatórios gerenciais vinham do BW após uma carga noturna.
  - O MRP clássico (MD01) rodava em lote à noite ou no fim de semana.
- **Depois (S/4HANA):**
  - Uma única linha no ACDOCA serve à contabilidade legal, à gerencial e à rentabilidade.
  - Totais e relatórios são calculados na hora.
  - O MRP pode rodar várias vezes ao dia.
- **Por que a SAP passou a dominar:** a SAP passou a controlar também a camada de banco de dados (HANA), o que reduziu a dependência da Oracle e criou um motivo técnico para a migração.

### Gaps
- Não encontrei caso público nomeado e verificável de redução do tempo de MRP ("horas para minutos") nem do fechamento ("dias para horas") atribuída só ao S/4HANA.
- Não confirmei com fonte a data do Business Suite on HANA (lembrança: janeiro/2013).
- Não achei fonte com o número total de tabelas eliminadas.

## 5. S/4HANA (2015), Fiori e a nuvem: RISE (2021), GROW (2023). O que as versões de 2020 a 2026 mostram

### Takeaway
O S/4HANA foi lançado em 03/02/2015 na Bolsa de Nova York com a promessa de um modelo de dados simplificado (alegação: pegada de dados 10x menor). O Fiori (2013, 25 apps) começou a substituir as transações do SAP GUI por apps por papel. A estratégia depois de 2021 é comercial e de nuvem: o RISE (27/01/2021) empacota licença, hospedagem e serviços; o GROW (2023) mira empresas médias. As versões de 2023 a 2025 trazem IA (Joule) e ferramentas de migração.

### Cited Findings
- **Lançamento do S/4HANA:**
  - 03/02/2015, na NYSE.
  - Edições on-premise (disponível no mesmo dia) e nuvem.
  - Promessa: modelo "massivamente simplificado" que reduz a pegada de dados "por um fator de 10".
  - Fontes: [PRNewswire (SAP)](https://prnewswire.com/news-releases/sap-unveils-the-next-generation-of-enterprise-software-with-a-new-business-suite-sap-s4hana-300029487.html); [SAP blog 5º aniversário](https://blogs.sap.com/2020/02/05/happy-5th-anniversary-sap-s-4hana/); [Computerworld](https://www.computerworld.com/article/2879201/sap-unwraps-an-enterprise-suite-based-on-hana.html)
- **Desempenho (alegação de Plattner):**
  - Throughput 3 a 7 vezes maior, conforme a transação.
  - Análises até 1.800 vezes mais rápidas.
  - Contraponto: uma nota da TEC (analista) cita um exemplo de 118,6 GB → 42,4 GB, cerca de 2,8x e não 10x; o trecho é fragmentário.
  - Fontes: [Computerworld](https://www.computerworld.com/article/2879201/sap-unwraps-an-enterprise-suite-based-on-hana.html); [TEC product note](https://fr.slideshare.net/pjakovljevic/tec-sap-s4hanaproductnotemarch20151)
- **Fiori:**
  - Anunciado na Sapphire Now 2013 com 25 apps HTML5 (aprovações de workflow, consultas, autosserviço), por papel.
  - Segundo a diginomica, os 25 apps cobriam 30–35% das transações mais usadas.
  - Depois cresceu para mais de 7.500 apps, segundo a SAP PRESS.
  - Fontes: [InfoWorld](https://www.infoworld.com/article/2272963/sap-unveils-consumer-friendly-fiori-app-suite-2.html); [diginomica](https://diginomica.com/sap-ui-overhaul-sam-yen); [SAP PRESS Fiori](https://learning.sap-press.com/sap-fiori)
  - Preço de lançamento divergente (US$ 150 ou € 100 por usuário), não confirmado.
- **Antes e depois na interface:**
  - Antes: transações SAP GUI com códigos (VA01, ME21N, FB50), telas densas, só no desktop.
  - Depois: apps Fiori por papel, no navegador e no celular, com "overview pages" analíticas que leem direto do HANA.
  - Esta comparação é inferência a partir das fontes acima.
- **RISE with SAP:**
  - Anunciado em 27/01/2021 por Christian Klein como "Business Transformation as a Service", com disponibilidade geral no dia seguinte.
  - Uma assinatura única cobre licença, manutenção e hospedagem (data center da SAP ou hyperscaler), com um único responsável pelos SLAs.
  - Grupos de usuários reagiram com ceticismo.
  - Fontes: [SAP News](https://news.sap.com/2021/01/rise-with-sap-revolutionize-customer-business-transformation/); [TechCrunch](https://techcrunch.com/2021/01/27/sap-launches-rise-with-sap-a-concierge-service-for-digital-transformation); [Computer Weekly](https://computerweekly.com/news/252495459/SAP-launches-Rise-business-transformation-as-a-service); [CIO](https://www.cio.com/article/191292/rise-with-sap-sap-bets-on-migrating-your-erp-to-its-cloud.html)
- **Clientes RISE:**
  - Mais de 6.000 clientes, segundo matéria da SAP News sobre a Sapphire de cerca de 2024. — [SAP News](https://news.sap.com/?p=225367)
  - Cerca de 8.500 acumulados até maio/2025, segundo fonte secundária e não confirmado. — [Quantumrun](https://www.quantumrun.com/consulting/sap-statistics/)
- **GROW with SAP:** programa de 2023 para o mercado médio. Em 2026 passou a incluir Sales Cloud e Concur Expense sem custo extra, além do portfólio de Joule Assistants. — [Computer Weekly](https://www.computerweekly.com/news/366637898/SAP-overcomes-rough-start-to-post-8-growth); [SAP News 05/2026](https://news.sap.com/2026/05/sap-sapphire-sap-unveils-autonomous-enterprise/)
- **Versão 2025:**
  - S/4HANA Cloud Private Edition e S/4HANA 2025 foram liberados em 08/10/2025, sobre o ABAP Platform 2025.
  - Upgrade direto a partir das versões 2020–2023.
  - Joule for Developers e recursos de IA para ABAP chegaram à Private Edition.
  - Primeiras funções de migração de código customizado.
  - Fontes: [SAP Community](https://community.sap.com/t5/enterprise-resource-planning-blog-posts-by-sap/abap-platform-in-sap-s-4hana-cloud-private-edition-and-sap-s-4hana-2025/ba-p/14289979); [SAP Community (Joule for Developers)](https://community.sap.com/t5/technology-blog-posts-by-sap/sap-joule-for-developers-expands-to-private-cloud-accelerating-abap/ba-p/14237958)
- **Joule:**
  - Lançado em setembro/2023 como copiloto de IA generativa; o 1º aniversário foi celebrado em setembro/2024. — [SAP News](https://news.sap.com/?p=225367)
- **Sapphire 2026 (12/05/2026), "Autonomous Enterprise":**
  - SAP Business AI Platform e Joule Studio.
  - SAP Autonomous Suite: mais de 50 Joule Assistants por domínio, orquestrando mais de 200 agentes.
  - "Joule Work": o usuário descreve o resultado que quer em vez de navegar por apps.
  - Ferramentas de migração com agentes que cortariam "mais de 35%" do esforço (alegação da SAP).
  - Clientes RISE recebem 3 assistentes ativados no 1º ano.
  - Parcerias com Anthropic (Claude entre os modelos dos agentes Joule), AWS, Google, Microsoft, NVIDIA e outros.
  - Fonte: [SAP News](https://news.sap.com/2026/05/sap-sapphire-sap-unveils-autonomous-enterprise/)

### Inferences
- A sequência de interfaces sugere um terceiro salto: SAP GUI (transação) → Fiori (app por papel) → Joule (intenção em linguagem natural, agentes executando o processo).
- Desde 2021, o domínio passou a vir menos de vantagem técnica e mais do "lock-in" da base ECC, somado à combinação de prazo de manutenção e pacote RISE.

### Gaps
- Não achei a lista oficial dos "What's New" de 2020–2023 (o visualizador do help.sap.com não foi lido).
- Não encontrei contagem oficial de clientes S/4HANA ativos em 2025–2026.
- Não confirmei com fonte primária a data exata de lançamento do GROW (lembrança: maio/2023).

## 6. Fim da manutenção do ECC (2027) e situação em 2026

### Takeaway
A manutenção principal do ECC 6.0 (EhP 6–8) termina em 31/12/2027. Há manutenção estendida até 2030 (+2%) e uma opção paga na nuvem privada para 2031–2033. Em 2026, cerca de metade dos usuários germanófonos ainda planeja passar de 2027, e a SAP está cerca de € 2 bilhões abaixo da meta de migração para a nuvem.

### Cited Findings
- **Prazos de manutenção:**
  - Principal até 31/12/2027.
  - Estendida opcional de 2028 a 2030, com 2% a mais sobre a base de manutenção.
  - Depois disso, "customer-specific maintenance".
  - Fontes: [SAPinsider](https://sapinsider.org/blogs/sap-support-deadlines-2027-2030-2033/); [The Register 01/2025](https://www.theregister.com/2025/01/28/sap_extends_support_deadline/)
- **Opção 2031–2033 ("SAP ERP, private edition, transition option"):**
  - Assinatura comprável a partir de 2028, para uso entre 2031 e 2033.
  - Exige migrar para a Private Edition em HANA até o fim de 2030.
  - A SAP afirma que isso não é extensão da manutenção principal; o SAPinsider a descreve como extensão.
  - Fontes: [Forrester](https://www.forrester.com/blogs/sap-offers-on-prem-erp-customers-additional-3-year-support-till-2033-with-conditions); [E3 Magazine](https://e3mag.com/en/deadline-extension-for-ecc-6-0-until-2033/)
- **Alternativa de terceiros:** a Rimini Street oferece suporte para ECC 6.0 e S/4HANA até 2040. — [The Register 06/2025](https://www.theregister.com/2025/06/20/rimini_street_sap_ecc/)
- **Pesquisa DSAG 2026** (198 respondentes, 08/12/2025 a 21/01/2026):
  - 54% ainda usam ECC ou Business Suite.
  - Dos que ainda investem em ECC, 49% planejam migrar até o fim de 2030 e 37% até 2027.
  - Fontes: [The Register 02/2026](https://www.theregister.com/2026/02/27/dsag_ecc_sap/); [DSAG](https://dsag.de/presse/dsag-investment-report-2026-companies-are-investing-more-selectively-ai-is-becoming-established-cloud-computing-is-being-put-to-the-test/); [Constellation](https://www.constellationr.com/insights/news/dsag-sap-customer-spending-selective-ai-drags)
- **Meta de nuvem:** a SAP está cerca de € 2 bilhões abaixo da meta de levar usuários de ERP para a nuvem. Presidente da DSAG: "The main problem is a business case of moving to S/4HANA." — [The Register 03/2026](https://www.theregister.com/2026/03/19/sap_2b_off_target/)
- **Resultados 2025:** a SAP fechou 2025 com cerca de € 21 bilhões de receita de nuvem e € 8,2 bilhões de fluxo de caixa livre (fonte secundária). — [Business News Today](https://business-news-today.com/sap-ends-2025-with-e21bn-cloud-revenue-e8-2bn-free-cash-flow-and-outlines-2026-acceleration/)

### Inferences
- O prazo de 2027 é a principal alavanca comercial da SAP para o RISE. A resistência mostra que, para muitos clientes, o ganho funcional não justifica sozinho o custo da migração.

### Gaps
- Não encontrei a contagem global oficial de clientes que ainda estão no ECC.

## 7. Críticas e fracassos (para equilíbrio)

### Takeaway
Implantações SAP têm histórico de projetos caros e fracassos públicos, com causas que misturam o encaixe do processo da empresa ao padrão SAP e a gestão do projeto. A Lidl cancelou o eLWIS em 2018, depois de um gasto estimado (não oficial) em cerca de € 500 milhões. Na Revlon, falhas no go-live levaram a cerca de US$ 64 milhões em pedidos não entregues e a ações de investidores.

### Cited Findings
- **Lidl (eLWIS):**
  - Projeto SAP para substituir o sistema próprio de gestão de mercadorias, interrompido em julho/2018; a Lidl voltaria ao sistema antigo.
  - O valor de ~€ 500 milhões é estimativa do Lebensmittel Zeitung com base em observadores do setor; Lidl e SAP não confirmaram.
  - Causa citada: a Lidl valorava o estoque pelo preço de compra, ao contrário do padrão SAP (preço de venda no varejo).
  - Fontes: [Computerwoche](https://www.computerwoche.de/article/2777764/lidl-stoppt-millionenschweres-sap-projekt-fuer-warenwirtschaft.html); [Consultancy.uk](https://www.consultancy.uk/news/18243/lidl-cancels-sap-introduction-having-sunk-500-million-into-it); [Computer Weekly](https://www.computerweekly.com/news/252446965/Lidl-dumps-500m-SAP-project)
  - Orçamento de € 180 milhões: não verificado.
  - A Panorama Consulting atribui o fracasso a gestão e preparação, e não a falha do software. — [Panorama](https://www.panorama-consulting.com/lidl-erp-failure/)
- **Revlon:**
  - No 2º trimestre de 2018, atribuiu cerca de US$ 30 milhões de queda de vendas a "SAP service level disruptions" (problemas na implantação do ERP).
  - Ação coletiva de 2019: cerca de US$ 64 milhões em embarques não atendidos.
  - Pelo menos três ações de investidores.
  - Fonte: [The Register 12/2019](https://www.theregister.com/2019/12/12/erp_disaster_zone_the_mostly_costly_failures_of_the_past_decade/)
- **Crítica estrutural:** grupos de usuários (DSAG) questionam o "business case" da migração para o S/4HANA e a pressão pela nuvem. — [The Register 03/2026](https://www.theregister.com/2026/03/19/sap_2b_off_target/); [The Register DSAG/RISE 2025](https://www.theregister.com/2025/03/25/rise_with_sap_dsag/)

### Inferences
- O padrão dos fracassos é recorrente: o cliente força o software a reproduzir um processo próprio (customização pesada) ou subestima a mudança organizacional. É o lado de trás da proposta "melhores práticas embutidas" que fez a SAP dominar.

### Gaps
- Não pesquisei outros casos famosos (Hershey 1999, FoxMeyer, Haribo, Lumber Liquidators) por limite de tempo. Hershey 1999, que caiu no Halloween e coincide com o Y2K, seria um bom exemplo, mas não foi verificado aqui.
