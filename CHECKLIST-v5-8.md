# Checklist v5.8 — 📺 Flow IPTV (conferir depois de subir)

Veja também CHECKLIST-v5-7.md (a pet continua igual).

## 1. Painel da pet › aba Flow IPTV (só no perfil Administrador)
1. Atualize o APK do painel (o antigo pede atualização). Entre como Administrador.
2. No menu aparece "Flow IPTV" roxo, brilhando. Nos perfis da Carina e do TuTu ela não aparece.
3. Abra "Aparência e preços": preço por mês, Pix (chave, nome, cidade), WhatsApp da Flow, apps, mensagem da renovação. Salve.
4. Suba o logo e o ET (PNG sem fundo) nos quadros de imagem.
5. "Base do painel": cole as linhas do seu painel IPTV (usuário; senha; vencimento; nome; WhatsApp) e grave.
6. O botão 🧮 (canto de baixo) abre a calculadora em qualquer tela do painel.

## 2. Site do Flow (Cloudflare, projeto NOVO, separado da pet)
1. Abra o endereço do site novo. Crie uma conta de teste com o seu WhatsApp.
2. "Sim, já sou cliente": coloque um usuário e senha da base → "Conta reconhecida ✅" e o vencimento aparece.
3. Renovar: escolha 3 meses → Pagar no Pix → QR e Copia e Cola com o valor certo.
4. Envie um print qualquer como comprovante.

## 3. De volta ao painel
1. Flow IPTV › Pedidos: o pedido aparece com usuário, senha, apps, vencimento, comprovante e WhatsApp.
2. Mude para 1 mês (o valor muda sozinho; dá para digitar outro), escreva uma observação e toque em "OK, confirmar".
3. A mensagem aparece pronta: copie ou mande no WhatsApp.
4. Histórico: a renovação está lá (pediu 3, deu 1). "Baixar planilha" para bater com o banco.

## 4. No app/site do cliente
1. Início: o vencimento novo. Mensagens: a mensagem com usuário, senha e a observação. Recibos: o recibo numerado.
2. "Indique e ganhe": o código, "Mandar no WhatsApp" e "Copiar link".

## 5. APK do Flow (clientes)
1. GitHub › Actions › "Gerar o APK dos clientes (Flow Connection)" roda sozinho depois do envio.
2. Pronto: Releases › "Flow Connection — APK mais recente" › flow-connection.apk (link fixo para mandar aos clientes).
3. Instale, entre com a mesma conta do site: tudo igual (mesma conta, mesmo servidor).
4. Avisos de vencimento: 5, 3 e 1 dia antes, às 10h (o app pede permissão de notificação na primeira vez).

## v5.8.20 — duas agendas, ponto corrigido, agenda completa, cartão do pet
1. **Duas agendas (TuTu e CARINA)**: site do cliente › contratar › horários. Se a CARINA tem visita ou fechou o dia, o horário de **gato** continua livre com o TuTu (aparece "com TuTu" embaixo da hora). **Cão** só fica livre se o TuTu estiver livre (a CARINA só cuida de gato). O pedido vai sugerido para quem está livre.
2. Painel › **Horários do site** (de todos): o dia só fica fechado se os dois fecharem. Nos horários onde um está ocupado aparece quem está livre e quem está com visita.
3. **Corrigir chegada e saída**: Administrador › Escalas feitas › abra a visita › "✏️ Corrigir chegada/saída". No perfil da CARINA (e no do TuTu): na visita em andamento/feita aparece "✏️ Corrigir horário"; só o próprio horário. O Administrador recebe o aviso.
4. **Agenda completa**: Administrador › Tutores › cliente › o cuidado: aparece "📅 Agenda completa" com todos os dias e horários (toque para ajustar). No site do cliente: "📅 Ver todos os dias e horários" no cuidado.
5. Financeiro › abra uma cobrança em aberto › "✏️ Ajustar cobrança" (valor, vencimento, descrição).
6. Site do cliente › Meus pets: cada pet com o selo do nível. Abra o pet: o **cartão do pet** (toque para virar e ver como subir).

