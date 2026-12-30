# Pet sitter — site dos clientes + painel administrador (APK)

> **Versão 5.7 — novidades desta entrega** (detalhes em CHECKLIST-v5-7.md; inclui tudo da 5.5 e da 5.6)
> - 🏆 **Pet shops parceiros** no site: aba dourada no menu, fita no celular e faixa na página inicial. Cada parceiro tem uma **capa de anúncio**
>   e uma **página própria** com banner, redes (Instagram, Facebook, TikTok, WhatsApp, site, Como chegar), história, fotos, horário e mapa.
>   Filtros por **região (zona)**, **bairro** e **horário** (aberto agora, sábado, domingo, até tarde). Cliente com conta vê **do mais perto da casa dele**.
> - 📥 **Seja parceiro**: página explicando a troca de divulgação (alcance e influenciadores editáveis) + cadastro do pet shop, que chega no painel.
> - 🐾 Cliente com conta que lê o **QR da Toca Pet no balcão** do parceiro ganha patinhas (1 vez por mês por loja; quantidade editável, 0 desliga).
> - ✏️ Painel › **Pet shops parceiros**: editor completo com **prévia ao vivo ao lado** (6 estilos, 3 capas, 2 letras, cor, destaque, fotos, horário, partes da página),
>   ordem das capas, pedidos de parceria, textos da aba, QR do balcão e visitas/cliques do mês para mostrar ao parceiro.
> - ↕️ **Organizar o menu** virou tela própria (Mais e menu lateral): arrastar, setas, **renomear qualquer aba do painel** e os **nomes das abas do site**.
> - Sem brinde: os anúncios são só troca de divulgação.

