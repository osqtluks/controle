# Evolução dos ERPs da Oracle (Oracle Applications/EBS → aquisições → Fusion → Fusion Cloud ERP com agentes de IA) e NetSuite (1998 → Oracle 2016 → NetSuite AI)

> Situação em dezembro de 2026. Metodologia: buscas na web (págs. oracle.com/news e blogs.oracle.com retornaram HTTP 403 no fetch direto; os dados dessas páginas vieram dos trechos dos buscadores e estão marcados "via busca"). Números de clientes e de fechamento contábil são quase todos **autodeclarados pelo fornecedor** (estudos de caso da Oracle) — tratar como evidência fraca/indicativa.

## Linha do tempo com ANTES vs DEPOIS (marcos principais)

### Takeaway
A Oracle passou de pacotes on-premise com upgrades grandes e raros (11i → R12 levou ~7 anos) para uma nuvem com atualização obrigatória trimestral (25A…26D) e, desde 2024, agentes de IA embutidos. O NetSuite (1998) inaugurou o ERP "pelo navegador" para empresas médias que viviam de QuickBooks + planilhas, e virou a linha de mid-market da Oracle após a compra de US$ 9,3 bi em 2016.

### Cited Findings

**1. Oracle Applications / Oracle Financials (1987–1988)**
- Data em conflito: uma cronologia diz "agosto de 1987: Oracle funda sua divisão de Applications"; outra diz que em 1988 a Oracle lançou seu primeiro pacote ERP, o Oracle Financials — [orafaq / cronologias de terceiros via busca](https://www.orafaq.com/wiki/E-Business_Suite); [askhareesh](https://www.askhareesh.com/2015/05/oracle-history-and-erp-versions.html). **Não confirmado em fonte primária da Oracle** — usar "1987/1988".
- Versões pré-11i: Applications 10.7 NCA (Network Computing Architecture) e Release 11 (11.0.3) — [Oracle EBS Tech blog](https://blogs.oracle.com/ebstech/products-and-families-and-versions-oh-my).
- ANTES: contabilidade em mainframe/sistemas próprios ou pacotes isolados por departamento. DEPOIS: pacote financeiro rodando sobre o banco relacional Oracle, cliente-servidor. (Inferência; sem fonte quantitativa.)

**2. E-Business Suite 11i (maio de 2000)**
- Cronologias dão "maio de 2000: Release 11i"; versões 11.5 a 11.5.10.2 — [orafaq](https://www.orafaq.com/wiki/E-Business_Suite); [oraclescmtk](https://oraclescmtk.wordpress.com/2016/11/04/oracle-e-business-suite-application-history-erp-versions-and-release-time-lines/).
- Patches vinham em "Rollup Patchsets" (RUP) / consolidated updates (11.5.10 CU1, CU2) — [Oracle EBS Tech blog](https://blogs.oracle.com/ebstech/products-and-families-and-versions-oh-my).
- Premier Support do 11i terminou em novembro de 2010 — [Protelo (via busca)](https://blog.proteloinc.com/oracle-ebs-support-migration-guide).
- ANTES: módulos cliente-servidor instalados em cada estação. DEPOIS: suíte integrada "e-business" acessada pela internet (browser/Forms), banco único. 

**3. EBS Release 12 (31/jan/2007), 12.1 (maio/2009), 12.2 (set/2013)**
- "a release base do R12 (12.0) foi lançada em 31 de janeiro de 2007"; 12.1 em maio de 2009; 12.2 em setembro de 2013, migrando a camada intermediária para Fusion Middleware/WebLogic — [orafaq](https://www.orafaq.com/wiki/E-Business_Suite). Uma fonte secundária fala em 2006 para o R12 — conflito; preferir jan/2007.
- 12.1.1 lançada no início de maio de 2009 — [Oracle EBS Tech blog](https://blogs.oracle.com/ebstech/?p=3347). Oracle publicou guias de upgrade separados 11i→12.1 e 11i→12.2 — [docs.oracle.com](https://docs.oracle.com/cd/E51111_01/current/acrobat/122upg11i.pdf).
- Suporte: Premier Support do 12.2 estendido "até pelo menos 2036" — [Oracle EBS blog](https://blogs.oracle.com/ebs/oracle-ebusiness-suite-122-premier-support-extended-through-at-least-2036); depois "pelo menos 2037", e desde junho de 2018 a Oracle estende +1 ano a cada ano — [Oracle PDF 2037](https://www.oracle.com/a/ocom/docs/applications/ebusiness/ebs-122-premier-support-extended-through-at-least-2037.pdf); [Oracle EBS Support](https://www.oracle.com/support/premier/software/ebs/). Relato (via busca) de que em março de 2026 foi estendido até pelo menos dezembro de 2037.
- ANTES vs DEPOIS (modelo on-premise): cada salto de versão (11i 2000 → R12 2007 → 12.2 2013) era um **projeto de upgrade** de meses/anos, com guia próprio, reteste de customizações e janela de parada. Intervalo 11i→R12 ≈ 7 anos (calculado das datas acima).

**4. Aquisições: PeopleSoft (+JD Edwards) e Siebel (2004–2006)**
- PeopleSoft: acordo anunciado em dezembro de 2004, ~US$ 10,3 bi (US$ 26,50/ação), fechamento previsto para o fim de janeiro de 2005 — [NBC News](https://www.nbcnews.com/news/amp/wbna6705516); [BetaNews](https://betanews.com/article/Oracle_Buys_PeopleSoft_for_103_Billion/1102951665); retrospectiva de 20 anos — [The Register](https://www.theregister.com/2025/01/02/twenty_years_since_oracle_bought_peoplesoft/).
- JD Edwards veio "de carona": a PeopleSoft havia comprado a JD Edwards (oferta ~US$ 1,7 bi, concluída em julho de 2003) — via busca; [Educause](https://library.educause.edu/resources/2004/1/oracle-buys-peoplesoft-for-$10-billion). (Ano 2003 é inferido do contexto; confirmar.)
- Siebel: anunciada em setembro de 2005, US$ 10,66/ação ≈ US$ 5,85 bi, fechamento previsto para o início de 2006 — [eWeek](https://www.eweek.com/enterprise-apps/oracle-will-buy-siebel-for-5.85-billion/). Data exata de fechamento não confirmada nesta pesquisa.
- Por que importou: a Oracle passou a ter 4+ linhas de aplicativos (EBS, PeopleSoft, JDE, Siebel) e prometeu "Applications Unlimited" (continuar evoluindo as linhas antigas) enquanto construía o Fusion como sucessor — [eWeek](https://www.eweek.com/de/enterprise-apps/oracle-unlimited-applications-program-stretches-beyond-fusion/); [InfoWorld](https://www.infoworld.com/article/2297078/oracle-urges-erp-users-to-upgrade-to-ebs-12-1.html).

**5. Fusion Applications: anunciado em 2005, GA em outubro de 2011**
- "Anunciado pela primeira vez em 2005, o projeto Fusion sofreu longos atrasos"; desenvolvimento começou ~2004 — [Computerworld](https://www.computerworld.com/article/1437266/oracle-makes-fusion-applications-available.html); [InfoWorld](https://www.infoworld.com/article/2309075/oracle-fusion-applications-are-finally-generally-available-2.html).
- GA anunciada por Steve Miranda na OpenWorld de outubro de 2011, após "controlled release" para ~200 clientes no início do ano — [InfoWorld](https://www.infoworld.com/article/2309075/oracle-fusion-applications-are-finally-generally-available-2.html); [PCWorld](https://www.pcworld.com/article/477125/oracle_fusion_applications_are_finally_generally_available.html); [SiliconANGLE](https://siliconangle.com/?p=73276).
- Ressalva: Chris Leone: "todos os Fusion Apps são GA, mas sob disponibilidade controlada"; liberação lenta na Ásia-Pacífico — [iTnews](https://www.itnews.com.au/news/oracle-controls-fusion-release-in-australia-275950); [ISG](https://research.isg-one.com/analyst-perspectives/2011/10/07/apps-hard-to-find-at-oracle-open-world).
- Crítica: ~6 anos entre anúncio e GA; o plano de 2010 previa GA no 1º tri fiscal (jun–ago/2011), escorregou — [DLT](https://dlt.com/blog/2011/01/05/oracle-fusion-applications-oow-2010-recap-part-iv).

**6. Fusion Cloud ERP com atualizações trimestrais (nomenclatura AA + letra, ex. 20A…26D)**
- Nomenclatura: 1ª release do ano = 26A, depois 26B, 26C, 26D — [Oracle Fusion Insider (via busca)](https://blogs.oracle.com/fusioninsider/post/quarterly-updates-made-easy).
- Calendário: ambientes de teste atualizados na 1ª sexta-feira do mês de update; produção duas semanas depois, na 3ª sexta-feira; janela de 2 semanas para testar e decidir opt-in de funcionalidades — [Oracle Fusion Insider (via busca)](https://blogs.oracle.com/fusioninsider/a-guide-to-fusion-apps-environment-refreshes-updates).
- Updates trimestrais são **obrigatórios e não podem ser pulados**; correções e mudanças "ready-for-use" entram automaticamente; outras funções são opt-in — [Oracle Fusion Insider (via busca)](https://blogs.oracle.com/fusioninsider/post/quarterly-updates-made-easy).
- Três coortes de atualização: fev-mai-ago-nov, mar-jun-set-dez, abr-jul-out-jan — [Oracle (via busca)](https://blogs.oracle.com/fusioninsider/?p=526). Exceções por produto (ex.: Field Service usa 4ª sexta) — [docs.oracle.com](https://docs.oracle.com/en/cloud/saas/field-service/fauoc/c-defaultUpdateSchedule.html).
- **ANTES vs DEPOIS:** EBS = upgrade de versão a cada ~6–7 anos como projeto próprio (11i 2000 → R12 2007 → 12.2 2013), cliente escolhe quando (ou se) atualiza. Fusion Cloud = 4 releases/ano empurradas pela Oracle, teste de 2 semanas, ninguém fica em versão velha; a dívida de upgrade vira rotina de regressão trimestral.
- Data de início exata do ciclo trimestral (antes eram releases numeradas, ex. R13) **não confirmada** nesta pesquisa.

**7. Fechamento contábil mais rápido / "continuous close" (evidência quantitativa, autodeclarada)**
- Atlassian: fechamento mensal de 7 para 3 dias com 70+ automações; fechamento AR/AP em 30 minutos — [Oracle customer story](https://www.oracle.com/customers/atlassian/).
- Flecha Amarilla: fechamento de 20 para 5 dias (75% mais rápido) — [Oracle](https://www.oracle.com/customers/flecha-amarilla/).
- Paquetexpress: de até 12 dias para 3 (−85%) — [Oracle](https://www.oracle.com/customers/paquetexpress/).
- SKY: −40% no tempo de fechamento mensal — [Oracle](https://www.oracle.com/customers/sky).
- Oracle diz fechar os próprios livros e divulgar resultados 10 dias após o fim do trimestre — [Oracle infográfico](https://www.oracle.com/a/ocom/docs/cloud/erp-ten-days-to-release-earnings-infographic.pdf); [Oracle Modern Finance blog](https://blogs.oracle.com/modernfinance/post/why-oracle-closes-its-books-more-than-twice-as-fast-as-sap-and-workday).

**8. Agentes de IA no Fusion (2024–2026)**
- Set/2024 (CloudWorld 2024): Oracle anuncia agentes de IA em Fusion Applications — [Oracle press release (via busca)](https://www.oracle.com/in/news/announcement/ocw24-oracle-ai-agents-help-organizations-achieve-new-levels-of-productivity-2024-09-11/).
- 15/out/2025 (Oracle AI World): novos agentes de ERP/EPM — Payables Agent (lê faturas de e-mail, portais, EDI/e-invoicing e PDF e casa com pedido/recebimento), Ledger Agent, Planning Agent, Payments Agent; criados com o Oracle AI Agent Studio; descritos como integrados "sem custo adicional"; Oracle cita 11.000 organizações usando Fusion Cloud ERP — [Oracle press release (via busca)](https://www.oracle.com/news/announcement/ai-world-oracle-ai-agents-help-finance-leaders-accelerate-business-insights-and-boost-efficiency-2025-10-15/); [Oracle](https://www.oracle.com/news/announcement/ai-world-oracle-advances-enterprise-ai-with-new-agents-across-fusion-applications-2025-10-15/).
- 26/out/2026 (Oracle AI World): "aplicações agênticas" — Fusion Companion (funciona via ferramentas como ChatGPT), Fusion Agentic Home (usuário define objetivo, delega a agentes e acompanha até a conclusão), 25 aplicações agênticas em ERP/HCM/SCM/CX, AI Agent Studio com observabilidade, medição de ROI e controles de segurança — [Oracle press release (via busca)](https://www.oracle.com/news/announcement/ai-world-oracle-advances-outcome-driven-ai-across-fusion-applications-2026-10-26/). O mesmo texto cita uma família de agentes "Claw-powered" que não foi explicada — **não confirmado**.
- ANTES vs DEPOIS: antes, analista de contas a pagar digitava/conferia nota a nota (3-way match manual) e o fechamento dependia de planilhas de conciliação; depois, agente lê a fatura, faz o match e só escala exceções.

**9. NetSuite (NetLedger 1998 → NetSuite → Oracle 2016)**
- Fundada como NetLedger por Evan Goldberg em 1998, após uma ligação de 5 minutos com Larry Ellison sobre vender software pela internet; escritório em cima de um salão de cabeleireiro em San Mateo (CA); dinheiro inicial de Ellison e ex-funcionários da Oracle — [Business Insider](https://www.businessinsider.in/how-a-five-minute-phone-call-with-oracles-larry-ellison-led-to-the-creation-of-the-first-cloud-software-company-and-a-9-3-billion-acquisition/articleshow/68622633.cms); [NetSuite "What is NetSuite"](https://www.netsuite.com/portal/resource/articles/erp/what-is-netsuite.shtml).
- Mudança de nome para NetSuite: 2002 (site NetSuite) vs set/2003 (Wikipedia, Business Insider) — **conflito** — [Wikipedia](https://en.wikipedia.org/wiki/NetSuite).
- Descrita como "a primeira empresa de software em nuvem", cerca de um mês antes da Salesforce — [Business Insider](https://www.businessinsider.in/how-a-five-minute-phone-call-with-oracles-larry-ellison-led-to-the-creation-of-the-first-cloud-software-company-and-a-9-3-billion-acquisition/articleshow/68622633.cms) (alegação de marketing/jornalística).
- IPO em 2007: US$ 161 mi, 6,2 mi de ações a US$ 26 — [Houseblend (secundária)](https://www.houseblend.io/articles/netsuite-history-saas-erp-oracle-acquisition).
- OneWorld: lançado em setembro de 2008 — multi-idioma, multimoeda, multi-subsidiária, para médias empresas multinacionais — [Moor Insights](https://moorinsightsstrategy.com/research-notes/research-note-how-netsuite-has-shaped-the-saas-and-cloud-erp-landscape/); [FinanSys](https://finansys.com/blog/brief-history-of-netsuite/).
- SuiteCloud: plataforma para desenvolvedores/parceiros, "introduzida até 2009" — [Moor Insights](https://moorinsightsstrategy.com/research-notes/research-note-how-netsuite-has-shaped-the-saas-and-cloud-erp-landscape/). Data de lançamento do SuiteScript **não confirmada**.
- ~2011: 12.000+ organizações — [apresentação NetSuite (SlideShare)](https://www.slideshare.net/slideshow/net-suitecrmcustomerpresentation1/20486096).
- Aquisição: oferta anunciada em 28/jul/2016 por ~US$ 9,3 bi; concluída em novembro de 2016; Ellison tinha ~40% da NetSuite; T. Rowe Price se opôs alegando conflito de interesses — [Wikipedia](https://en.wikipedia.org/wiki/NetSuite); [Business Insider](https://www.businessinsider.in/how-a-five-minute-phone-call-with-oracles-larry-ellison-led-to-the-creation-of-the-first-cloud-software-company-and-a-9-3-billion-acquisition/articleshow/68622633.cms). Oracle prometeu não mudar preços/estrutura do NetSuite — [eWeek](https://www.eweek.com/enterprise-apps/oracle-says-it-won-t-change-netsuite-product-prices-structure).
- Hoje: 43.000+ clientes; receita de NetSuite Cloud ERP de US$ 1,1 bi no 3º tri fiscal 2026 da Oracle (+14% em USD) — [Zacks/Nasdaq](https://www.nasdaq.com/articles/oracles-netsuite-division-focus-will-it-boost-revenue-growth). (Em 2025 materiais Oracle citavam ~40.000 — [Houseblend](https://www.houseblend.io/articles/pdfs/oracle-q4-2025-earnings-netsuite-cloud-erp-a49fd203c93f6a14.pdf).)
- ANTES vs DEPOIS (consolidação): antes, cada subsidiária com seu QuickBooks/sistema local e consolidação em planilha (conversão de moeda, eliminações intercompany à mão); depois, OneWorld com um único ledger em nuvem multi-subsidiária/multimoeda e consolidação em tempo real.

**10. NetSuite AI (2025–2026)**
- SuiteWorld, 7/out/2025: NetSuite Next (nova geração, com "Ask Oracle" em linguagem natural; disponibilidade inicial na América do Norte em até 12 meses; sem migração) e AI Connector Service (baseado em MCP — Model Context Protocol; cliente escolhe o modelo de IA e define que dados ele acessa) — [Oracle press release](https://www.oracle.com/in/news/announcement/sw25-netsuite-launches-netsuite-next-2025-10-07/); [Oracle SuiteCloud AI](https://www.oracle.com/in/news/announcement/sw25-netsuite-expands-suitecloud-platform-new-ai-innovation-2025-10-07/); Nucleus diz que o conector permite usar provedores externos como OpenAI e Anthropic e que GA viria em 12–18 meses — [Nucleus Research](https://nucleusresearch.com/wp-content/uploads/2025/11/z194-SuiteWorld-2025-updates-and-announcements.pdf).
- NetSuite 2026.1: Bill Capture usa modelo generativo da OCI para extrair valores de faturas de fornecedor (Intelligent Bill Capture só em contas selecionadas hospedadas nos EUA); Text Enhance com botão único — [NetSuite 2026.1 Release Notes](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/chapter_N3944673.html); destaque "AI close and cash management, agentes de IA para planejamento e conciliação" — [NetSuite artigo 2026.1](https://www.netsuite.com/portal/resource/articles/financial-management/netsuite-2026-1-features-new-ai-close-and-cash-management-ai-agents-for-planning-and-reconciliation-and-more.shtml).

### Inferences
- O padrão de "ANTES vs DEPOIS" da Oracle é duplo: (a) do upgrade como projeto plurianual para a atualização como rotina trimestral; (b) do trabalho manual de back-office para agentes que tratam o fluxo e escalam exceções.
- Applications Unlimited + EBS suportado até 2037+ mostra que a migração ao Fusion é lenta: a Oracle mantém duas gerações vivas por décadas.

### Gaps
- Data primária (oracle.com) de 1987 vs 1988 para Oracle Financials.
- Data exata em que o Fusion SaaS adotou cadência trimestral (sequência R11→R13→19A…); nomenclatura "20A" não verificada diretamente.
- Data de fechamento da Siebel e de lançamento do SuiteScript.

## Por que o "ERP como serviço" do NetSuite em 1998 foi radical e o que ele substituiu?

### Takeaway
Em 1998 ERP significava licença perpétua, servidor próprio e implantação longa — coisa de grande empresa. NetLedger/NetSuite entregou contabilidade/ERP pelo navegador, por assinatura, com o fornecedor operando o sistema; o público eram empresas que viviam de QuickBooks + planilhas.

### Cited Findings
- Ideia nasceu de conversa sobre "vender software pela internet"; tratada como primeira empresa de software em nuvem — [Business Insider](https://www.businessinsider.in/how-a-five-minute-phone-call-with-oracles-larry-ellison-led-to-the-creation-of-the-first-cloud-software-company-and-a-9-3-billion-acquisition/articleshow/68622633.cms).
- O que substituía (visão do próprio NetSuite): QuickBooks limita o acesso, então dados vitais ficam em planilhas; empresas em crescimento estouram limite de usuários e de armazenamento — [NetSuite "Outgrowing QuickBooks"](https://www.netsuite.com/portal/resource/articles/erp/outgrowing-quickbooks.shtml). Firma de contabilidade: limitações do QuickBooks levam a dependência excessiva de planilhas, trilhas de auditoria fracas e fechamentos longos — [CBIZ](https://www.cbiz.com/insights/article/the-hidden-costs-of-outgrowing-quickbooks-and-xero-why-organizations-turn-to-netsuite).
- Atualizações: novas funcionalidades liberadas automaticamente a todas as contas duas vezes por ano, a maioria sem custo — [NetSuite release highlights](https://www.netsuite.com.au/portal/au/products/newrelease.shtml).
- Survey TechValidate: 90% dizem ter acertado ao trocar QuickBooks por NetSuite (autosselecionado, fraco) — via [NetSuite QuickBooks page](https://www.netsuite.com/portal/solutions/quickbooks.shtml).

### Inferences
- Radical por três motivos: sem servidor/TI do cliente; uma única base em nuvem (multi-tenant) em vez de cópias locais; upgrade feito pelo fornecedor para todos ao mesmo tempo (2x/ano) — o mesmo modelo que a Oracle só adotaria no próprio ERP de grande porte uma década depois.

### Gaps
- Preço/assinatura de 1998–2000 e número de clientes iniciais não encontrados.

## O que o modelo trimestral do Fusion mudou vs upgrades do EBS?

### Takeaway
Saiu o "projeto de upgrade" escolhido pelo cliente a cada ~6–7 anos; entrou o update obrigatório 4x/ano, com teste em 2 semanas e funcionalidades novas opt-in.

### Cited Findings
- Teste na 1ª sexta, produção na 3ª sexta, 2 semanas para testar/opt-in; obrigatórios — [Oracle Fusion Insider](https://blogs.oracle.com/fusioninsider/a-guide-to-fusion-apps-environment-refreshes-updates); [Quarterly updates made easy](https://blogs.oracle.com/fusioninsider/post/quarterly-updates-made-easy).
- EBS: 11i (2000) → R12 (jan/2007) → 12.2 (set/2013), com guias de upgrade dedicados — [orafaq](https://www.orafaq.com/wiki/E-Business_Suite); [Oracle upgrade guide 11i→12.2](https://docs.oracle.com/cd/E51111_01/current/acrobat/122upg11i.pdf).
- Hoje o EBS também é "Continuous Innovation" no 12.2 (sem novo R13), com suporte estendido ano a ano — [Oracle PDF 2037](https://www.oracle.com/a/ocom/docs/applications/ebusiness/ebs-122-premier-support-extended-through-at-least-2037.pdf).

### Inferences
- Benefício: ninguém fica preso em versão antiga, e funcionalidades (incl. IA) chegam a todos rapidamente. Custo: teste de regressão permanente e menos controle do cliente sobre o momento da mudança.

### Gaps
- Nenhum dado independente de custo/duração médio de upgrade EBS (ex.: meses, US$) foi encontrado.

## Destaques dos "What's New" recentes do Fusion (2023–2026) e onde estão as release notes públicas

### Takeaway
As notas são públicas: Oracle Cloud Applications Readiness ("What's New" por release e por área) e NetSuite Release Notes no Help Center. Roadmaps detalhados ficam atrás de login (Customer Connect).

### Cited Findings
- Readiness site é a fonte principal de novidades, organizado por família e área (ex.: Accounting Hub 26A, Common Technologies 26B) — [Readiness ERP](https://docs.oracle.com/en/cloud/saas/readiness/erp.html); [Accounting Hub 26A](https://docs.oracle.com/en/cloud/saas/readiness/erp/26a/ah26a/index.html); [Common 26B](https://docs.oracle.com/en/cloud/saas/readiness/common/26b/common26b/index.html); [Readiness news](https://docs.oracle.com/en/cloud/saas/readiness/news.html).
- Roadmaps no Oracle Cloud Customer Connect (login) — [Fusion Insider roadmaps](https://blogs.oracle.com/fusioninsider/post/roadmaps).
- 26A ERP (fonte terceira, a conferir): agentes "Source-to-Settle Assurance Advisor" e "Record-to-Report Assurance Advisor" — [DEV Community](https://dev.to/rapidflowinc/oracle-just-dropped-its-26a-roadmap-heres-whats-actually-changing-for-erp-hcm-scm-and-cx-ajf).
- Agentes Payables/Ledger/Planning/Payments (out/2025) e aplicações agênticas + Fusion Companion (out/2026) — ver marco 8.
- NetSuite release notes públicas (ex.: 2026.1) — [NetSuite 2026.1 Release Notes](https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/chapter_N3944673.html).

### Inferences
- Os destaques mais impactantes 2024–2026 são automação de contas a pagar (captura + match), agentes de razão/conciliação para fechamento e o "Agent Studio" para o cliente criar agentes.

### Gaps
- Não consegui ler o conteúdo da página Readiness (sem lista de releases no fetch); termos "Intelligent close" e "Adaptive Intelligence" (marca antiga ~2017–2019) não verificados nesta rodada. Conteúdo 2023–2024 específico dos What's New não coletado.

## Críticas e limitações

### Takeaway
Fusion atrasou ~6 anos e saiu em "disponibilidade controlada"; a Oracle mantém EBS/PeopleSoft/JDE vivos por décadas (migração lenta); NetSuite recebe queixas de aumentos fortes na renovação.

### Cited Findings
- Fusion: anunciado 2005, GA out/2011, "controlled availability" — [Computerworld](https://www.computerworld.com/article/1437266/oracle-makes-fusion-applications-available.html); [iTnews](https://www.itnews.com.au/news/oracle-controls-fusion-release-in-australia-275950).
- EBS 12.2 Premier Support até pelo menos 2037, estendido ano a ano — [Oracle](https://www.oracle.com/support/premier/software/ebs/).
- NetSuite pricing: usuários em fórum relatam renovação com "aumento de 100%" — [Oracle NetSuite community](https://community.oracle.com/netsuite/english/discussion/4215608/time-to-renew-my-netsuite-contract-wait-what-100-price-increase); consultoria de licenciamento: sem teto negociado, aumentos de 8–15%/ano — [Oracle Licensing Experts](https://oraclelicensingexperts.com/white-papers/oracle-netsuite-licensing-guide/); Gartner (mai/2025) "NetSuite Licensing Risks: Beware of Hidden Costs and Price Increases" (só título) — [Gartner](https://www.gartner.com/en/documents/6527602); concorrente Acumatica fala em aumentos próximos de 100% (viés) — [Acumatica](https://www.acumatica.com/blog/thinking-of-leaving-netsuite-choosing-the-right-cloud-erp-solution/).
- Crescimento do NetSuite (+14%) abaixo do crescimento de nuvem da SAP (+23%) — [Zacks/Nasdaq](https://www.nasdaq.com/articles/oracles-netsuite-division-focus-will-it-boost-revenue-growth).
- Updates trimestrais obrigatórios não podem ser pulados — [Oracle Fusion Insider](https://blogs.oracle.com/fusioninsider/post/quarterly-updates-made-easy).
- Aquisição NetSuite: conflito de interesse (Ellison ~40%), oposição da T. Rowe Price — [Wikipedia](https://en.wikipedia.org/wiki/NetSuite).

### Inferences
- Todos os ganhos de fechamento citados são estudos de caso do fornecedor; não há benchmark independente.

### Gaps
- Nenhuma análise independente (Diginomica etc.) sobre adoção real dos agentes de IA nem sobre custo das aplicações agênticas de 2026.