## v5.8.21 — painel organizado
1. **Financeiro › 👥 Por cliente**: cada cliente com foto e bolinha (🔴 devendo · 🔵 comprovante para conferir · 🟡 em aberto no prazo · 🟢 em dia). Toque no número em cima para filtrar. Toque no cliente: o financeiro dele (total, pago, em aberto, atrasado, cobranças separadas, cuidados, "Cobrar no WhatsApp").
2. **Financeiro › 📊 Painel geral**: faturado no mês e no ano, a receber, atrasado, últimos 6 meses (recebido x a receber), quem está devendo, como pagaram e as escalas da equipe no mês. **🧾 Cobranças**: a lista de antes.
3. **Tutores › cliente › 💰 Financeiro**: o mesmo financeiro dentro da ficha. Na lista de clientes aparece a bolinha da conta.
4. **Folha de ponto**: ✏️ em cada linha para corrigir entrada e saída (o Administrador corrige todas; TuTu e CARINA, as próprias). Em cima: escalas do mês de cada um (sem valores).
5. **Escalas feitas**: botão "✏️ Horário" direto em cada escala. A anotação da correção é opcional e só o Administrador vê (o cliente não vê).
6. **Perfil da CARINA / do TuTu › Minha conta**: atalhos (Minha disponibilidade, Corrigir meus horários, Folha de ponto, Minha escala), o meu mês, avisos e tema.
7. **Minha disponibilidade**: cada um fecha e abre os próprios dias e horários; o site atualiza na hora e a agenda do outro não muda.
8. **Visitas › Escala completa**: todos os próximos dias (até 90), não só 7.
9. Logo depois do envio, se o servidor ainda estiver atualizando, aparece o aviso "⏳ O servidor está terminando de atualizar" e some sozinho.

## v5.8.22 — pagamento 75%, operação do dia, cartões, Flow
1. **Pagamento**: todo pedido gera **entrada 75%** (vence no dia) e **restante** (vence no último dia, até o fim do último horário). Configurações › Pagamento mostra a regra (dá para mudar).
   - O cliente recebe sozinho: lembrete da entrada, "amanhã começa", manhã do último dia, **na chegada do último horário**, 30 min antes do fim e depois, se ficou em aberto. O Administrador recebe o aviso se terminou sem pagar.
   - Na visita (TuTu, CARINA ou freelancer) aparece "💳 o cliente ainda deve R$ X" + "Lembrar agora". Ao bater a saída do último horário sem pagamento, o painel pergunta (não bloqueia).
   - Site do cliente: faixa "Pague o restante até HH:MM" e, no pedido, "Como você paga" (75% agora + restante).
2. **Roteiro do dia** (barra de baixo do TuTu, da CARINA e do freelancer): ordem, deslocamento, Maps, Waze, rota inteira e **🚗 Estou a caminho** (o cliente recebe a previsão). Administrador vê todos.
3. **Semana fixa**: Minha disponibilidade (TuTu/CARINA) e Administrador › Horários do site › "Semana fixa de cada um".
4. **Renovação com 1 toque**: 2 dias antes do fim o cliente recebe "Quer continuar?"; no Administrador (Início e Financeiro) a lista "acabam nos próximos 7 dias" com WhatsApp.
5. **Financeiro › 📊 Fechamento**: resumo do mês, planilha (Excel/Google Planilhas) e **cópia de segurança** para guardar no Google Drive. Todo dia 1 o painel lembra.
6. **💳 Cartões dos pets** (Administrador): escolha os pets e imprima frente e verso (8 por folha A4, com o QR do site). Ligue "gráficos de fundo" na impressão. O QR usa o endereço do site de Configurações.
7. **Cartão no site**: pontos sobem devagar (só cuidado pago, visita feita e 1 avaliação por cuidado). Toque num nível para ver a **prévia** do cartão. Meus pets: **ranking** de quem mais vem. Ao contratar, cada pet aparece com o mini cartão.
8. **Freelancer**: Início, Roteiro, Minha escala, Escalas feitas, Folha e Minha conta organizada (o meu mês). Não vê o painel do Administrador nem corrige o próprio horário.
9. **Sem internet**: o painel e os sites abrem com os últimos dados (roteiro, escala, visita). Aparece "📴 Sem internet". Ponto e fotos precisam de internet.
10. **Flow**: abas 📊 Saúde, 💬 Recuperar, 🔄 Troca de app, 📲 Guias dos apps e 🛠️ Manutenção. No app do cliente: passo a passo do aplicativo dele, "Quero assistir em outro aplicativo" e a faixa/aviso de manutenção.