> **Versão 5.6 — novidades desta entrega** (detalhes em CHECKLIST-v5-6.md; inclui tudo da 5.5)
> - 🕘 Horários **seguidos, no mesmo local**: a diária cobre até 2 horas seguidas. **Hora extra só colada** no horário (o cuidador já está na casa).
>   Horário separado no mesmo dia não é hora extra: conta como **diária nova**. No site, separados só **combinando com o suporte** (WhatsApp, conforme a região).
>   Chave em 💲 Valores: "Só horários seguidos no site" (ligada).
> - 🐾 **Patinhas por pontos fixos** (sem porcentagem): cuidado contratado e pago = **2 patinhas**; **10 patinhas = R$ 1** na lojinha;
>   nível novo dá patinhas de bônus (uma vez só); **sem presente de aniversário**. Tudo editável em Mais › Patinhas.
>   Quem já tinha saldo: ajustado para valer o mesmo em reais.
>
> - ↕️ **Menu do painel organizado**: grupos do mais importante para o menos (Dia a dia, Clientes, Dinheiro, Site, Equipe, Sistema).
>   Em **Mais › ↕️ Organizar** você arruma do seu jeito: arrasta pelo ⠿ (ou usa ↑ ↓), muda a barra de baixo (até 5), renomeia e cria grupos.
>   Fica salvo no servidor (vale no celular e no tablet). "Voltar à ordem recomendada" desfaz.
>
> - 🔒 **Painel antigo para de funcionar a cada atualização**: o painel manda a versão dele para o servidor. Quando sobe um painel novo,
>   os antigos ainda funcionam por **20 minutos** (tempo do GitHub gerar o APK) e depois aparece "Painel novo disponível" com o botão de baixar.
>   Emergência (o APK novo não saiu): no Render, crie a variável **PAINEL_BLOQUEIO = desligado** e os antigos voltam a funcionar.
>   Para quem programa: a versão fica em `PAINEL_VERSAO` (backend/server.js) e `VERSAO_PAINEL` (painel/painel-base.js) — suba as duas juntas.
>
> **Versão 5.5 — novidades desta entrega** (detalhes em CHECKLIST-v5-5.md)
> - **🛠 Administrador separado do TuTu**: o login principal virou só "Administrador" (a empresa: site, pedidos, dinheiro, equipe), sem foto e sem página no site. O TuTu ganhou um perfil próprio, igual ao da Carina, e levou a foto, a bio, a página (#/equipe/tutu) e o trabalho dele (visitas, pedidos, diário). Acontece sozinho na primeira vez que o servidor sobe, e fica registrado na auditoria.
> - **Valores novos**: diária cão R$ 100, gato R$ 90; hora extra cão R$ 80, gato R$ 70 (por animal). Datas festivas: R$ 120 e R$ 110.
> - **💲 Valores** (Administrador › Mais › Dinheiro, e atalho no início): a tela rápida para mudar a diária e a hora extra, com a prévia da conversa do Pipoca. Salvou, o site muda na hora.
> - **Site mais curto**: o início ficou com metade do tamanho. Logo depois do topo vem a chamada do Pipoca e da Mia com os valores. Os detalhes foram para duas abas: **Quanto custa** (a conversa primeiro, os valores embaixo) e **Como funciona** (os passos, o dia da visita, o que você acompanha).
> - **Boas-vindas**: logo depois de criar a conta, o cliente vê a conversa do Pipoca e da Mia (uma vez só). O termo de uso vem depois.
> - **Cadastro do pet enxuto**: na frente só cão/gato, foto, nome, idade e porte. "Só o nome é obrigatório". O resto fica em 3 partes opcionais que abrem com um toque.
> - **Presença do pet organizada**: resumo (feitas e marcadas) e a lista das próximas e das últimas visitas, no lugar do quadrado de números.
> - **Menos "a gente"** no site, nas perguntas, no termo de uso e nos avisos. Textos que você já tinha editado ficam como estão.

> **Versão 5.4** (detalhes em CHECKLIST-v5-4.md): **o preço do painel vai direto para o site**
> - Mudou a diária, a hora extra ou as horas da diária em **Preços**? O site muda na hora, para quem ainda não tem conta e para quem já está no Contratar (o site confere os preços sozinho ao abrir a página inicial ou o Contratar, e quando o celular volta para o site).
> - Os textos do site agora acompanham os preços. Nos textos, pode escrever {diaria_cao}, {diaria_gato}, {extra_cao}, {extra_gato} ou {horas}: o site mostra o valor de Preços.
> - **🐶💬🐱 A conta que o Pipoca fez**: logo depois dos planos, o cão e a gata conversam (com "digitando…") e fazem a conta de quanto sai cada hora. Ex.: R$ 120 ÷ 2 = R$ 60,00 por hora. Ao lado vem a tabela: 1 hora, 2 horas (⭐ a que compensa) e 3 horas com hora extra. Tudo com os valores de Preços. Dá para desligar em Site › Mostrar no site.

> - **v5.4b — APK com link fixo**: o robô do GitHub também publica o APK com o nome fixo `pet-admin.apk`. O link `https://github.com/SEU-USUARIO/toca-pet/releases/download/pet-admin-apk/pet-admin.apk` baixa sempre o APK mais novo. Salve nos favoritos ou na tela inicial do celular (o comando do Termux mostra o seu link no fim).

> **Versão 5.3 — novidades da entrega anterior** (detalhes em CHECKLIST-v5-3.md): **📅 a diária**
> - O preço do pet agora é uma **diária**: 🐶 R$ 90 por cão e 🐱 R$ 80 por gato, com **2 horas de cuidado por dia** (2 horários de 1 hora). Os números que você já tinha salvo continuam os mesmos, só mudou o jeito de contar.
> - **O melhor jeito: os 2 horários seguidos** (ex.: 9h e 10h). A estrela ⭐ no site marca o horário colado no que o cliente escolheu. Também pode ser um de manhã e outro à tarde ou à noite.
> - **⏱️ Hora extra**: cada hora a mais no dia (um horário a mais), por pet: 🐶 + R$ 80, 🐱 + R$ 70 (editável). O site mostra a conta (90 + 80 = 170) e avisa que **depende da agenda**.
> - **Painel**: o pedido mostra "Diária" e "Hora extra" separadas. Em **Formar equipe e aceitar**, o interruptor "Aceitar a hora extra": desmarcado, você escolhe os 2 horários que ficam, o valor cai para a diária e o cliente é avisado.
> - **Preços** no painel: Diária do cão/gato, diária festiva, horas que a diária cobre e hora extra. O exemplo mostra o que o cliente vê no site.
> - **Pedido mais rápido**: 1 horário já basta (o valor é o mesmo da diária: serve para o pedido avulso de 1 hora). O cartão **⏱️ Hora extra** fica sempre à vista: um toque no **+** põe 1 hora colada no último horário, se a agenda tiver ("Peça já no pedido: quanto antes, mais fácil de encaixar"). Os extras (saída, itens, banho) ficam recolhidos.
> - **⚡ Última hora sem taxa**: pedido para hoje ou amanhã sai pelo mesmo valor, se tiver horário livre. A antecedência mínima de fábrica passou de 1 dia para 0 (dá para mudar em Preços › Regras). O painel marca "⚡ Pedido de última hora".
> - **Cuidadores de animais**: no site e no painel, "profissionais" virou "cuidadores de animais".
> - **🐾 Patinhas antes da lojinha abrir**: enquanto a lojinha não tem produtos, o cliente já ganha patinhas em todo cuidado pago. Na conta dele aparece "Suas Patinhas já estão sendo guardadas", e a Lojinha mostra "abre em breve".

> **Versão 5.2** (detalhes em CHECKLIST-v5-2.md): **📣 Captação** (Administrador › Clientes › Captação)
> - **🔎 Lugares**: busca no mapa aberto (OpenStreetMap, grátis) pet shops, veterinários, banho e tosa, hotel/creche, cachorródromos e condomínios dos bairros atendidos. Cada lugar ganha uma nota (tipo, celular público, site/Instagram, clientes seus por perto) e o botão de WhatsApp com a proposta de parceria (só para celular público de empresa).
> - **🗺️ Parceiros**: mapa e funil (novo → contatado → visitado → parceiro), anotações e próximo contato.
> - **🌐 Grupos e redes**: acha grupos públicos do Facebook, perfis do Instagram e links de grupos de WhatsApp do bairro, maiores primeiro. Você entra e posta **na mão** (o Facebook tirou a ligação de apps com grupos em 2024). Cada grupo ganha um link próprio e o texto pronto para postar; o painel conta cliques e cadastros de cada grupo. Precisa de uma chave grátis (Tavily, 1.000 buscas/mês, sem cartão) em `PET_BUSCA_CHAVE` no Render.
> - **📱 QR por local**: QR para o balcão do parceiro ou flyer do condomínio, contando leituras, cadastros e pagantes.
> - Regras: só empresas, lugares e grupos públicos. Nunca copiar número de membro, nunca chamar pessoa no privado sem ela pedir.

> **Versão 5.1 — novidades da entrega anterior:**
> - **💬 Conversas reais** (Administrador › Site › Conversas reais): suba o print, passe o dedo em cima do nome e do número (vira borrão), confirme que o tutor autorizou e publique. No site aparece no começo da página e na aba **#/conversas**, dentro de um celular, com toque para ampliar.
> - **Galeria** com cara de álbum: legenda embaixo de cada foto.
> - **✔ Verificado para o cliente**: no TuTu e na Carina, a visita numa tela só (Cheguei → o que fazer → fotos → Salvar). O cliente vê cada item com ✔ verificado e "Tudo feito e verificado por TuTu às 21:08". Foto não é obrigatória.
> **Versão 5.1** (detalhes em CHECKLIST-v5-1.md):
> - **Bolinhas de perfil, como na Netflix** ("Quem está usando?"): **🛠 Administrador**, **TuTu** e **Carina**.
>   - **Administrador**: 100% do painel (pedidos, escalas, clientes, agenda geral, escala, dinheiro, site, equipe, sistema). **Todo pedido de cliente cai aqui, sem responsável**, até você formar a equipe (TuTu, Carina ou freelancer).
>   - **TuTu**: o trabalho dele, igual ao perfil da Carina (o dia, as visitas, a agenda, os pedidos que o Administrador passou, o diário, a folha de ponto, Meu perfil).
>   - **Carina**: o trabalho dela.
>   - Com PIN cadastrado: de um perfil de trabalho para outro perfil (ou para o Administrador) só com o PIN.
> - **⏱️ Hora extra** (Preços › Cuidado em casa): valor livre, um pouco mais barato para incentivar (vem R$ 10 a menos). Vale para o horário extra do dia e, se ligado, para a 2ª hora em diante de cada visita.
> - **Site**: "Como é a visita" logo no começo, com o recado para quem vai viajar e o passeio com o cão à parte; link no menu. Dica para os 2 horários no mesmo período (com estrela nos recomendados).
> - **🎨 Cores e menu** à vista na área do cliente, com prévia de "Abas em cima" e "Menu ao lado".
> - **Leitura**: letras apagadas corrigidas no site (todos os temas, inclusive o termo de uso no tema Noite) e no painel (claro e escuro), conferidas com medidor de contraste.

> **Versão 4.9** (detalhes em CHECKLIST-v4-9.md):
> - **Painel estilo Netflix**: escuro (cinema) por padrão, com "Quem está usando?" em tela cheia, fotos redondinhas com selo ✔ e **✏️ Gerenciar perfis**. O Início abre com a visita de agora (▶ Continuar a visita) e prateleiras: Hoje, Esperando você, Próximos dias e Atalhos. Dá para voltar ao Claro em Configurações.
> - **👤 Meu perfil** (Mais › Equipe): cada um troca a própria foto, cor, frase e biografia e monta a **página no site** (história, o que mais ama fazer, curiosidades, formação, fotos). O TuTu mexe em todos; a Carina e os freelancers, só no deles.
> - **Página de cada pessoa no site** (#/equipe/tutu e #/equipe/carina): animada, com as patinhas acendendo enquanto a pessoa lê. Atalhos no início do site, em Quem somos e em "Quem vai na sua casa".
> - **Dados pessoais protegidos**: o cliente e o site veem só o primeiro nome, a foto, a frase e a página. Telefone, e-mail, documentos e endereço da equipe não aparecem.
> - **Foto do freelancer da Rodrigues**: chega pela ponte (com a atualização v127b da Rodrigues) e aparece para o cliente com o selo "Parceiro verificado · Grupo Rodrigues".
> - **Contato editável**: WhatsApp oficial, até 6 números com nome (já vêm TuTu e Carina), telefone, e-mail e horário. Muda na hora no site e na área do cliente.
> - Quem vai na casa do cliente é sempre decidido pela equipe (o site deixa isso claro). Nome **Carina** com C em todo o sistema.

> **Versão 4.8** (detalhes em CHECKLIST-v4-8.md):
> - **Pedido passa pela sua verificação**: no painel você toca em **✏️ Ajustar pedido** (dias, horários, horas, extras, desconto), vê o valor simulado ao vivo e depois **👥 Formar equipe e aceitar**. O cliente vê "A equipe ajustou o seu pedido", **quem vai**, a foto, o horário e os detalhes.
> - **Você monta, edita ou cancela o cuidado** pelo painel (Clientes › cliente › Novo cuidado), com simulação do valor.
> - **Visita em uma tela só** (aba **Visitas**): 1 Cheguei (ponto) → 2 O que fazer (chegada · durante · saída) → 3 Fotos e vídeos (botão grande) → 4 Recado → **💾 Salvar e sair**. O **Diário do cãozinho** daquele dia aparece na hora para o cliente.
> - **Galeria do site** (Site › Galeria): fotos e vídeos só para o site, separados do diário do cliente. Mostra também quem autorizou imagem.
> - **Termo de uso** novo (Site › Termo de uso): aparece 5 s depois do login, com a logo e brilho; o cliente abre cada parte, responde Sim/Não para site e redes e aceita. Sem aceitar, não faz pedido.
> - **Instagram e TikTok** em Editar o site (aparecem no site só quando você preencher).
> - Menu do painel organizado em grupos (Dia a dia, Clientes, Dinheiro, Site, Equipe, Sistema). Tudo funciona no celular e no computador.

> **Versão 4.7** (detalhes em CHECKLIST-v4-7.md e PONTE-RODRIGUES.md):
> - **Freelancers Rodrigues**: peça freelancer do Grupo Rodrigues para as visitas (Mais › Freelancers Rodrigues ou no "Aceitar pedido"). Enquanto a ponte não liga, fica na fila com texto pronto para o WhatsApp. O freelancer vai usar só o app Rodrigues Freelancers.
> - **Cliente 5 estrelas**: "Ana está a caminho · chega em ~12 min", avaliação logo depois da visita, "Pedir de novo" com um toque e cartão para pôr o site na tela do celular.
>
> **Versão 4.6** (detalhes em CHECKLIST-v4-6.md):
> - **Perfil do TuTu é o principal**: vê tudo (inclusive a localização da Carina) e decide tudo. Protegido por **PIN**.
> - **Perfil da Carina** (mesma conta): só o trabalho dela e o que o TuTu passar (agenda, ponto, rotina, diário, pedidos passados para ela). Não mexe em pedidos, escala, preços, equipe, financeiro nem mapa.
> - **Pedidos chegam para o TuTu decidir** (com sugestão: gato → Carina…). Ele faz ou passa para a Carina ou um freelancer.
> - **Localização obrigatória 2h antes** da 1ª visita do dia (equipe, Carina e freelancers): aviso no celular, liga sozinha ao abrir o app, não desliga até a última visita. O TuTu recebe alerta de quem está sem localização.
>
> **Versão 4.5** (detalhes em CHECKLIST-v4-5.md):
> - **Mapa só do administrador**: freelancer e equipe não veem o mapa nem a localização de ninguém (nem pelo app, nem pelo servidor).
> - **Localização em segundo plano** no APK: liga no ponto de entrada e segue com o app minimizado ou a tela apagada (notificação fixa "Em serviço"); desliga depois da última visita do dia. A Carina (perfil no mesmo login) também aparece no mapa.
> - **Bairros**: acrescente bairros em qualquer zona (ou zona nova) marcando no mapa, com área e outros nomes do CEP. O deslocamento usa esses pontos.
> - Site: a contratação abre no primeiro dia que ainda tem horário (à noite vai para amanhã).
>
> **Versão 4.4** (detalhes em CHECKLIST-v4-4.md):
> - **✅ rotina da visita** (ao chegar · durante · antes de sair), marcada no celular por quem está no cliente, sem horário certo para cada item. Muda **ao vivo** no painel e na área do cliente (sem notificação a cada item); quando fica tudo pronto, o cliente recebe um aviso só. Sem fotos;
> - modelos editáveis (cão, gato, só passeio) em Mais › **Rotinas**, mais os **itens de cada cliente** (ex.: remédio do Thor) e itens a mais só naquele dia;
> - **📍 localização**: o ponto guarda onde a pessoa estava e a distância até a casa do cliente ("no local" ou "a 2,4 km"), e liga a localização ao vivo do ponto de entrada até a saída;
> - Mais › **Equipe ao vivo**: mapa e lista com cada pessoa (você, a Carina e os freelancers): na casa do cliente, a caminho ou longe, e a rotina de cada visita.

> **Versão 4.3** (detalhes em CHECKLIST-v4-3.md):
> - **períodos**: manhã 9h–12h, tarde 12h30–17h, noite 17h–21h. Os horários do site só existem dentro deles (editáveis em Escala);
> - **2 horários de 1h por cliente** (um em cada período ou os dois no mesmo). Um 3º horário é **extra**, com valor à parte;
> - **deslocamento automático**: pelo endereço dos clientes, o sistema fecha sozinho o horário em que não dá tempo de chegar (ex.: Vila Mariana 9h–10h → Campo Limpo só depois de ~1h20);
> - **⏱️ ponto de presença** sem localização: entrada (libera 15 min antes) e saída (só no fim do horário, ou com motivo). O cliente recebe "chegou" e "saiu" na hora. **Folha de ponto** do mês no painel;
> - **alertas**: o APK agenda no celular os avisos de "hora do ponto de entrada" e "hora do ponto de saída" (tocam com o app fechado). O cliente pode **ativar avisos** no celular ou no computador;
> - **freelancer**: mesmo app, login próprio; ele vê só as visitas dele, o ponto e o diário dos clientes dele.

> **Versão 4.2** (detalhes em CHECKLIST-v4-2.md):
> - **2 visitas de 1 hora por dia** (manhã + tarde ou noite, ou duas seguidas): o cliente toca em até 3 horários livres; cão R$ 90/h e gato R$ 80/h por visita;
> - **pagamento antecipado só por Pix ou TED**; em cuidados com muitos dias: **entrada (50%) + restante** (vence no meio do período, com aviso automático). Tudo editável em Configurações › Pagamento;
> - **recibo em PDF** bonito, com a logo, valor por extenso, CPF escondido (LGPD) e QR para conferir se é verdadeiro. O cliente baixa quantas vezes quiser em Pagamentos; o painel também;
> - aba **📸 Diário** (barra de baixo do painel): toque no cliente, crie o registro do dia e horário, suba fotos e vídeos e publique. O cliente vê na hora em "Diário do pet". Fotos chegam reduzidas, vídeos viram 480p (até 30 s) e tudo se apaga sozinho depois de 15 dias (ou se passar de 300 MB). Custo zero: nada vai para o Cloudflare.

> **Versão 4.1** (detalhes em CHECKLIST-v4.md):
> - preço por pet e por hora: cão R$ 90, gato R$ 80 (data festiva: cão R$ 110, gato R$ 100). Tudo editável em **Preços**;
> - planos pela quantidade de pets: Individual, Irmãos (2), Amigos (3), Família (4, dois profissionais) e Grande Família (5, dois profissionais);
> - saída com o cão (+ R$ 25 por dia), aba **Só passeio** (R$ 75 por hora de saída, de 1 a 4 saídas por dia, quantas vezes por semana quiser);
> - itens nossos (+ R$ 20 por item de cão, + R$ 10 por item de gato); banho desligado e sem preço até você ligar;
> - **agenda ao vivo, como num cinema**: o cliente escolhe o dia e vê só os horários livres (manhã, tarde, noite). A tela **Escala** do painel fecha e abre horários ou o dia inteiro com um toque;
> - o pedido cai no perfil certo (cão → TuTu, gato → Carina, cão + gato → TuTu, 4 ou 5 pets → os dois). O cliente só paga e só vê quem vai depois que vocês aceitam;
> - perfis TuTu e Carina no mesmo login (troca com um toque no topo do painel);
> - cashback virou **patinhas**: pontos que só dão desconto na lojinha, nunca dinheiro de volta;
> - lojinha com fornecedor (Shopee, Mercado Livre…): link, custo, lucro e botão "Comprar" no pedido;
> - **Letreiro do site** com tela própria no painel; Configurações em seções, com atalhos.

> **Versão 3.3**:
> - logo nova no topo do site: cão e gata lado a lado, mexendo a cabeça e piscando, com um coraçãozinho vermelho batendo entre eles. Ela entra sozinha; no painel dá para trocar e tem prévia.
> - botão ☀️/🌙 no topo para qualquer visitante trocar entre claro e escuro, e o site lembra a escolha;
> - tema escuro revisado em todas as telas, sem texto apagado;
> - QR code do panfleto com a logo nova no meio.

> **Versão 3.2**:
> - abertura animada no aplicativo (o sol nasce, o cão late, a gata mia e nasce um coração);
> - desenhos do cão e da gata refeitos, mais bonitos e realistas;
> - nome, desenho e animação da logo livres no painel;
> - tela **QR code do site** no painel;
> - sem retirada (vocês não têm endereço de loja nem de casa no site);
> - Pix mostra o recebedor e o banco;
> - revisão de todas as telas.

> **Versão 3.0**: topo novo (letreiro, logo animada e botão **Lojinha** brilhante para todos), cashback em patinhas por plano e por nível, lojinha nova (busca, filtros, favoritos, carrinho lateral, pagar parte com cashback) e preços um pouco mais altos. Detalhes em **Novidades da v3**.

## Novidades da v3

### Site
- **Topo novo**:
  - letreiro que corre no alto (mensagens editáveis);
  - logo no canto com animação (orelha de cão e de gato, piscadinha) ou a sua logo;
  - botão **Lojinha** dourado e brilhante, que aparece para quem tem conta e para quem não tem;
  - menu da conta (avatar) com Minha área, Meu cashback, Meus pedidos, Meus dados, Cores e Sair.
- **Sem menus repetidos**: o topo tem só o geral; a área do cliente tem um menu só (sem Lojinha e Conversa duplicadas). No menu lateral os itens ficam em grupos: Cuidado, Pets, Benefícios e Conta.
- **Simulação do Contratar**: o resumo fica fixo do lado enquanto a pessoa escolhe. No celular aparece uma barra embaixo com o total e o cashback.
- **Cashback** (patinhas):
  - **% por plano**: Básico 1%, Conforto 2%, Premium 3%, Elite 5%, Só passeio 1% e Lojinha 2%;
  - **níveis** como os de milhas: Bronze, Prata (+25%), Ouro (+50%), Diamante (cashback em dobro), contando os pedidos pagos nos últimos 12 meses;
  - aparece em cada plano, no resumo ("Você ganha X patinhas"), em cada cuidado contratado e no cartão de cashback do início;
  - é usado **só na lojinha** e paga **no máximo 30% do pedido** (o painel deixa mudar, até 50%). O resto vai sempre no Pix, então vocês sempre ganham;
  - cada produto pode **não aceitar cashback** (bom para produto de margem baixa);
  - pedido cancelado devolve o cashback usado e tira o que foi ganho.
- **Lojinha nova**:
  - abertura com os destaques flutuando;
  - busca, ordenar (destaques, mais vendidos, menor/maior preço, novidades), filtro cão/gato, categorias e **favoritos ♥**;
  - cartões com 2ª foto ao passar o mouse e "% OFF";
  - visualização rápida, carrinho lateral e patinha voando até o botão Lojinha;
  - quem não tem conta monta o carrinho e, ao entrar, volta direto para finalizar;
  - linha do pedido (Pagamento → Pago → Separando → Entregue).
- **Preços** um pouco mais altos (cerca de R$ 40 a R$ 90 a mais por plano):
  - visita de cão R$ 96, de gato R$ 80, 2ª visita R$ 65;
  - Conforto com 6% de desconto e Elite com 19%;
  - passeio de 30 min a R$ 50 e de 60 min a R$ 80.
  
  Se você já tinha mudado algum preço no painel, o seu preço fica como está.

### Painel (APK 3.0)
- **Cashback** (no lugar de Patinhas):
  - quanto vale 1 patinha e o % de cada plano e da lojinha;
  - teto de uso e saldo mínimo;
  - níveis (nome, cor, pedidos, bônus e benefício);
  - presentes;
  - exemplo calculado na hora;
  - lista de clientes com o nível de cada um.
- **Editar o site**: letreiro do topo (liga/desliga e mensagens) e logo animada (liga/desliga).
- **Lojinha**: "Aceita cashback" em cada produto; o pedido mostra o cashback usado.


## Novidades da v2

### Site dos clientes
- **Quem somos**: página própria com a foto de vocês dois, a história, uma frase em destaque, 3 valores e quem cuida de cada bicho (foto, frase e bio).
  - Quem pede só cão vê a bio de cães; quem tem gato vê a bio de gatos.
  - A Carina aparece só para gatos; o TuTu para cães e gatos.
- **Quem vai cuidar** aparece também na hora de contratar, conforme os pets escolhidos.
- **Só passeio (cães)**: serviço à parte, com preço por duração (30 ou 60 min, editável) e pacotes com desconto (1, 4, 8 e 12 passeios). Para gatos o site não deixa escolher.
- **Não damos banho**: está nas perguntas frequentes.
- **Frases bonitas** que vão trocando sozinhas, todas editáveis.
- **Lojinha** (liga e desliga pelo painel):
  - vitrine com filtros, foto em galeria, preço "de/por" e selos;
  - carrinho com cupom e entrega na próxima visita, retirada ou no endereço;
  - pagamento por Pix e "Meus pedidos".
- **Patinhas**: pontos por visita feita, por compra na lojinha, por indicar amigos (link e WhatsApp) e no aniversário do pet. As patinhas viram cupom.
- **Temas**: Clássico, Noite, Menta, Lavanda e Oceano. A área do cliente pode ter as **abas em cima** ou o **menu na lateral**; o cliente escolhe no botão 🎨, se você deixar.
- **Animações** escolhidas no painel: completa, suave ou nenhuma. Também dá para ligar e desligar mascotes, trilha de patinhas, faixa, confete e cartões.
- **Área do cliente**:
  - início com a próxima visita em contagem regressiva e o aviso "ao vivo" durante a visita;
  - atalhos e a barra de patinhas;
  - carteira de **vacinas** e **aniversário** do pet;
  - **checklist** em cada relatório;
  - contato de **emergência**.
- Números (visitas feitas, fotos enviadas, avaliações) e a linha do tempo "Como é uma visita".

### Painel (APK 2.0)
- **Lojinha**:
  - pedidos (Separar, depois Entregue, com aviso ao cliente);
  - produtos com até 6 fotos, estoque, destaque e selo;
  - cupons;
  - ajustes: no ar/fora do ar, aceitar pedidos, entrega, taxa, mínimo, categorias e banner.
- **Patinhas**: regras do programa, ranking e dar ou tirar patinhas. Na ficha do cliente tem a aba 🐾 com o extrato e um botão para dar cupom.
- **Início**: lembretes de vacinas e aniversários, pedidos para separar e números que contam até o valor.
- **Relatório da visita** com **checklist** (água, comida, caixinha…). O passeio tem o checklist próprio.
- **Planos e preços**: o Só passeio (durações, preços, pacotes) e o editor do checklist de cães e de gatos.
- **Editar o site**:
  - Aparência: tema, temas liberados, menu em cima ou na lateral;
  - Animações;
  - Quem somos (foto do casal, história, valores);
  - Frases;
  - Linha do tempo;
  - Seções novas.
- **Equipe**: frase, bio geral, bio de cães e bio de gatos.
- **Montar cuidado** pelo painel também com o Só passeio.
- **Ajuda "?"** no alto de cada tela e **Guia rápido**.
- **Tema escuro** e liga/desliga das animações (Configurações › Aparência do painel).

### Depois de atualizar (uma vez)
1. Painel › **Equipe**:
   - você em "Cães e gatos";
   - Carina em "Gatos" (cadastre se ainda não tem).
   - Escreva a frase e as bios de cada um.
2. Painel › **Editar o site** › **Quem somos**: a foto de vocês dois e a história.
3. Painel › **Planos e preços**: confira os preços do Só passeio.
4. Painel › **Lojinha**: cadastre os produtos e ligue quando quiser.

Sistema **próprio e separado**: banco, servidor, site e app só da pet sitter.
Não tem nenhuma ligação com a Agência Rodrigues (freelancers, contratantes ou painel Rodrigues).
O nome **Toca** é provisório: você troca no painel em **Editar o site › Marca**.

## O que tem aqui

| Pasta | O que é | Onde fica no ar |
|---|---|---|
| `backend/` | Servidor (API) + banco de dados | Render (serviço novo `toca-pet-api`) + Neon (banco novo) |
| `site/` | Site dos clientes | Cloudflare Pages (projeto novo `toca-pet`) — o próprio servidor também mostra o site |
| `painel/` | Painel administrador | Só dentro do APK (não tem site do painel) |
| `capacitor-admin/` | Projeto Android do APK `Pet Admin` (com.rodriguespet.admin) | GitHub Actions gera o APK em Releases |
| `ferramentas/chave-apk.py` | Cria a chave de assinatura do APK, sempre a mesma | Usado pelo GitHub Actions |

## Site dos clientes
- **Apresentação** toda editável: abertura, faixa, quem cuida, como funciona, gatos e cães, acompanhe pelo celular, planos, avaliações, bairros atendidos (com teste de CEP e lista de espera), perguntas, contato, termos, cores e logo.
- **Criar conta** com WhatsApp ou e-mail + senha. RG e CPF são opcionais (CPF conferido).
- **Meus dados** com CEP automático e aviso se o bairro é atendido.
- **Meus pets**: perfil completo (foto, raça, idade, peso, porte, castrado, personalidade, já mordeu, ração, refeições, vacinas, remédios, alergias, veterinário, limite de emergência, RG animal, microchip, documentos em foto ou PDF).
- **Passaporte do pet** com **lista de presença**: dias com visita feita e marcada. Fica dourado no Elite.
- **Contratar**: Básico → Elite. Dá para contratar só desta vez, todo mês ou por 6 meses (com desconto). Escolhe começo, dias da semana, horário, 2ª visita e mais de um pet. O valor aparece na hora, mas quem calcula é o servidor.
- **Pagar com Pix** (QR + copia e cola) e **enviar o comprovante**.
- **Visitas** (próximas e cancelamento até 48h antes) e **Relatórios** com fotos, o que comeu, passeio, humor e recado. Cada visita pode ser avaliada com estrelas.
- **Conversa** com a equipe (texto e foto) e **Avisos**.
- Mensal e semestral: o servidor gera **sozinho** as visitas e a cobrança do próximo mês, 4 dias antes de acabar.

## Painel (APK)
- **Início**: lembretes do que falta configurar, "Em serviço" (aparecer no mapa ao vivo), números do dia e do mês, visitas de hoje, gráfico do recebido em 6 meses, visitas no site em 14 dias e clientes novos.
- **Agenda**: semana com contagem por dia e filtro por cuidador. Toque na visita para ver:
  - endereço, "Ir até lá", WhatsApp, ligar, como entrar;
  - os pets com alertas (já mordeu, remédio, alergia);
  - **Cheguei** (avisa o cliente, com GPS);
  - **Relatório com fotos** (o cliente vê no site);
  - remarcar, trocar cuidador, cancelar.
- **Clientes em bolhas com foto**: anel verde é cuidado ativo; a bolinha laranja é mensagem nova. Também tem a lista. A ficha completa tem as abas:
  - Pets (perfil completo e documentos)
  - Dados (CPF, RG, endereço, como entrar, nota interna, bloquear)
  - Cuidados (montar cuidado pelo painel)
  - Visitas
  - Pagamentos
  - Acesso e senha
- **Mapa ao vivo**: pino de cada cliente com foto (verde = ativo, laranja = visita hoje) e a equipe em serviço pulsando. Atualiza a cada 20 s.
- **Financeiro**: comprovantes para conferir (confirmar ou recusar), pendentes e pagos, nova cobrança, recebido mês a mês e por plano.
- **Contratos**, **Conversas** e **Avisos** (para todos, para quem tem cuidado ativo ou para um cliente).
- **Planos e preços**: preço da visita de cão e de gato, 2ª visita, pet a mais, descontos, horários, os 4 planos (nome, chamada, visitas, desconto, cor, selo, itens, ligado/desligado), cancelamento e antecedência.
- **Bairros**: os 96 distritos de São Paulo, liga e desliga um por um ou a zona inteira, com o número de clientes e de gente na espera.
- **Editar o site**: todos os textos, fotos, cores, logo, perguntas, seções liga/desliga e termos.
- **Equipe**: você e sua esposa (e quem mais quiser), com cor, foto, cães/gatos e acesso.
- **Senhas**: gerar, escolher e ver as senhas provisórias, com envio pelo WhatsApp. A senha que a própria pessoa escolhe fica protegida e ninguém lê, nem o sistema.
- **Avaliações** (publicar no site), **Lista de espera** (avisar por WhatsApp), **Auditoria** (tudo registrado, sem apagar) e **Configurações** (Pix de qualquer banco, manutenção do site, aceitar clientes novos, meu perfil, trocar senha, endereço do servidor).
- **Animações próprias**:
  - Cão e gato que espiam no login.
  - Trilha de patinhas ao entrar.
  - Carimbo de patinha no menu.
  - Bolhas que surgem.
  - A equipe pulsando no mapa.

## Variáveis no Render (só no Render; nunca mande para ninguém)
- `DATABASE_URL`: endereço do banco **novo** no Neon.
- `JWT_SECRET`: um texto longo inventado por você.
- `CRIPTO_CHAVE`: outro texto longo inventado por você.
- `ADMIN_EMAIL`: o seu e-mail (login do painel).
- `ADMIN_SENHA`: a senha do primeiro acesso, que você troca depois no painel.
- `PET_BUSCA_CHAVE` (opcional, v5.2): chave grátis do Tavily (tavily.com) para a aba Grupos e redes. Sem ela, o resto da Captação funciona.
- `PET_BUSCA_PROVEDOR` (opcional): `tavily` (padrão) ou `serper` (serper.dev, 2.500 buscas grátis uma vez só).
- `PET_BUSCA_LIMITE` (opcional): trava de buscas por mês (padrão 950 no Tavily), para nunca passar do grátis.

## APK
- Gerado pelo GitHub Actions a cada mudança no painel (ou em Actions › Run workflow).
- Fica em **Releases › Pet Admin — APK mais recente**.
- Para instalar as próximas versões por cima, sem desinstalar, crie o Secret `PET_APK_SEGREDO` (um texto longo seu) **antes do primeiro APK**.

## v5.8 — 📺 Flow IPTV (separado da pet)
- **Servidor**: o mesmo da pet (Render), com área própria (`backend/flow.js`): tabelas `flow_*`, login próprio dos clientes Flow
  (o token do cliente Flow não entra em nada da pet e o da pet não entra no Flow). Senhas do IPTV guardadas cifradas.
- **Painel**: aba "Flow IPTV" (`painel/painel-flow.js`), só no perfil Administrador: pedidos com todos os detalhes e OK
  (dá para mudar meses e valor), clientes (ver/trocar a senha do IPTV, senha nova do app, somar meses), histórico com totais
  e planilha, "Esqueci / teste", base do painel IPTV (colar linhas), aparência e preços. Calculadora 🧮 flutuante.
- **Site dos clientes Flow** (`flow-site/`): Cloudflare Pages, projeto NOVO (ex.: `flow-connection`). Se o Cloudflare der
  outro endereço, troque o `SITE_URL` em `flow-site/config.js` (é o que vai no link de indicação).
- **APK dos clientes Flow** (`capacitor-flow/`, workflow `apk-flow.yml`): app `com.flowconnection.cliente`, assinatura própria.
  Secret no GitHub: `FLOW_APK_SEGREDO` (um texto longo, diferente do da pet). Link fixo em Releases › `flow-apk`.
- **Indicação**: o amigo cria a conta com o código. Quando ele renova pela 1ª vez, o painel mostra "renovou ✓" no código;
  você soma o mês grátis no cliente que indicou (botão "+1 mês").

## v5.8.2 — 🔔 avisos no celular, Flow premium, saidinha inclusa
- **Avisos no celular** (`backend/avisos-admin.js`): notificação de verdade pelo app grátis **ntfy**. Painel › Flow IPTV › 🔔 Avisos
  (ou menu Sistema › Avisos no celular): gerar canal, assinar no ntfy, testar, escolher o que avisar. Flow chega como urgente.
- **Flow IPTV no painel**: visual premium, guia "Como funciona a renovação", pedido em 3 blocos (cliente, acesso, pagamento),
  "Abrir painel IPTV" + "Já renovei no painel IPTV" antes do OK, 🎁 bônus de indicação com 1 toque, cliente com vencimento em destaque.
- **Pata & Lar — saidinha do cão**: 30 min inclusos em cada horário de 1 hora (Planos › Cuidado em casa › "Saidinha do cão":
  incluída / cobrada à parte / desligada, minutos editáveis). Passeio à parte continua no "Só passeio" (R$ 75/hora).

## v5.8.3 — 💵 Pagamentos × 🎁 Indicações separados, teste 4h, passeio 30 min
- Flow IPTV: abas novas **💵 Pagamentos** (só quem pagou: pelo app e por fora; registrar pagamento por fora) e **🎁 Indicações**
  (códigos, quem indicou quem, mês grátis para dar e já dados, ligar indicação na mão). Ficha do cliente com as duas caixas separadas.
  ⏰ Lembretes de vencimento com WhatsApp pronto. Teste grátis: 4 horas (editável).
- Site do Flow: página **📲 Baixar o app (Android)** com passo a passo ilustrado (Chrome, permitir fonte, Play Protect).
  O botão só aparece quando o arquivo `flow-site/flow-connection.apk` estiver no site.
- Pata & Lar: passeio por fora de **30 min (R$ 50)** além do de 1 hora (R$ 75). Editável em Planos › Só passeio.

## v5.8.4 — ⚡ última hora, ✂️ editor de foto, Flow guarda a configuração
- Pata & Lar: pedido de **última hora** (hoje ou amanhã): diária de R$ 100 por pet (cão e gato), 2 horas por direito; pedido feito à noite
  (a partir das 18h) para o mesmo dia: só 1 hora. Editável em Planos › Cuidado em casa › "Pedido de última hora".
- ✂️ **Editor de foto** (`editor-foto.js`) em todo envio de foto do painel e do site: arrastar, pinça/zoom, girar, formatos
  (livre, quadrado, redondo, 4:3, 3:4, 16:9) ou "usar sem cortar". Vídeo não tem editor.
- Site do Flow guarda a última configuração (parceiros, faixa, logo) no aparelho e tenta de novo sozinho se o servidor estiver acordando.
