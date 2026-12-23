# Checklist pet sitter v1 (site + painel APK 1.0)

- [x] Servidor e banco próprios (nenhuma ligação com a Rodrigues)
- [x] Teste da API: 51/51 (conta, pets, orçamento, contratar, Pix, comprovante, confirmar, visitas, relatório com foto, avaliação no site, conversa, senhas gerar/ver/derrubar acesso, mapa, bairros, equipe, editar site, preços, avisos, auditoria, lista de espera, cancelamento, financeiro)
- [x] Teste do site no celular: 13/13 (criar conta, dados, pet com foto, contratar, Pix, comprovante, área, conversa, passaporte; valor do site = valor do servidor)
- [x] Teste do painel no celular e tablet: 31/31 (entrar, início, em serviço, agenda, cheguei, relatório com foto, bolhas, ficha e abas, gerar senha, conferir comprovante, mapa, conversa, todas as telas, editar site)
- [x] Instalação limpa (npm ci) + primeiro start em banco vazio: cria tabelas, 96 distritos e o administrador
- [x] Projeto Android: Capacitor 6.2.1 (mesma versão do Rodrigues Gestor), com.rodriguespet.admin, ícone e abertura próprios
- [x] Chave de assinatura estável: mesmo segredo = mesma chave (conferido), arquivo abre no Java e assina
- [x] Sem chaves/senhas no zip