## v5.8.23 — entrada de 75% obrigatória
1. Sem a entrada paga (ou o comprovante enviado), **o ponto de entrada fica bloqueado** e o "Estou a caminho" também. Na visita, no roteiro e na fila aparece "⏳ Aguardando a entrada de 75%: não ir".
2. Comprovante enviado (mesmo antes de você conferir) **libera a ida**.
3. Cliente de confiança: na visita, o Administrador toca em **🔓 Liberar mesmo assim**.
4. Se não pagar até **12h antes do 1º horário**, o sistema **solta o horário sozinho**: cancela o cuidado, libera a agenda e avisa o cliente e o Administrador. O cliente recebe o prazo nos lembretes ("pague até…") e um último aviso 3h antes.
5. A entrada passa a vencer no prazo (12h antes), então não aparece como "atrasada" antes da hora.

## v5.8.24 a v5.8.27 — 31/12/2026
- [x] 📅 Site: o cliente escolhe os dias à vontade no calendário (1, 3, 10, 22… seguidos ou salteados, até 62), vê só os horários livres em todos os dias escolhidos, "+ 7 dias seguidos" e ✕ para tirar
- [x] 🙅 Cliente pode dispensar o 2º horário de um dia (2h antes, fica pelo menos 1 por dia); o valor não muda e a equipe é avisada
- [x] 🗓️ Painel: montar cuidado com calendário de toque, "do dia até o dia" marca sozinho, confirmação com todos os dias, valor combinado livre (só o perfil Administrador)
- [x] ➕ Pôr mais dias num cuidado que já existe (não duplica; o restante passa a vencer no último dia)
- [x] 📲 Resumo e cobrança no WhatsApp (dias, horários, valor, Pix copia e cola e link do site)
- [x] 👤 Quem vai é decisão do Administrador: o painel só avisa se a pessoa escolhida já tem compromisso
- [x] ☀️ Roteiro do dia às 7h e 🌙 véspera às 20h no celular de quem trabalha + resumo para o Administrador
- [x] 📄 Relatório do cuidado para o cliente (dias, chegada e saída, fotos, anotações) + aviso no último horário
- [x] ☁️ Fotos e vídeos do diário no Cloudflare R2 (com as chaves R2_* no Render; sem elas, continua no banco)
- [x] 💲 Preços: gato R$ 80, cão R$ 90, feriado + R$ 20, 🌙 adicional noturno R$ 10/dia (a partir das 18h), horários separados pelo mesmo valor
- [x] 🎯 Flow: Testes para fechar (quem recebeu teste e não virou cliente, com a mensagem pronta para o WhatsApp)
- [x] 🔗 Link do aviso abre a tela certa mesmo com o site fechado (antes caía no Início)
- [x] Testes: v5827_api 20/20, v5827_ui 8/8, v5827_site 10/10, v5825_datas 13/13, v5824 16/16 + 16/16 + 10/10, v5823 9/9, v5822 13/13 + 18/18 + 34/34 + 11/11

## v5.8.28 — 31/12/2026
- [x] 🗑️ Excluir de vez um cuidado (some do painel, da área do cliente, da agenda de quem ia e do financeiro); com horário feito ou pagamento recebido pede confirmação a mais; só o Administrador
- [x] ➕ Pôr mais dias também em cuidado concluído (volta a ativo); mensagem clara no cancelado
- [x] 🗂️ Perfil do cliente abre direto em "Cuidados e escala": cartão de cada cuidado com dias, horários, quem vai, valor, pago e falta + botões (Ver os dias, Pôr mais dias, Mandar cobrança, Editar, Excluir de vez); anteriores e cancelados guardados embaixo
- [x] 💡 Montar cuidado avisa quando o cliente já tem cuidado e oferece pôr os dias nele (evita duplicar)
- [x] 💬 WhatsApp num toque: no perfil, na aba de cuidados (chamar e mandar o link do site para ele agendar e pagar sozinho) e na lista da Nova escala
- [x] 🎨 Nova escala: cartões de cliente bonitos (foto redonda certinha, pets com foto, bairro, cuidado ativo) — corrigida a foto esticada
- [x] Testes: v5828 17/17 + todos os anteriores

