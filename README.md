# integra-erp-chatbot

Integração entre um ERP e um chatbot comercial de WhatsApp: sincroniza clientes e títulos do ERP,
recebe pedidos e atendimentos via webhook e envia avisos de cobrança, com cada execução registrada
para auditoria.

> Projeto de portfólio. Todos os dados são fictícios e gerados por script. O ERP e o chatbot são
> simulados (`mock-erp`, `mock-chatbot`), mas seguem os contratos de integrações reais (SOAP e
> webhooks JSON).

## Problema

Em distribuidoras, o comercial atende pelo WhatsApp, mas a informação do cliente (CNPJ, títulos
em aberto, último pedido) está no ERP. Sem integração, o bot não sabe com quem fala, pedidos
feitos no chat não voltam para a base e a cobrança depende de planilhas manuais.

## Arquitetura

```mermaid
flowchart LR
  ERP[mock-erp<br/>SOAP] --> SYNC[sync-worker<br/>Python]
  SYNC --> DB[(PostgreSQL)]
  BOT[mock-chatbot] -- webhooks --> API[api<br/>Node/Express]
  API --> DB
  DB --> NOT[notifier<br/>Python]
  NOT --> BOT
  SYNC -. execuções .-> CTRL[(controle.execucao)]
  NOT -. execuções .-> CTRL
```

| Pasta                   | Papel                                                   |
| ----------------------- | ------------------------------------------------------- |
| `services/api`          | API REST e receptor de webhooks (Node 22, Express 5)    |
| `services/mock-erp`     | ERP simulado via SOAP, com dados fictícios              |
| `services/mock-chatbot` | Chatbot simulado: dispara webhooks e registra mensagens |
| `workers/sync`          | Carga incremental ERP → PostgreSQL (Python 3.13)        |
| `workers/notifier`      | Avisos de título a vencer e vencido, com idempotência   |
| `db/migrations`         | Esquema do banco (`erp`, `chatbot`, `controle`)         |
| `docs`                  | Diagramas e decisões                                    |

## Como rodar

Pré-requisitos: Docker com Compose, Node 22+, Python 3.13+.

```bash
cp .env.example .env        # ajuste a senha
docker compose up -d --build   # sobe o PostgreSQL e o mock-erp
npm install
npm run db:migrate          # cria os schemas erp, chatbot e controle
python -m pre_commit install   # verificações antes de cada commit
```

- Modelo de dados e decisões: [docs/modelo-de-dados.md](docs/modelo-de-dados.md)
- Rotina, comandos e solução de problemas: [docs/guia-desenvolvimento.md](docs/guia-desenvolvimento.md)

## Status

- [x] Etapa 0: ambiente, lint, CI e proteção contra segredos
- [x] Etapa 1: modelagem e migrations
- [x] Etapa 2: dados fictícios e mock-erp
- [ ] Etapa 3: API
- [ ] Etapa 4: webhooks do chatbot
- [ ] Etapa 5: sync-worker
- [ ] Etapa 6: notifier
- [ ] Etapa 7: testes e CI completos
- [ ] Etapa 8: documentação e demo

## Licença

Todos os direitos reservados. O código está público para avaliação e não é licenciado para uso.
