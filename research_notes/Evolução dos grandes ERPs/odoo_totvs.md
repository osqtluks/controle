# Evolução histórica de dois ERPs: Odoo e TOTVS (marcos, antes vs depois, números)

Notas de pesquisa. Data de referência: dezembro de 2026. Cada fato tem URL; o que não tem fonte confirmada está marcado como **[NÃO CONFIRMADO]** ou listado em "Lacunas". Muitas fontes de produto são do próprio fornecedor (Odoo, TOTVS) ou de parceiros/concorrentes, e isso está sinalizado.

---

## 1. Como o modelo modular e open source do Odoo mudou o acesso de pequenas empresas ao ERP?

### Conclusão
O Odoo saiu de um projeto pessoal (TinyERP, 2005) e virou uma suíte modular "tudo em um" com núcleo open source (Community, LGPLv3) e camada paga (Enterprise, open core desde a v9). Em 2025 a própria empresa projetava cerca de €650 milhões de faturamento e anunciava cerca de 7.000 funcionários. Para a pequena empresa, a mudança foi trocar vários programas separados e integrados na mão, ou um ERP grande e caro, por um sistema só, onde instalar um app novo já o liga aos dados dos outros (contatos, produtos, contabilidade). Em troca, cresce a dependência das partes pagas.

### Marcos (data, o que mudou, antes vs depois)