## v5.8.29 — 31/12/2026
- [x] 🛠 Início do Administrador = operação: quem trabalha hoje (foto, quantos horários, em visita agora / próximo), alertas (sem ponto, sem ninguém, sem entrada) e próximos dias da equipe — sem cartões de cliente
- [x] 📋 Aba nova "Escalas de hoje" (Administrador): separado por quem vai, com o pet, o cliente, o endereço, a hora, a situação e 💬 Cliente / 🗺️ Rota / ▶ Abrir
- [x] 🐱 Personagem animado do pet com as cores da foto (base, manchas, barriga; pisca, mexe o rabo e a cabeça) + a foto no cantinho
- [x] 📅 Cliente e perfis: visitas agrupadas por dia (sem repetir o mesmo dia e o mesmo nome)
- [x] 💬 Conversa: o Administrador aparece para o cliente como "Suporte" (a qualquer hora); TuTu e CARINA só na hora do trabalho (30 min antes até bater a saída); freelancer não conversa
- [x] Testes: v5829 9/9, v5829b, v5829c 11/11 + anteriores

## v5.8.30 — 🐱 personagem em todo lugar · 📔 Diário = cadernos · 🗓️ disponibilidade por horário · 👥 agenda de cada um no site · 📅 link de agenda (Central TuTu) · ✨ site premium
- [x] 🐱 Personagem animado do pet (cores tiradas da foto) agora também no Início da CARINA e do TuTu, na tela da visita, no Diário e no site do cliente (Meus pets, próxima visita, passaporte, diário), sempre com a foto de verdade do lado
- [x] O desenho fica num arquivo só (pet-animado.js) usado pelo painel e pelo site; se a foto mudar, refaz as cores sozinho
- [x] 📔 Diário do perfil (TuTu e CARINA): SÓ os clientes que a pessoa atendeu ou vai atender (antes aparecia todo mundo). Sem telefone do cliente, sem os ajustes do Administrador
- [x] Cada cliente é um caderno (capa com o pet, páginas, rascunhos, "hoje"); dentro, uma página por dia com marcadores e "página anterior/próxima"; no perfil mexe só no que a própria pessoa escreveu
- [x] Diário do cliente no site: capa do caderno, uma página por dia, marcadores, fotos estilo polaroid; quem escreveu pelo Administrador aparece como "Equipe"
- [x] 🗓️ Minha disponibilidade: "Como funciona" explicado; o dia abre em horários (livre no site / com cliente / fechado) e um toque fecha ou abre a hora; fechar o período ou o dia todo
- [x] 👥 Site Contratar: "Quem está livre" com a agenda de cada um (foto, nome e horários; tocar escolhe); calendário com as iniciais de quem tem horário no dia
- [x] 🚗 Robô da distância: continua contando as escalas futuras; nova tolerância de atraso (padrão 10 min, ajustável em Horário de trabalho) e o cliente vê "🚗 até X min depois"
- [x] 📅 Link de agenda de cada pessoa (Meu perfil): .ics (Google Agenda, iPhone, Central TuTu, TV) e .json com resumo, lembretes (?lembretes=240,180,60,15) e despertador sugerido (?acordar=90); "Trocar link" invalida o antigo
- [x] 🔤 Check-up das letras nos 5 temas (robô de contraste): níveis bloqueados, cartão do pet, "hoje", noturno, estrelas e "ver ›" mais legíveis
- [x] ✨ Site premium: linhas de neon girando nas peças principais, risquinho brilhante nos títulos, aurora leve no fundo, reflexo nos cartões dos pets; tudo nas cores do tema e desliga com "reduzir movimento"
- [x] Testes: v5830 31/31 · v5830b 16/16 · v5830c 14/14 · v5829 9/9 · v5829b 4/4 · v5829c 11/11 · v5828 17/17 · v5827_site 10/10 · v5825_datas 13/13 · v5824_site 10/10 · v5824_api 16/16

