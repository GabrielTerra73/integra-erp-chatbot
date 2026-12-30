# integra-erp-chatbot

[![CI](https://github.com/GabrielTerra73/integra-erp-chatbot/actions/workflows/ci.yml/badge.svg)](https://github.com/GabrielTerra73/integra-erp-chatbot/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/Node-22-339933?logo=node.js&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![Status](https://img.shields.io/badge/status-em%20desenvolvimento-orange)

Integração entre um **ERP legado (SOAP)** e um **chatbot comercial de WhatsApp**: mantém um
espelho dos clientes e títulos do ERP no PostgreSQL, recebe pedidos e atendimentos do chatbot via
webhook e dispara avisos de cobrança, com cada execução registrada para auditoria.

> **Projeto de portfólio.** Nasceu de automações que construí e mantive em produção numa
> distribuidora, aqui reescritas do zero com arquitetura revisada. Todos os dados são fictícios e
> gerados por script; o ERP e o chatbot são simulados, mas seguem contratos de integrações reais.

---

## O problema

Em distribuidoras, o comercial vende e cobra pelo WhatsApp, mas a informação do cliente está no
ERP. Sem integração:

- o bot **não sabe com quem está falando** (CNPJ, situação financeira, último pedido);
- **pedidos feitos no chat não voltam** para uma base consultável;
- a **cobrança depende de planilhas** exportadas à mão, e o mesmo cliente recebe aviso duplicado
  ou não recebe nenhum.

## O que o projeto faz

| Fluxo                  | Descrição                                                                        | Status           |
| ---------------------- | -------------------------------------------------------------------------------- | ---------------- |
| **Sincronização**      | Carga incremental de representantes, clientes e títulos do ERP para o PostgreSQL | 🚧 Etapa 5       |
| **Consulta**           | API REST para o chatbot e outros sistemas consultarem cliente, títulos e pedidos | 🚧 Etapa 3       |
| **Eventos do chatbot** | Webhooks de pedido, atendimento e contato, assinados com HMAC e idempotentes     | 🚧 Etapa 4       |
| **Cobrança**           | Avisos de título a vencer e vencido, com garantia de envio único                 | 🚧 Etapa 6       |
| **Rastreio**           | Toda execução registrada com status, volume, duração e erro                      | ✅ modelo pronto |

## Arquitetura

```mermaid
flowchart LR
  ERP[mock-erp<br/>SOAP] -->|carga incremental| SYNC[sync-worker<br/>Python]
  SYNC --> DB[(PostgreSQL)]
  BOT[mock-chatbot] -->|webhooks HMAC| API[api<br/>Node/Express]
  API <--> DB
  DB --> NOT[notifier<br/>Python]
  NOT -->|mensagens| BOT
  SYNC -. execuções .-> CTRL[(controle.execucao)]
  NOT -. execuções .-> CTRL
```

Fluxo de cobrança, do ERP até a mensagem:

```mermaid
sequenceDiagram
  participant ERP as mock-erp
  participant S as sync-worker
  participant DB as PostgreSQL
  participant N as notifier
  participant B as chatbot
  S->>ERP: ConsultarTitulos(alteradoDesde, página)
  ERP-->>S: títulos alterados
  S->>DB: upsert erp.titulos + registro em controle.execucao
  N->>DB: títulos abertos que vencem em 3 dias
  N->>DB: INSERT chatbot.envios ON CONFLICT DO NOTHING
  Note over N,DB: só segue se o envio ainda não existia
  N->>B: mensagem de aviso
  N->>DB: marca envio como ENVIADO
```

| Componente         | Pasta                                    | Tecnologia                 | Status |
| ------------------ | ---------------------------------------- | -------------------------- | ------ |
| Banco e migrations | [`db`](db)                               | PostgreSQL 18, SQL         | ✅     |
| ERP simulado       | [`services/mock-erp`](services/mock-erp) | Node 22, SOAP, Faker       | ✅     |
| API e webhooks     | `services/api`                           | Node 22, Express 5         | 🚧     |
| Chatbot simulado   | `services/mock-chatbot`                  | Node 22                    | 🚧     |
| Sincronização      | `workers/sync`                           | Python 3.13, zeep, psycopg | 🚧     |
| Avisos de cobrança | `workers/notifier`                       | Python 3.13                | 🚧     |

## Destaques técnicos

**Idempotência garantida pelo banco, não só pelo código.** Webhooks são únicos por
`(chat_id, enviado_em)` e avisos por `(titulo_id, regra)`. Um reenvio do chatbot ou dois
notifiers rodando ao mesmo tempo não duplicam nada.

**Carga incremental confiável.** O ERP é consultado só a partir da última alteração já gravada
(marca d'água), com paginação em ordem estável: nenhum registro é pulado ou repetido entre páginas.

**ERP legado de verdade, mesmo simulado.** O `mock-erp` responde em SOAP, com nomes de campo
crípticos (`codcli`, `cgccpf`, `vlrabe`) e os problemas que aparecem em produção: CNPJ com e sem
máscara, CNPJ duplicado em cadastros diferentes, telefones em formatos variados, títulos com
pagamento parcial. Traduzir e limpar isso é responsabilidade explícita do sync.

**Regras de negócio protegidas no schema.** Documento só com dígitos, saldo nunca maior que o
valor, título liquidado sempre com data. Dado inválido não entra, venha de onde vier.

**Migrations seguras.** Cada arquivo roda numa transação; execuções simultâneas esperam uma à
outra (advisory lock); editar uma migration já aplicada é bloqueado por checksum.

**Segredos fora do código.** Credenciais só em `.env`; gitleaks roda no pre-commit e no CI.

Detalhes e justificativas: [docs/modelo-de-dados.md](docs/modelo-de-dados.md).

## Observabilidade

Todo processo abre um registro em `controle.execucao` (RUNNING) e o fecha com `SUCCESS`, `WARNING`
ou `FAILED`, registrando volume lido e gravado, duração e mensagem. Execuções que ficam presas por
queda do processo são encerradas automaticamente como `FAILED`.

A view `controle.vw_execucao` é a fonte para acompanhar a saúde das integrações: taxa de falha por
processo, duração média e P90, volume processado e execuções com aviso.

## Como rodar

Pré-requisitos: Docker com Compose, Node 22.18+, Python 3.13+.

```bash
cp .env.example .env              # ajuste as senhas
docker compose up -d --build      # PostgreSQL + mock-erp
npm install
npm run db:migrate                # cria os schemas erp, chatbot e controle
npm test                          # testes dos serviços Node
```

- ERP simulado: <http://localhost:8081/erp?wsdl>
- Console do banco: `docker compose exec db psql -U integra -d integra`

Rotina de desenvolvimento e solução de problemas:
[docs/guia-desenvolvimento.md](docs/guia-desenvolvimento.md).

## Qualidade

- **CI** a cada push: varredura de segredos, lint (ESLint, Prettier, Ruff), testes e migrations
  aplicadas duas vezes contra PostgreSQL 18 (prova de idempotência).
- **Pre-commit** local com os mesmos controles.
- **Testes** do mock-erp: validação de CNPJ, reprodutibilidade dos dados, coerência com as regras
  do banco e paginação completa via cliente SOAP real.

## Roadmap

- [x] Etapa 0: ambiente, lint, CI e proteção contra segredos
- [x] Etapa 1: modelagem e migrations
- [x] Etapa 2: dados fictícios e mock-erp
- [ ] Etapa 3: API de consulta
- [ ] Etapa 4: webhooks do chatbot e mock-chatbot
- [ ] Etapa 5: sync-worker
- [ ] Etapa 6: notifier
- [ ] Etapa 7: testes e CI completos, stack inteira no compose
- [ ] Etapa 8: OpenAPI, demo e versão 1.0

## Em produção, eu acrescentaria

- Provedor real de WhatsApp (API oficial da Meta) no lugar do `mock-chatbot`, atrás da mesma interface.
- Fila (ex.: Redis ou RabbitMQ) entre webhook e gravação, para absorver picos.
- Segredos em cofre (ex.: Vault ou o gerenciador da nuvem) em vez de `.env`.
- Métricas e alertas sobre `controle.execucao` (falha consecutiva, atraso da carga).

## Autor

**Gabriel Terra** · Desenvolvimento back-end, integrações e dados ·
[GitHub](https://github.com/GabrielTerra73)

## Licença

Todos os direitos reservados. O código está público para avaliação e não é licenciado para uso.
