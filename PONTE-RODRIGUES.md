# Ponte Toca Pet ⇄ Grupo Rodrigues Freelancers (v4.7)

## A ideia
A Toca Pet entra na Rodrigues **como uma empresa** (igual a um restaurante que pede garçom).
- Na pet, o TuTu pede um freelancer para uma ou mais visitas (Mais › Freelancers Rodrigues, ou junto com o "Aceitar pedido").
- O pedido aparece no **app Rodrigues Freelancers** para quem tem a função de pet **verificada**.
- O freelancer usa **só o app da Rodrigues**: aceita, liga a localização, bate entrada e saída e marca a rotina.
- Tudo volta para a pet e passa pelas mesmas regras de sempre: o cliente recebe "chegou/saiu", o TuTu vê no mapa ao vivo,
  recebe alerta se ele estiver sem localização 2h antes e a folha de ponto fica completa.
- Não existe painel de freelancer na pet para isso. O cadastro dele aparece na equipe da pet só como "freelancer Rodrigues" (sem login).

## Funções de pet (mesmas ids nos dois sistemas)
| id | nome |
|---|---|
| pet_cuidador | Cuidador(a) de pets (cães e gatos) |
| pet_cuidador_caes | Cuidador(a) de cães |
| pet_cuidador_gatos | Cuidador(a) de gatos |
| pet_passeador | Passeador(a) de cães |

Na atualização da Rodrigues: essas funções aparecem para 100% dos freelancers marcarem sim/não. Ao ligar uma, o freelancer vai para a
conversa do suporte e um pop-up volta sempre até ele mandar fotos e provas de experiência. Sem prova aprovada, a função fica "não verificada"
e ele não recebe pedidos de pet (ou tem que desligar a função). Vale para mulher e homem.

## Ligar (na atualização da Rodrigues)
No Render da **pet**: `RODRIGUES_PONTE_URL` (endereço do servidor da Rodrigues) e `RODRIGUES_PONTE_SEGREDO` (40+ letras e números, gerado no próprio Render).
No Render da **Rodrigues**: o mesmo segredo e o endereço da pet. O segredo nunca vai para o chat, nem para ninguém.
Opcional na pet: `PET_API_URL` (ex.: https://toca-pet-api.onrender.com) para a Rodrigues saber onde devolver os eventos.

## Segurança
- Toda mensagem leva `X-Ponte-Tempo` (segundos) e `X-Ponte-Assinatura` = HMAC-SHA256(segredo, `tempo.corpo`) em hexadecimal.
- Recusa mensagem com mais de 5 minutos ou assinatura errada. Cada evento tem `id` único: repetido é ignorado.
- Antes do aceite a Rodrigues só recebe bairro, zona, ponto aproximado (~1 km), datas/horários, pets (quantidade e espécie) e valor.
  Endereço, "como entrar" e cuidados dos pets vão só na resposta do aceite, para quem aceitou.

## Pet → Rodrigues
`POST {RODRIGUES_PONTE_URL}/api/ponte/pet/solicitacoes` — formato do pedido de empresa da Rodrigues:
```json
{ "tipo": "solicitacao", "versao": 1, "origem": "toca-pet", "solicitacao_id": 12,
  "titulo": "Pet · Cuidador(a) de gatos · Vila Mariana", "areas": ["pet_cuidador_gatos"],
  "vagas_detalhe": [{ "area": "pet_cuidador_gatos", "sexo": "tanto_faz", "qtd": 1 }], "quantidade": 1,
  "datas": [{ "visita_id": 345, "data": "2027-01-10", "hora_inicio": "10:00", "hora_fim": "11:00" }],
  "bairro": "Vila Mariana", "zona": "Zona Sul", "latitude": -23.59, "longitude": -46.63,
  "valor_hora_oferecido": 35, "pets": "1 gato", "observacoes": "...", "exige_funcao_verificada": true,
  "callback_url": "https://toca-pet-api.onrender.com/api/ponte/rodrigues/eventos" }
```
Resposta esperada: `{ "ok": true, "rodrigues_pedido_id": "..." }`. Sem resposta, a pet tenta de novo a cada 5 min (até 20 vezes).
Cancelar: `POST {RODRIGUES_PONTE_URL}/api/ponte/pet/solicitacoes/cancelar` `{ "solicitacao_id", "rodrigues_pedido_id", "motivo" }`.

## Rodrigues → Pet (eventos)
`POST {PET}/api/ponte/rodrigues/eventos` com `{ "id": "único", "tipo": "...", "solicitacao_id": 12, ... }`
| tipo | campos | o que acontece na pet |
|---|---|---|
| recebida | rodrigues_pedido_id | marca como enviada |
| aceita | freelancer {id, nome, telefone} | cria/atualiza o freelancer, passa as visitas para ele, avisa o cliente. **Responde** `servico` (visitas, endereço, como entrar, pets) |
| sem_freelancer | motivo | avisa o TuTu |
| cancelada | motivo | visitas voltam para o TuTu |
| localizacao | lat, lng, em_servico | mapa ao vivo e janela de 2h |
| entrada | visita_id, lat, lng | ponto de entrada (mesmas regras); cliente recebe "chegou" |
| saida | visita_id, lat, lng, motivo? | ponto de saída (409 se cedo sem motivo); cliente recebe "saiu" |
| rotina_ver | visita_id | responde a rotina da visita |
| rotina | visita_id, item, ok | marca o item (cliente vê ao vivo) |