## v5.8.31 — 🎙️ Central TuTu age (não só lê): comandos por voz, avisos, Administrador com financeiro e painel Flow
- [x] Meu perfil (TuTu / CARINA): "🎙️ Comandos pelo Central TuTu" liga um CÓDIGO DE AÇÕES (separado do link da agenda): próxima escala, resumo do dia, horários livres, "estou a caminho" (avisa o cliente), fechar e abrir horário, avisos e a lista de falas (/comandos). Só mexe no que é da pessoa; 30 ações por minuto; trocar/desligar
- [x] O "estou a caminho" do Central TuTu usa a MESMA regra do botão do painel (entrada de 75%, só hoje, não repete em 10 min)
- [x] Feed de avisos do Central TuTu: o mesmo aviso que chega no celular da pessoa (escala nova, mudança…) fica guardado 7 dias para o Central TuTu tocar/falar
- [x] Administrador › Configurações: "📲 Central TuTu (Administrador)": operação de hoje, pedidos do site, 💰 financeiro (hoje, mês, a receber, atrasados, comprovantes) e 📺 painel Flow (vencem hoje/7 dias, vencidos, "paguei" para confirmar, testes, renovações do mês) + avisos do Administrador. Perfis não veem dinheiro
- [x] Testes: v5831 29/29 · v5830 31/31 · v5830b 16/16 · v5830c 14/14 · v5829 9/9 · v5829c 11/11 · v5828 17/17 · v5824_api 16/16

## v5.8.32 — 🛡️ segurança igual à do Grupo Rodrigues · 📈 previsão do mês
- [x] Cadastro falso não entra no site: nome de teste ("Teste", "Fulano"), WhatsApp inventado (98765-4321, 91234-5678, 99999-9999), e-mail descartável, mais de 3 contas da mesma rede em 24 h; a pessoa recebe mensagem neutra e o Administrador é avisado
- [x] CPF de exemplo da internet / em sequência é recusado no perfil do cliente
- [x] Senha nova forte (cliente e painel): 8+ com letras e números, sem sequência (1234/abcd), repetição, nome, e-mail, telefone, CPF ou senha comum. Senhas antigas continuam valendo
- [x] Senha errada: 5 erros em 30 min trava por 30 min (cliente, painel e PIN). Aviso para o Administrador na 3ª e na 5ª; o cliente também é avisado na 5ª
- [x] Aparelho novo: entrou de um aparelho que a conta nunca usou → aviso no sininho/celular do Administrador e aviso para o cliente ("não foi você? troque a senha")
- [x] Administrador › Configurações › 🛡️ Segurança: clientes suspeitos (✅ é de verdade / 🚫 bloquear), últimos acessos (aparelho, IP, 🔒 derrubar sessões), senhas erradas e cadastros barrados
- [x] Avisos do Administrador: categoria nova "Segurança" (pode desligar em Avisos)
- [x] 💰 Financeiro › Painel: "📈 Previsão do mês": o que já entrou, o que ainda vai entrar até o fim do mês, atrasados (quanto entra se pagarem), visitas ainda marcadas, quanto cada pessoa gerou (TuTu, CARINA, freelancer) e "para cobrar agora". Só o Administrador vê
- [x] Site: dica nova de senha no cadastro e na troca de senha
- [x] Testes: v5832 34/34 · v5831 29/29 · v5830 31/31 · v5830b 16/16 · v5830c 14/14

## v5.8.33 — 🗓️ escalas fáceis de achar e de mudar
- [x] Menu do Administrador reorganizado por assunto: 🗓️ Escalas (Montar, Hoje, Feitas, Horários do site, Ponto, Ao vivo, Mapa, Cartões) · 🐾 Clientes · 💰 Dinheiro · 👥 Equipe · 🌐 Site dos clientes · 📺 Flow IPTV · ⚙️ Sistema. Barra principal: Início, Montar escala, Pedidos, Tutores, Financeiro (os nomes trocados continuam)
- [x] 🔎 Procurar no menu (lateral e em Mais): "escala", "preço", "senha"…
- [x] Barrinha no topo de todas as telas de escala (Montar · Hoje · Feitas · Horários do site · Ponto · Ao vivo · Mapa · Cartões)
- [x] Montar escala: dica de como mudar um horário, ✏️ em cada horário, 📅 Ir para o dia (qualquer data)
- [x] 🔎 Escalas de um cliente: tudo o que está marcado de hoje em diante; ✏️ um por um ou marcar vários e mudar hora / horas / quem vai de uma vez (confere cruzamento; o cliente recebe UM aviso, quem vai recebe o resumo)
- [x] Mudança feita pelo Administrador vale na hora (não pede autorização de ninguém); só avisa o cliente e quem vai
- [x] Tela da visita: "✏️ Mudar este horário" abre o mesmo editor completo (dia, hora, horas, local, quem vai)
- [x] 🔁 Site do cliente: "Pedir outro horário" em cada horário futuro (até 2 h antes); o pedido aparece no topo da Montar escala com ✅ Aceitar (muda e avisa) ou Recusar (com recado); o cliente pode desistir
- [x] Correção: fechar o editor depois de sair da Montar escala não redesenha mais a tela errada
- [x] Testes: v5833 32/32 · v5832 34/34 · v5831 29/29 · v5830 31/31 · v5830b 16/16 · v5830c 14/14

