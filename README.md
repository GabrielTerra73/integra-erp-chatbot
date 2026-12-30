<h1 align="center">integra-erp-chatbot</h1>

<p align="center">
  Integração entre um ERP legado (SOAP) e um chatbot comercial de WhatsApp: espelho de clientes e títulos no PostgreSQL, webhooks de pedidos e atendimentos e avisos de cobrança com rastreio de cada execução.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
</p>

## Sobre

O projeto nasceu de automações que desenvolvi e mantive em produção numa indústria que fabricava e
vendia o próprio produto. Aqui ele foi reescrito do zero, com arquitetura revisada e dados fictícios
gerados por script. O ERP e o chatbot são simulados, mas seguem contratos de integrações reais.

O problema: o comercial vende e cobra pelo WhatsApp, mas os dados do cliente estão no ERP. Sem
integração, o bot não sabe com quem está falando, os pedidos feitos no chat não voltam para uma base
consultável e a cobrança depende de planilhas exportadas à mão, com clientes avisados em dobro ou
não avisados.

> Em desenvolvimento. Andamento na seção [Roadmap](#roadmap).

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

| Componente         | Pasta                                    | Função                                                   |
| ------------------ | ---------------------------------------- | -------------------------------------------------------- |
| Banco              | [`db`](db)                               | Schemas `erp`, `chatbot` e `controle`, migrations em SQL |
| ERP simulado       | [`services/mock-erp`](services/mock-erp) | Clientes e títulos fictícios via SOAP                    |
| API                | `services/api`                           | Consultas REST e recepção dos webhooks do chatbot        |
| Chatbot simulado   | `services/mock-chatbot`                  | Dispara webhooks e recebe as mensagens de cobrança       |
| Sincronização      | `workers/sync`                           | Carga incremental do ERP para o PostgreSQL               |
| Avisos de cobrança | `workers/notifier`                       | Avisos de título a vencer e vencido                      |

## Tecnologias

- Node.js 22, Express 5, node-soap
- Python 3.13, zeep, psycopg
- PostgreSQL 18
- Docker Compose
- GitHub Actions, pre-commit, gitleaks, ESLint, Prettier, Ruff

## Conceitos Aplicados

- **Idempotência no banco:** webhooks únicos por `(chat_id, enviado_em)` e avisos únicos por
  `(titulo_id, regra)`. Reenvio do chatbot ou dois processos simultâneos não duplicam registros.
- **Carga incremental:** consulta ao ERP só a partir da última alteração gravada, com paginação em
  ordem estável para não pular nem repetir registros.
- **Integração com ERP legado:** SOAP com campos crípticos (`codcli`, `cgccpf`, `vlrabe`) e dados
  sujos de propósito (CNPJ com e sem máscara, CNPJ duplicado, telefones em formatos variados,
  pagamento parcial), tratados na camada de sincronização.
- **Regras de negócio no schema:** documento só com dígitos, saldo nunca maior que o valor, título
  liquidado sempre com data de pagamento.
- **Migrations versionadas:** uma transação por arquivo, advisory lock contra execução simultânea e
  checksum que bloqueia edição de migration já aplicada.
- **Rastreio de execuções:** cada processo registra status, volume, duração e erro em
  `controle.execucao`; execuções interrompidas são encerradas como `FAILED`. A view
  `controle.vw_execucao` serve de base para indicadores como taxa de falha e duração P90.

Decisões de modelagem: [docs/modelo-de-dados.md](docs/modelo-de-dados.md).

## Como Executar

Pré-requisitos: Docker com Compose, Node.js 22.18+ e Python 3.13+.

```bash
git clone https://github.com/GabrielTerra73/integra-erp-chatbot.git
cd integra-erp-chatbot
cp .env.example .env
docker compose up -d --build
npm install
npm run db:migrate
npm test
```

- WSDL do ERP simulado: <http://localhost:8081/erp?wsdl>
- Console do banco: `docker compose exec db psql -U integra -d integra`

## Roadmap

- [x] Ambiente, lint, CI e varredura de segredos
- [x] Modelagem e migrations
- [x] Dados fictícios e ERP simulado
- [ ] API de consulta
- [ ] Webhooks do chatbot e chatbot simulado
- [ ] Sincronização ERP → PostgreSQL
- [ ] Avisos de cobrança
- [ ] Testes ponta a ponta e stack completa no Docker Compose
- [ ] Documentação OpenAPI e demonstração

## Créditos

Desenvolvido por **Gabriel Terra**.

Todos os direitos reservados. O código está público para avaliação e não é licenciado para uso.

<p align="center">
  <a href="https://github.com/GabrielTerra73">
    <img src="https://img.shields.io/badge/GitHub-GabrielTerra73-181717?style=for-the-badge&logo=github" alt="GitHub" />
  </a>
</p>
