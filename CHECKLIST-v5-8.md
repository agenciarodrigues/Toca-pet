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