## v5.8.34 — ✏️ mudar horário e bater ponto bem na frente
- [x] Escalas de hoje: botão laranja "✏️ Mudar horário" em cada cartão (abre o editor: hora, dia, horas, quem vai). Vale na hora, sem autorização de ninguém; só avisa o cliente e quem vai
- [x] Escalas de hoje: "🟢 Bater entrada de …" / "🔴 Bater saída de …" — o Administrador bate o ponto AGORA por quem está na casa (sem internet, sem bateria). O cliente recebe "chegou" / "saiu", fica marcado "batido pelo Administrador" e quem está lá recebe o aviso. Só para horários de hoje
- [x] Dica no topo das Escalas de hoje; na Montar escala cada horário mostra "✏️ Mudar"
- [x] Testes: v5833 40/40 · v5832 34/34 · v5830 31/31 · v5829 9/9

## v5.8.35 — 📋 Flow: "Dados da lista" igual ao painel IPTV
- [x] Ficha do cliente Flow: campos "Tipo no painel IPTV" (IPTV, P2P AMERICANO, BRASIL IPTV, HD PLAYER tvs, UNI - FLOW, FLEX PLAYER, BOLT, LÓTUS, ZUXO), "Conexões" e "Criado no painel IPTV"
- [x] Salvar dados → abre "📋 Dados da lista" com a mensagem do tipo (IPTV completo com DNS/M3U/HLS/SSIPTV/encurtados/STB/WebPlayer + lista de apps; Uni-Flow; Lótus com código de parceria 654; os outros com o modelo simples). Fechar · Copiar · WhatsApp, e dá para mexer no texto antes
- [x] Botão "📋 Dados da lista" na ficha a qualquer hora; trocar o tipo na janela troca a mensagem
- [x] ⚙️ Configurações do Flow: editor dos modelos por tipo ({usuario} {senha} {validade} {criado} {conexoes} {codigo} {nome} {app}); vazio volta ao padrão
- [x] Testes: v5835 11/11 · v5833 40/40 · v5816_sync 17/17
- [x] Site do cliente Flow com o nome novo: "Central do Cliente Flow IPTV" (título, ao instalar aparece "Central Flow" no ícone, tela de boas-vindas, entrar, topo das telas, avisos no celular). O APK do cliente Flow também passa a se chamar "Central Flow" (versão 1.0.2, mesmo ID e assinatura). As mensagens e recibos continuam com a marca "Flow Connection"

## v5.8.36 — 📎 diário aceita qualquer arquivo (correção do "HEIC")
- [x] Correção: foto JPEG era tratada como HEIC quando o celular mandava o nome/tipo errado. Agora o tipo vem dos primeiros bytes do arquivo: JPEG é JPEG
- [x] Foto que o celular não consegue abrir (HEIC de verdade, formato estranho) não dá mais erro: vai como arquivo, do jeito que está
- [x] Botão novo "📎 Arquivo / PDF" no Diário e na tela da visita: PDF, documento, qualquer tipo (até 25 MB, até 30 itens por página)
- [x] O cliente vê o arquivo como um cartãozinho (📄/🖼️/📎) e abre ou baixa; PDF abre na tela
- [x] Segurança: arquivo que não é foto/vídeo/áudio/PDF é sempre entregue para BAIXAR (nunca abre como página)
- [x] Testes: v5836 11/11 · v5835 11/11 · v5833 40/40