**Fevereiro de 2005: TinyERP (Fabien Pinckaers, Bélgica)**
- O que mudou: Pinckaers cria o software, com primeira versão listada em fevereiro de 2005 — [Wikipedia](https://en.wikipedia.org/wiki/Odoo). Uma fonte de parceiro fala em início do desenvolvimento em março de 2002 e lançamento em 2005 — [Cybrosys](https://www.cybrosys.com/blog/odoo-the-journey-from-tinyerp-to-odoo). Trate 2002 como dado isolado.
- Antes: pequenas e médias empresas tinham dois caminhos: ERP proprietário caro (SAP, Oracle e outros), com licença e implantação longas, ou planilhas e programas soltos.
- Depois: um ERP de código aberto que se podia baixar e usar sem pagar licença.

**2008: renomeado para OpenERP**
- O que mudou: o nome muda para OpenERP — [Wikipedia](https://en.wikipedia.org/wiki/Odoo). O motivo citado é que "Tiny" atrapalhava a venda para empresas grandes, sobretudo nos EUA — [Fórum Odoo](https://www.odoo.com/forum/help-1/odoo-why-this-new-name-52284).
- Escala na época, segundo a própria empresa: "1.000 instalações por dia", o "software de gestão mais instalado do mundo", e faturamento mensal multiplicado por 10 em cerca de dois anos — [blog Odoo](https://odoo.com/blog/5/post/56). É marketing, não número auditado. Mais de 100 funcionários em 2010 — [Wikipedia](https://en.wikipedia.org/wiki/Odoo).

**Maio de 2014: renomeado para Odoo (versão 8)**
- O que mudou: o comunicado de imprensa diz que a troca de nome reflete a expansão para CMS, e-commerce e PDV, além do ERP, e anuncia captação de US$ 10 milhões — [Odoo press release 2014](https://www.odoo.com/pt_PT/page/press-release-2014). O nome não tem significado específico — [Fórum Odoo](https://www.odoo.com/forum/help-1/what-does-odoo-stand-for-52556).
- Antes: OpenERP era visto como ERP de back-office (financeiro, estoque, compras).
- Depois: a loja online, o site e o caixa passam a ser apps do mesmo banco de dados. Uma venda no site gera pedido, baixa estoque e lança na contabilidade sem integração à parte.
- **[NÃO CONFIRMADO]**: que o renome coincidiu exatamente com a v8 vem do brief e é amplamente repetido, mas não achei página oficial que ligue os dois.

**Versão 9.0 (2015): divisão open core em Community e Enterprise**
- O que mudou: a partir da 9.0 a empresa adota open core, com software aberto mais aplicativos empresariais proprietários e SaaS — [Wikipedia](https://en.wikipedia.org/wiki/Odoo). A Community fica sob GNU LGPLv3 e a Enterprise sob licença proprietária — [Wikipedia](https://en.wikipedia.org/wiki/Odoo). A Enterprise é "um pacote de aplicativos extras" sobre a Community — [Packt, Odoo Development Cookbook](https://packtpub.com/en-my/product/odoo-development-cookbook-9781805124276/chapter/chapter-1-installing-the-odoo-development-environment-1/section/understanding-the-odoo-ecosystem-ch01lvl1sec03).
- Antes: o produto inteiro era aberto, e a receita vinha de serviços e manutenção.
- Depois: o núcleo continua grátis, mas recursos como app de celular, estúdio e alguns módulos de contabilidade e folha ficam só no pago, cobrado por usuário.
- **[NÃO CONFIRMADO]**: mês exato do lançamento da v9 (outubro de 2015, de memória) e a troca de licença AGPL para LGPL nessa transição. Não validei com fonte.

**Loja de apps e ecossistema**
- A página "Sobre" da Odoo diz: 50 aplicativos principais, mais de 50.000 apps da comunidade, mais de 21.000 parceiros, mais de 8.000 funcionários e "mais de 28.000.000" de usuários — [Odoo About](https://www.odoo.com/page/about-us).
- Uma consulta à apps.odoo.com mostrou "54636 Apps found" — [apps.odoo.com](https://apps.odoo.com/apps/modules?data_module=1).
- Mais de 20 mil forks no GitHub, citado como a maior comunidade de desenvolvedores entre ERPs abertos — [Packt](https://packtpub.com/en-my/product/odoo-development-cookbook-9781805124276/chapter/chapter-1-installing-the-odoo-development-environment-1/section/understanding-the-odoo-ecosystem-ch01lvl1sec03). O número é antigo.
- Conflito de números de usuários: "mais de 5 milhões de usuários/clientes" em 2021 — [Wikipedia](https://en.wikipedia.org/wiki/Odoo); "28 milhões" hoje, segundo a própria Odoo — [Odoo About](https://www.odoo.com/page/about-us). O "12 milhões" do brief não foi confirmado.
- Conflito de funcionários: "quase 7.000" na Odoo Experience 2025 — [blog Odoo OXP 2025](https://odoo.com/es/blog/viaje-5/odoo-unveils-its-results-and-ambitious-projects-at-odoo-experience-2025-1857) — contra "8.000+" na página Sobre, que deve ser mais recente.

**Financeiro e valuation**
- 2019: captação de US$ 90 milhões — [Wikipedia](https://en.wikipedia.org/wiki/Odoo).
- 2023: receita de €282 milhões (+33%), mais de 2.200 funcionários e empresa lucrativa — [Wikipedia](https://en.wikipedia.org/wiki/Odoo).
- 2024: rodada secundária de US$ 500 milhões (CapitalG, Sequoia, BlackRock), com valuation de US$ 5,26 bilhões — [Wikipedia](https://en.wikipedia.org/wiki/Odoo).
- 2025: faturamento esperado de €650 milhões e ARR com alta de 42%. Metas: 10.000 funcionários em 2026 e €1 bilhão de receita em 2027 — [blog Odoo OXP 2025](https://odoo.com/es/blog/viaje-5/odoo-unveils-its-results-and-ambitious-projects-at-odoo-experience-2025-1857). Atenção: €282 milhões (2023) e €650 milhões (2025) podem medir coisas diferentes (receita contábil contra "billing"). Não compare como se fosse a mesma série.
- Preço de entrada citado: PDV para restaurante a partir de €19,90 por usuário por mês — [blog Odoo OXP 2025](https://odoo.com/es/blog/viaje-5/odoo-unveils-its-results-and-ambitious-projects-at-odoo-experience-2025-1857).

### Inferências
- O ganho para a pequena empresa vem de três coisas juntas: custo de entrada zero (Community) ou baixo (SaaS por usuário), um banco de dados único em que cada app instalado já se integra, e um mercado de dezenas de milhares de módulos de terceiros para necessidades de nicho. Isso trocou o "compra o ERP e paga integração" por "liga o app".
- Os pacotes por setor (100 tipos de negócio citados em 2025) continuam essa lógica: a empresa não monta o sistema do zero, parte de uma configuração recomendada.
- O crescimento recente (ARR +42% em 2025) sugere que o open core virou motor de receita, não só de adoção.

### Lacunas
- Não achei a data oficial (mês) de cada versão de 8 a 17 em fonte primária.
- Não achei número confiável e auditado de usuários ativos. Os números de usuários são autodeclarados.
- Não achei participação de mercado do Odoo no Brasil.

---

## 2. Quais foram os recursos mais impactantes do Odoo nas versões 14 a 19 (e 20)?

### Conclusão
As versões 14 a 16 trataram sobretudo de contabilidade (reconciliação, relatórios) e da migração para o framework próprio OWL. A 17 trouxe a nova interface. A 18 deu foco em automação e usabilidade. A 19 (setembro de 2025) e a 20 (setembro de 2026) colocam IA no centro: agentes, transcrição, busca em linguagem natural e, na 20, conexão via MCP e cobrança da IA por créditos.

### Achados com fonte
- **Odoo 14**: lista com mais visibilidade de status e próximas atividades, novo desenho dos relatórios financeiros, pagamentos em lote, sincronização com o calendário do Outlook — [Odoo 14 release notes](https://www.odoo.com/odoo-14-release-notes).
- **Odoo 15**: formulário de conta e de moeda refeitos, nova ferramenta de reconciliação, agendamentos, calendário compartilhado, código de barras — [Odoo 15 release notes](https://www.odoo.com/odoo-15-release-notes).
- **Odoo 17**: "New UI design". A visão em grade foi refeita em OWL para ganhar desempenho — [Odoo 17 release notes](https://www.odoo.com/odoo-17-release-notes).
- **Odoo 18**: lançado na Odoo Experience de 2 a 4 de outubro de 2024, com mais de 35.000 participantes e mais de 200 expositores. Destaques: navegação de menus, produção e colaboração — [Solvve, parceiro](https://solvve.odoo.com/blog/blog-4/odoo-18-increasing-the-level-of-automation-and-simplifying-management-like-never-before-21); [release notes 18](https://www.odoo.com/odoo-18-release-notes).
- **Odoo 19**: lançado na Odoo Experience 2025, em Bruxelas, de 18 a 20 de setembro de 2025 — [keynote OXP 2025](https://www.odoo.com/uk_UA/event/odoo-experience-2025-6601/track/opening-keynote-unveiling-odoo-19-8520).
  - Recursos citados por parceiros: agentes de IA para consultar registros, preenchimento de campos por IA, busca em linguagem natural convertida em filtros do Odoo, transcrição e resumo de reuniões, geração de páginas web por prompt, escolha entre a IA do Odoo e o Gemini, leitura de cartão de visita no CRM — [Webkul](https://webkul.com/blog/odoo-19-whats-coming-in-the-2025-release/); [Ventor](https://ventor.tech/odoo/odoo-19-is-coming-ai-automation-and-a-new-ux). São fontes secundárias.
  - Recursos citados pela Odoo: nova folha de pagamento, pacotes por setor (escritórios de contabilidade, restaurantes e hotelaria), PDV com KDS e reservas, faturamento adaptado à fatura eletrônica europeia (Peppol) — [blog Odoo OXP 2025](https://odoo.com/es/blog/viaje-5/odoo-unveils-its-results-and-ambitious-projects-at-odoo-experience-2025-1857).
  - A 16.0 perdeu suporte em setembro de 2025, quando saiu a 19.0 LTS — [Wikipedia](https://en.wikipedia.org/wiki/Odoo).
- **Odoo 20 (setembro de 2026)**: keynote "Start your journey on Odoo 20" na Odoo Experience de 24 a 26 de setembro de 2026, no Brussels Expo — [evento OXP 2026](https://www.odoo.com/event/odoo-experience-2026-9099).
  - IA: passa a consumir créditos IAP. Agentes disparados por ações automáticas e agendadas, que criam e alteram registros e geram imagens. Conexão ao banco via MCP (Model Context Protocol). Insights financeiros na contabilidade. "Topics" passam a se chamar "skills" — [Odoo 20 release notes](https://www.odoo.com/odoo-20-release-notes).
  - Outros: previsão de linhas de fatura de fornecedor, contas-pai no lugar de grupos de contas, novos pacotes por setor (buffet, vinícola), localizações com fatura eletrônica e folha — [Odoo 20 release notes](https://www.odoo.com/odoo-20-release-notes).
- **Antes vs depois da IA (v19/v20)**: antes, o usuário filtrava, digitava e lançava tudo na mão. Depois, pede em linguagem natural, o agente consulta ou cria registros, e a reunião vira resumo e tarefa. O custo passa a ser cobrado por créditos.

### Inferências
- A linha do 14 ao 20 mostra a Odoo trocando a tecnologia de tela (OWL) antes de colocar IA por cima. A interface reativa e unificada é pré-requisito para agentes que agem dentro das telas.
- A cobrança da IA por créditos na v20 é uma nova camada de monetização além da assinatura por usuário.

### Lacunas
- **[NÃO CONFIRMADO]**: OWL introduzido na v14 (2020) e adotado em larga escala na 16/17. É conhecimento comum, mas não validei a versão de estreia com fonte primária. A única referência encontrada é a grade em OWL na v17.
- Release notes da v16 (por exemplo, a planilha Odoo Spreadsheet) não foram lidas.
- Divisão Community vs Enterprise de cada recurso de IA não confirmada.

---

## 3. Como o SPED e a NF-e mudaram o ERP no Brasil, e por que a TOTVS ficou dominante?

### Conclusão
A TOTVS nasceu como Microsiga (1983), voltada a PMEs. Ganhou escala com franquias (1990), abriu capital no Novo Mercado (março de 2006) e consolidou o mercado comprando Logocenter (2005), RM (2006) e Datasul (2008). Isso aconteceu justamente quando NF-e (2006 a 2008) e SPED (Decreto 6.022/2007) tornaram obrigatório ter software que gera, assina e transmite documentos e livros fiscais em XML. A complexidade fiscal brasileira virou barreira de entrada que favorece fornecedor local com escala de atualização legal. Pela pesquisa FGVcia 2024/25, TOTVS e SAP empatam com 34% cada no total da amostra, mas a TOTVS lidera nas médias e pequenas empresas.

### Marcos da TOTVS (fonte principal: [RI TOTVS, Histórico](https://ri.totvs.com/en/the-company/history-and-profile))
- **1983**: Laércio Cosentino e Ernesto Haberkorn fundam a Microsiga Software S.A. para oferecer gestão integrada a pequenas e médias empresas — [RI TOTVS](https://ri.totvs.com/en/the-company/history-and-profile). Antes: as empresas processavam dados em bureaus como a Siga ou em mainframes. Depois: software de gestão para microcomputadores.
- **1989**: fusão Microsiga e Siga, segundo a Wikipedia — [Wikipedia TOTVS](https://en.wikipedia.org/wiki/TOTVS). Não consta no histórico do RI.
- **1990**: início do sistema de franquias para vender e implantar — [RI TOTVS](https://ri.totvs.com/en/the-company/history-and-profile). Explica a capilaridade nas PMEs do interior.
- **1997**: internacionalização (Argentina). **1999**: o fundo Advent investe e é lançada a linguagem ADVPL (Advanced Protheus Language), base do Protheus — [RI TOTVS](https://ri.totvs.com/en/the-company/history-and-profile).
  - **[NÃO CONFIRMADO]**: data exata da passagem do "Siga Advanced" para o "Protheus" no fim dos anos 1990. O RI só confirma a ADVPL em 1999.
- **2005**: a empresa passa a se chamar TOTVS S.A., recompra a fatia da Advent, recebe investimento do BNDESPAR e compra a Logocenter — [RI TOTVS](https://ri.totvs.com/en/the-company/history-and-profile). Conflito: a Wikipedia em inglês trata a Logocenter como fusão — [Wikipedia](https://en.wikipedia.org/wiki/TOTVS) — e outras fontes como a primeira compra — [Mundo Logística](https://mundologistica.com.br/noticias/totvs-vai-as-compras-processo-sem-volta).
- **9 de março de 2006**: IPO na Bovespa, no Novo Mercado — [TI Inside](https://tiinside.com.br/en/09/03/2006/acoes-da-totvs-estreiam-na-bovespa-com-valorizacao-de-546/); [Baguete](https://www.baguete.com.br/noticias/totvs-valoriza-5-na-estreia-na-bovespa). Descrito como a primeira empresa de TI da América Latina a abrir capital — [Wikipedia](https://en.wikipedia.org/wiki/TOTVS). A ação subiu 318% até 2010 — [Baguete](https://www.baguete.com.br/noticias/totvs-valorizou-318-na-bolsa).
- **2006**: compra da RM Sistemas por cerca de R$ 165 milhões — [Wikipedia](https://en.wikipedia.org/wiki/TOTVS); data confirmada pelo [RI TOTVS](https://ri.totvs.com/en/the-company/history-and-profile).
- **2008**: reorganização societária com a Datasul, aprovada em agosto de 2008 pela incorporação das ações na Makira, subsidiária da Totvs. O RI chama de "consolidação do mercado brasileiro de sistemas de gestão" — [TI Inside](https://tiinside.com.br/en/19/08/2008/acionistas-da-totvs-e-da-datasul-aprovam-fusao-das-empresas/); [RI TOTVS](https://ri.totvs.com/en/the-company/history-and-profile).
  - Antes: o mercado nacional estava dividido entre Microsiga/Protheus, RM e Datasul (forte na indústria do Sul), com SAP e Oracle nas grandes.
  - Depois: três das maiores linhas nacionais (Protheus, RM e Datasul, além de Logix via Logocenter) ficam sob uma só empresa.
- **2013**: plataforma fluig. **2015**: modelo de assinatura "TOTVS Intera" e reorganização com a Bematech (varejo). **2017**: lançamento da plataforma de IA Carol. **2018**: Dennis Herszkowicz sucede Cosentino como CEO. **2019**: venda do hardware, follow-on de 27 milhões de ações a R$ 39,50, compra da Consinco e da Supplier, lançamento da Techfin — [RI TOTVS](https://ri.totvs.com/en/the-company/history-and-profile).
- **Números no RI (base 2020)**: "mais de 50% de market share no Brasil", mais de 70 mil clientes, receita líquida de R$ 2,6 bilhões em 2020, cerca de R$ 1,9 bilhão em P&D em cinco anos, cerca de 10.000 pessoas, 52 territórios franqueados — [RI TOTVS](https://ri.totvs.com/en/the-company/history-and-profile). O market share é autodeclarado e a metodologia não é informada.
- **Resultados 2025**: receita recorrente de R$ 4,6 bilhões (+20%) e SaaS+Cloud com alta de 28% — [Central do Varejo](https://centraldovarejo.com.br/?p=37097). Receita líquida de R$ 5,7 bilhões (+17%), cerca de 91% recorrente — [Exame](https://exame.com/revista-exame/contra-a-mare-3/). A soma trimestral sugere perto de R$ 6 bilhões, então confira no release oficial. No 2T26, a recorrente cresceu 15,3% e chegou a 92,8% da receita — [Safra](https://oespecialista.safra.com.br/analise/totvs-resultados-segundo-trimestre-2026/).

### Market share (fonte independente: FGVcia)
- 36ª pesquisa FGVcia (2024/25, 2.672 empresas), ERP no total da amostra: TOTVS 34%, SAP 34%, Oracle 10%, outros 22% — [FGV EAESP, resumo 2025](https://eaesp.fgv.br/sites/default/files/legacy/u68/pesti_fgvcia_resumo_2025.pdf).
- 30ª edição (2018/19): TOTVS 34%, SAP 32%, Oracle 13%, Infor 5%. Nas empresas grandes (mais de 700 "teclados"), SAP 35%, Oracle 26% e TOTVS só 7% — [FGV EAESP](https://pesquisa-eaesp.fgv.br/sites/gvpesquisa.fgv.br/files/arquivos/m2_panorama_do_uso_de_ti_no_brasil_portal_fgv.pdf).
- Contradição a registrar: o RI fala em ">50%" (provavelmente na base de PMEs ou por receita local), enquanto a FGV mostra empate com a SAP na amostra de médias e grandes. As metodologias são diferentes.

### SPED / NF-e: antes vs depois
- **NF-e**: fase operacional com validade jurídica a partir de 15/09/2006 — [SEFAZ-ES](https://sefaz.es.gov.br/historico-3). Obrigatória para combustíveis e cigarros a partir de 1º de abril de 2008 — [Serpro](https://www.serpro.gov.br/menu/noticias/noticias-antigas/o-fisco-os-contribuintes-e-a-nova-era-fiscal). Novas ondas de setores em 2008 e 2009 — [Contábeis](https://www.contabeis.com.br/artigos/966/prudencia-canja-e-nf-e-nao-fazem-mal-a-ninguem/).
  - Uma fonte diz que já era obrigatória em alguns setores em abril de 2007 — [Jornal Contábil](https://jornalcontabil.com.br/noticia/tudo-que-voce-precisa-saber-sobre-nota-fiscal-eletronica/). Divergência não resolvida.
  - Volumes, de fonte não oficial: 663,4 milhões de NF-e autorizadas até o fim de 2009 e cerca de 3,98 bilhões acumulados desde 2006 até 2011 — [Contábeis](https://www.contabeis.com.br/artigos/966/prudencia-canja-e-nf-e-nao-fazem-mal-a-ninguem/).
- **SPED**: criado pelo Decreto nº 6.022, de 22/01/2007, a partir da EC 42/2003 e do II ENAT (2005). Componentes: ECD (contabilidade digital), EFD (ICMS/IPI e Contribuições), ECF, NF-e, CT-e, MDF-e, NFC-e. Objetivos: integrar os fiscos, transmissão única e cruzamento eletrônico de dados — [gov.br/sped](https://www.gov.br/sped/pt-br/assuntos/modernizacao-da-relacao-fisco-contribuinte).
- **Antes**: nota fiscal em papel (talão ou formulário contínuo autorizado pela AIDF), livros fiscais e contábeis impressos ou em formulário e autenticados na Junta, declarações separadas para cada fisco, e fiscalização por amostragem e visita.
- **Depois**: cada venda gera um XML assinado digitalmente e autorizado online pela SEFAZ antes da mercadoria sair. Livros viram arquivos digitais transmitidos. O fisco cruza notas, escrituração e declarações automaticamente.
- **Efeito no mercado de ERP**: emitir NF-e e gerar SPED virou obrigação legal que planilha não resolve. Isso empurrou PMEs para ERP e premiou quem atualiza layouts e notas técnicas rapidamente.

### Inferências
- A dominância da TOTVS combina: (a) foco histórico em PMEs com franquias (1990); (b) capital do IPO de 2006 para consolidar concorrentes nacionais (RM em 2006, Datasul em 2008) bem na janela em que NF-e e SPED forçaram a informatização fiscal; (c) a complexidade tributária brasileira como fosso competitivo, porque fornecedor estrangeiro precisa de localização pesada.
- A sobreposição de datas (IPO e RM em 2006, SPED em 2007, NF-e obrigatória e Datasul em 2008) é inferência minha, não afirmação das fontes.

### Lacunas
- **eSocial**: não busquei fonte primária com datas (implantação em fases a partir de 2018, de memória). **[NÃO CONFIRMADO]**.
- Não achei fonte oficial da Receita com o número atual de NF-e emitidas.
- TDN: não li release notes específicas do Protheus sobre SPED/NF-e (só páginas da reforma).

---

## 4. Como a TOTVS e os ERPs brasileiros estão lidando com a transição da Reforma Tributária (CBS/IBS)?

### Conclusão
2026 é o ano de teste: os novos campos de IBS, CBS e IS entram nos documentos fiscais eletrônicos via notas técnicas, com alíquotas simbólicas. A CBS passa a valer em 2027, no lugar de PIS/Cofins, com split payment opcional em 2027. A TOTVS trata o documento fiscal eletrônico como o centro da apuração e publica material e atualizações no TDN e nos eventos "Momento Legislação".

### Achados com fonte
- A TOTVS diz que a transição começou em 1º de janeiro de 2026 e cita multas a partir de agosto de 2026, depois da regulamentação — [TOTVS blog](https://www.totvs.com/blog/fiscal-clientes/reforma-tributaria-receita-federal-do-brasil-e-comite-gestor-reforcam-orientacoes-para-o-inicio-da-transicao/); [TOTVS Q&A](https://www.totvs.com/blog/adequacao-a-legislacao/perguntas-reforma-tributaria/). Fonte do fornecedor.
- A LC nº 227/2026 institui o Comitê Gestor do IBS — [TOTVS blog](https://www.totvs.com/blog/fiscal-clientes/reforma-tributaria-do-consumo-avanca-com-a-sancao-da-lei-complementar-no-227-2026-que-institui-o-comite-gestor-do-ibs/).
- Notas técnicas: a NT 2025.002 (v1.34) implementa IBS, CBS e IS na NF-e. O Informe Técnico 2025.002 v1.50 (abril de 2026) trouxe novos códigos cClassTrib — [Carta da Reforma, TOTVS](https://www.totvs.com/carta-da-reforma-tributaria/).
- Protheus: preparação em etapas (informar, atualizar, simular, produzir), regras fiscais, CST e regras por NCM — [Momento Legislação Protheus (PDF)](https://midias-sites.totvs.com/espacolegislacao/wp-content/uploads/2025/12/Momento-Legislacao-Protheus.pdf). Linha Datasul tem webinar próprio — [TDN](https://tdn.totvs.com/download/attachments/976134747/Webinar%20Reforma%20Tribut%C3%A1ria%20-%20Datasul%2017_12%20.pdf?api=v2). FAQ no TDN — [TDN](https://tdn.totvs.com/x/J_EnNw).
- **Universo TOTVS (matéria de 21/10/2026)** — [Portal da Reforma Tributária](https://www.reformatributaria.com/iva/universo-totvs-documento-fiscal-sera-o-centro-da-apuracao-de-cbs-a-partir-de-janeiro/):
  - A CBS começa em janeiro de 2027 e substitui PIS/Cofins.
  - O documento fiscal eletrônico vira a base da apuração assistida do governo, alimentada pelo ERP. Erro na nota se propaga.
  - Fim do crédito escritural como é hoje, apuração centralizada na matriz e guia única.
  - Split payment feito pelas instituições financeiras a partir da chave da nota, não pelo ERP. Opcional em 2027, com cronograma por meio de pagamento (TEF em março, TED e Pix chave em maio, boleto e Pix dinâmico em julho) e piloto para empresas em outubro de 2027. Três modelos: simplificado, inteligente (padrão) e superinteligente (consulta créditos).
  - Recomendações: digitalizar processos e abandonar planilhas aos poucos.
- Concorrente: a Senior publica guia "O que esperar da Reforma Tributária em 2026?" — [Senior](https://www.senior.com.br/?p=826861).
- **Antes vs depois**: antes, PIS, Cofins, ICMS, ISS e IPI, cada um com regra, base e obrigação acessória próprias, crédito escritural e recolhimento por estabelecimento. Depois, um IVA dual (CBS federal e IBS estadual/municipal) cobrado no destino, apuração assistida a partir das notas e recolhimento automático no pagamento (split). Na transição, o ERP precisa calcular os dois sistemas em paralelo por anos.

### Inferências
- A reforma repete o ciclo NF-e/SPED: uma mudança legal obrigatória que exige atualização de software em massa. Isso tende a reforçar fornecedores com escala de equipe fiscal (TOTVS, Senior, SAP localizada) e a pressionar sistemas pequenos ou caseiros.
- Como o split payment fica com os bancos, o papel do ERP passa a ser garantir a nota correta (cClassTrib e CST) e conciliar créditos e retenções.

### Lacunas
- Não achei números de quantos clientes TOTVS já emitem com os campos de IBS/CBS.
- Alíquotas de teste de 2026 (0,9% de CBS e 0,1% de IBS, de memória, pela LC 214/2025): **[NÃO CONFIRMADO]** nesta pesquisa.
- **TOTVS e IA**: a Carol foi lançada em 2017 — [TI Inside](https://tiinside.com.br/en/13/06/2017/Totvs-opens-new-headquarters-and-launches-artificial-intelligence-platform-Carol/). No Universo TOTVS de 17 e 18 de junho de 2025 (mais de 20 mil participantes) foi anunciado o ecossistema de agentes de IA — [Baguete](https://www.baguete.com.br/noticias/em-principal-evento-anual-totvs-apresenta-agentes-de-ia); [Olhar Digital](https://olhardigital.com.br/2025/06/19/pro/universo-totvs-2025-veja-os-principais-destaques-do-evento/). Em 2026 aparecem o modelo "LYNN" e a plataforma "CORTEN" — [página TOTVS IA](https://www.totvs.com/inteligencia-artificial/), [Band](https://www.band.com.br/nacional/brasil/universo-totvs-2026-destaca-nova-gestao-com-inteligencia-artificial) — mas as duas páginas recusaram acesso (402 e 403), então os detalhes estão **[NÃO CONFIRMADOS]**.

---

## 5. Críticas e limitações (para equilíbrio)

### Conclusão
Odoo: o open core cria dependência do Enterprise (cobrado por usuário), e customizações encarecem cada upgrade anual. TOTVS: a liderança vem em parte de consolidação por aquisições e do "fosso" fiscal, o que mantém linhas de produto sobrepostas (Protheus, RM, Datasul, Logix). A TOTVS é fraca nas grandes empresas (7% contra 35% da SAP na FGV 2018/19), e o market share autodeclarado diverge da pesquisa independente.

### Achados com fonte
- **Odoo, open core**: a Frappe (concorrente direta, então fonte interessada) chama o modelo de "open-washing" e diz que o custo por usuário cresce com o tamanho da equipe — [Frappe](https://docs.frappe.io/enterprise/competitive-comparisons/erpnext-vs-odoo). A Frappe também noticia aumentos de preço — [Frappe blog](https://frappe.io/blog/erpnext-stories/odoo-is-increasing-their-prices).
- **Odoo, licença**: usuário no fórum reclama que o Enterprise ("20% a mais") controla "100% dos usuários" — [Fórum Odoo](https://www.odoo.com/hi_IN/forum/help-1/upgrade-path-and-licensing-100144). Outro tópico chama a cobrança de "subscription scam" — [Fórum Odoo](https://www.odoo.com/forum/help-1/subscription-scam-273186). São relatos individuais.
- **Odoo, upgrades**: lógica customizada quebra a cada nova versão e as customizações aumentam o custo de upgrade — [DEV Community](https://dev.to/webbycrown/upgrading-odoo-expensive-or-cheaper-144c); [Ventor](https://ventor.tech/odoo/why-odoo-works-for-thousands-but-failed-for-you). Consultorias citam custo oculto de recriar recursos Enterprise na Community — [Skysize](https://www.skysize.io/blog/guides-5/odoo-community-edition-limitations-hosting-options-and-what-you-can-do-about-them-32). Essas consultorias vendem serviço, então têm interesse.
- **Odoo, IA**: na v20 a IA passa a consumir créditos pagos (IAP), um custo variável novo — [Odoo 20 release notes](https://www.odoo.com/odoo-20-release-notes).
- **TOTVS, grandes empresas**: TOTVS com 7% contra SAP com 35% e Oracle com 26% nas empresas com mais de 700 teclados (2018/19) — [FGV](https://pesquisa-eaesp.fgv.br/sites/gvpesquisa.fgv.br/files/arquivos/m2_panorama_do_uso_de_ti_no_brasil_portal_fgv.pdf).
- **TOTVS, market share**: ">50%" no RI contra 34% na FGV — [RI](https://ri.totvs.com/en/the-company/history-and-profile) vs [FGV](https://eaesp.fgv.br/sites/default/files/legacy/u68/pesti_fgvcia_resumo_2025.pdf).
- **TOTVS, mercado**: o balanço recente "divide o mercado", com ERP acelerando mas a unidade RD Station "derrapando" — [Suno](https://www.suno.com.br/noticias/?p=631385).
- **Sistema fiscal**: o próprio material da reforma lembra que erro no documento fiscal se propaga para a apuração. O custo de conformidade continua alto na transição, com dois sistemas em paralelo — [Portal da Reforma](https://www.reformatributaria.com/iva/universo-totvs-documento-fiscal-sera-o-centro-da-apuracao-de-cbs-a-partir-de-janeiro/).

### Inferências
- Os dois modelos lucram com dependência: o Odoo pela camada Enterprise e pela IA paga, a TOTVS pela localização fiscal brasileira e pela base instalada adquirida.

### Lacunas
- Não achei crítica sistemática da imprensa (Valor, Estadão) sobre a TOTVS. Seriam úteis reclamações de clientes, a integração das linhas adquiridas e o caso da disputa com a Linx em 2020. A disputa da Linx é **[NÃO CONFIRMADA]** nesta pesquisa.
- Não achei estudo independente de TCO comparando Odoo com ERPs brasileiros para PMEs.