## v5.8.37 — 📺 Flow mais completo (painel e Central do Cliente)
- [x] Painel › Flow › Clientes: "➕ Cadastrar cliente" igual ao cadastro do painel IPTV (usuário e senha com 🎲, nome, WhatsApp, tipo/app, conexões, criação, expiração, onde assiste, observações)
- [x] Depois de cadastrar: "📋 Dados da lista" do tipo escolhido + a mensagem de acesso à Central do Cliente (link + senha do app) pronta para o WhatsApp
- [x] Lista de clientes: botão 📋 em cada cliente abre o Dados da lista direto, sem entrar na ficha
- [x] Central do Cliente: cartão de assinante premium (usuário, tipo, telas, válido até, brilho animado; cor muda quando vence/vencido)
- [x] Central do Cliente: "📺 Meus dados de acesso" — a mesma mensagem que a Flow manda (DNS, M3U, HLS, encurtados, STB, WebPlayer, códigos dos apps) com botão "copiar" em cada item, "Copiar tudo" e "Mandar para mim"
- [x] A senha do IPTV e os dados de acesso continuam sem ficar guardados no aparelho
- [x] Testes: v5837 14/14 · v5836 11/11 · v5835 11/11 · v5833 40/40

## v5.8.38 — nome "Central Flow IPTV"
- [x] O app do cliente (site instalado e APK) passa a se chamar "Central Flow IPTV" — no ícone, no título, dentro do app (topo, boas-vindas, entrar) e nos avisos do celular. APK cliente v1.0.3 (mesmo ID e assinatura)
- [x] Mensagem de acesso que o painel manda: "Sua Central Flow IPTV já está pronta"

## v5.8.39 — renovação com o resumo da conta + como instalar
- [x] Ao confirmar renovação (pedido do app ou pagou por fora): tela "Renovado ✅" com a mensagem + 📋 Dados da conta JÁ renovada, do tipo dele (Uni-Flow, IPTV, Lótus…), igual ao painel IPTV; dá para trocar o tipo; Copiar / Mandar no WhatsApp
- [x] 📥 Como instalar junto (pode tirar): Android (TV Box, Fire Stick, celular) = Downloader com o código; Smart TV (Samsung, LG…) = Lótus com o código de parceria
- [x] Central Flow IPTV: 📥 Como instalar em "Meus dados de acesso" e no Início (abas Android / Smart TV, código grande com copiar)
- [x] Flow › Config › 📥 Como instalar: código do Downloader (padrão 5164777 · Uni Flow) e código do Lótus (654)

## v5.8.40 — ✅ Renovado dentro do app + resumo certo por tipo
- [x] Cliente: tela "✅ Renovado!" no app (faixa no Início, notificação e tela do Pix levam para ela): válido até, meses, valor, recibo e o resumo da conta com copiar em cada item (usuário, senha, links, códigos do Downloader) + Copiar tudo / Mandar para mim
- [x] Só Downloader: tirado o ntDown de todos os modelos (também dos que já estavam salvos); Uni-Flow com link aftv.news/5164777
- [x] Nomes claros: IPTV = "IPTV Flow" (apps FLOW) · UNI - FLOW = "Uni-Flow" (o app Uni Flow só funciona com acesso Uni-Flow) · Lótus
- [x] Como instalar por tipo: IPTV Flow = Downloader 5674782 (FLOW User, ou qualquer app FLOW da lista) · Uni-Flow = Downloader 5164777 (Uni Flow) · Lótus = código de parceria 654; Smart TV em acesso Android = "fale com a Flow, liberamos pelo Lótus"
- [x] Config › Como instalar: códigos do IPTV Flow, do Uni-Flow e do Lótus

## v5.8.41 — resumo IPTV Flow igual ao do painel
- [x] Modelo IPTV Flow igual à mensagem que a Flow manda: usuário/senha/validade/conexões, DNS XC, M3U (output=ts), M3U e HLS encurtados, WebPlayer, separadores ━━━, só os 2 apps oficiais principais (FLOW User 5674782 e FLOW IBO PRO 5045726), sem ntDown e sem o Uni Flow (ele é só para Uni-Flow)
- [x] Modelos antigos salvos (com os apps GAMER/HYPERSONIC ou o link do ntDown) passam sozinhos para o novo

## v5.8.42 — passo a passo certo no Início + foto do app + "Senha"
- [x] Início da Central (📲 Seu aplicativo): IPTV Flow = Downloader 5674782 · Uni-Flow = Downloader 5164777 · Lótus = Smart TV comum, código 654 · outros tipos = guia do app dele; só aparece o do tipo do cliente
- [x] Tela de exemplo do código (TV desenhada) e 📷 foto do app por tipo (Flow › Config › Como instalar)
- [x] Login e cadastro: "Senha" / "Crie uma senha" (tirado o "senha do app", que confundia com o app da TV)

## v5.8.43 — 💛 Diário com reações e comentários + ⭐ avaliação final + 📰 Mural dos Tutores
- [x] Diário (site do cliente): em cada página o tutor dá UMA reação animada (❤️ Amei, 😻 Que fofo, 👏 Perfeito, 😂 Haha, 😕 Não gostei) que vale como "vi", com chuva de emojis; pode mudar
- [x] Comentários em cada página do diário; a equipe responde pelo painel e a resposta aparece no diário (com aviso para o tutor)
- [x] ⭐ Avaliação final obrigatória: quando a última escala do cuidado termina, abre um pop-up que não fecha (nem Esc, nem clicando fora): estrelas + comentário do cuidado e estrelas + toques rápidos (Fácil de usar, Pagar foi fácil, Rápido, Sem anúncios…) + comentário do app
- [x] Painel › Avaliações e diário: aba ⭐ Avaliações (cuidado e app separados, "Site: cuidado" / "Site: app", ajustar o texto antes de publicar) e aba 💬 Reações do diário (responder)
- [x] Site: 📰 Mural dos Tutores no início (cartões passando, pausa ao tocar) e página própria (capa de revista, médias do cuidado e do app, filtros), com foto do tutor e mini foto do pet; aba no menu e no rodapé
- [x] Fotos do tutor e do pet só ficam públicas enquanto houver avaliação dele publicada
- [x] Avisos no celular do Administrador (categoria Avaliação): reação, comentário e avaliação nova

## v5.8.44 — 📲 Seu aplicativo inteligente e organizado
- [x] O cliente escolhe na Central "Qual aplicativo você usa?" (grade com logos). Se a Flow ainda não marcou o tipo do acesso, passa a valer na hora; se marcou outro, a Flow é avisada para trocar (e a ficha mostra "o cliente disse que usa…")
- [x] Seu aplicativo (Início): logo + nome do app, 🔐 Dados para entrar (usuário e senha com copiar; código de parceria 654 só no Lótus Player e no Zuxo Player), passo a passo só daquele app e 🆘 "Travou? Resolva em 1 minuto"
- [x] Cartão de assinante com a logo e o nome do app (ex.: Uni Flow)
- [x] Zuxo Player com resumo e passo a passo próprios (código 654); apps parceiros sem modelo usam o genérico com o nome do app (nunca a lista do IPTV Flow)
- [x] Nomes organizados: IPTV Flow, Uni Flow, Lótus Player, Zuxo Player, HD Player, Flex Player, Bolt Player, Brasil IPTV, P2P Americano
- [x] 🏷️ Logo do app de cada tipo (Flow › Config › Como instalar); sem logo aparece uma sigla colorida
- [x] Links dos dados com botão "abrir" (aftv.news abre certo, com https)

## v5.8.45 — 🧭 Apps e aparelhos (catálogo com logos) + ativação pela Central
- [x] Catálogo de 12 apps com logo, aparelhos, qual acesso funciona e o jeito certo de ativar: FLOW User, FLOW IBO PRO, Uni Flow (Downloader) · XCIPTV da Ottrun (só TV Android) e IPTV Smarters Pro Lite (iPhone e TV Android) com DNS + usuário + senha · Lótus Player e Zuxo Player (código 654, um serve no outro) · HD Player, Flex Player, Brasil IPTV e Lumia Play (ativação pela página da Flow: Listas, MAC e Device Key) · Bolt Play (provedor conexao ou link)
- [x] Logos reais (as que o TuTu mandou) já no site: Lótus, Zuxo, HD Player, Flex, Brasil IPTV, Lumia, XCIPTV, Smarters; FLOW com a logo da Flow; trocáveis em Flow › Config
- [x] Seu aplicativo (Início): o app dele + "Também funciona no seu acesso" (ex.: IPTV Flow → IBO PRO, XCIPTV, Smarters Lite); "Usar este como o meu app"
- [x] Página 🧭 Apps e aparelhos (abre até sem entrar): escolhe o aparelho (Samsung, LG, Roku, TV Android, Fire Stick, Android, iPhone) e vê os apps; "Quero usar este" avisa a Flow; botão 🔑 ativar sozinho (ativaflow)
- [x] Renovação e "Como instalar" de HD/Flex/Brasil (página de ativação) e Bolt (provedor conexao)
- [x] Config › Como instalar: código do IBO PRO, DNS, página de ativação, provedor e link do Bolt (editáveis)
