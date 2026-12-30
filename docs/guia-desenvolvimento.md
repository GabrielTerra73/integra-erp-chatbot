# Guia de desenvolvimento

Material de apoio para trabalhar no projeto sem depender do histórico do chat.
Comandos para **PowerShell no Windows**, rodando na pasta `D:\Projetos\integra-erp-chatbot`.

---

## 1. Rotina do dia a dia

```powershell
# Abrir o Docker Desktop (se não estiver aberto) e esperar "Engine running"
Start-Process "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"

docker compose up -d --build --wait   # sobe PostgreSQL e mock-erp (rebuild se o código mudou)
npm run db:migrate               # aplica migrations novas (seguro rodar sempre)
npm run lint                     # ESLint + Prettier
npm test                         # testes de todos os serviços Node
python -m pre_commit run --all-files   # mesmas verificações do commit
```

Encerrar o dia:

```powershell
docker compose stop              # para o banco, mantém os dados
```

## 2. Receber uma etapa nova do Claude

O Claude não grava dentro de `.git`. Cada etapa chega como um **pacote git**
(`_sync\integra.bundle`, pasta ignorada pelo git). Para aplicar:

```powershell
git status                       # precisa estar limpo; se não, faça commit antes
git pull _sync\integra.bundle main
git log --oneline -5             # confere o commit novo
npm install                      # se package.json mudou
npm run db:migrate               # se entrou migration nova
```

Se a etapa trouxe variáveis novas no `.env.example`, copie as linhas novas para o seu `.env`
(o `docker compose` avisa: `required variable ... is missing a value`).

Se o `git pull` reclamar de arquivos não rastreados que seriam sobrescritos, é porque o Claude
também gravou os arquivos soltos na pasta. Resolva com:

```powershell
git fetch _sync\integra.bundle main
git reset --hard FETCH_HEAD
```

> `reset --hard` descarta alterações locais não commitadas. Faça commit do que for seu antes.

## 3. Banco de dados

```powershell
# Console SQL
docker compose exec db psql -U integra -d integra

# Comandos úteis dentro do psql
\dn                    -- schemas
\dt erp.*              -- tabelas de um schema
\d erp.titulos         -- estrutura de uma tabela
SELECT * FROM controle.vw_execucao ORDER BY inicio DESC LIMIT 20;
\q                     -- sair
```

Recriar o banco do zero (apaga **todos** os dados locais):

```powershell
docker compose down -v
docker compose up -d --wait
npm run db:migrate
```

Regras das migrations:

- Arquivo novo em `db/migrations` com o próximo número: `005_descricao.sql`.
- **Nunca edite** uma migration já aplicada. O runner acusa (`foi alterada depois de aplicada`).
  A correção vai num arquivo novo.

## 4. mock-erp (ERP simulado)

```powershell
docker compose up -d --build mock-erp
docker compose logs mock-erp          # mostra quantos registros foram gerados
start http://localhost:8081/erp?wsdl  # WSDL no navegador
```

Testar uma chamada SOAP pelo PowerShell (troque usuário e senha pelos do `.env`):

```powershell
$corpo = @'
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:e="http://integra.exemplo/erp">
  <soap:Body>
    <e:ConsultarClientes>
      <e:usuario>integra</e:usuario><e:senha>troque-esta-senha</e:senha>
      <e:pagina>1</e:pagina><e:tamanhoPagina>2</e:tamanhoPagina>
    </e:ConsultarClientes>
  </soap:Body>
</soap:Envelope>
'@
Invoke-WebRequest http://localhost:8081/erp -Method Post -Body $corpo `
  -ContentType "text/xml; charset=utf-8" -Headers @{ SOAPAction = "ConsultarClientes" } |
  Select-Object -ExpandProperty Content
```

Também funciona no SoapUI ou no Postman importando o WSDL. Detalhes das operações e dos
casos de borda: [services/mock-erp/README.md](../services/mock-erp/README.md).

## 5. Git

```powershell
git status
git add -A
git commit -m "feat: descrição curta"     # o pre-commit roda sozinho
git log --oneline --graph -10
```

Prefixos de commit usados no projeto:

| Prefixo     | Quando                                    |
| ----------- | ----------------------------------------- |
| `feat:`     | funcionalidade nova                       |
| `fix:`      | correção de bug                           |
| `chore:`    | configuração, dependências, estrutura     |
| `docs:`     | documentação                              |
| `test:`     | testes                                    |
| `refactor:` | mudança de código sem mudar comportamento |

Se o pre-commit bloquear o commit:

- **gitleaks** achou algo parecido com segredo: tire do código e use variável no `.env`.
- **end-of-file / trailing whitespace**: ele já corrigiu o arquivo; rode `git add -A` e commit de novo.
- **ruff**: veja a linha indicada; `ruff check --fix .` corrige o que for automático.

Publicação no GitHub: **ainda não**. Só na Etapa 8, depois de revisar o histórico.

## 6. Ambiente: problemas já resolvidos

| Sintoma                                                   | Causa                                       | Solução                                                                                                                                                                                                                                                  |
| --------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docker` não é reconhecido                                | Docker Desktop não instalado                | `winget install -e --id Docker.DockerDesktop`                                                                                                                                                                                                            |
| `failed to connect to the docker API at npipe:...`        | Docker Desktop fechado                      | Abrir o Docker Desktop e esperar "Engine running"                                                                                                                                                                                                        |
| "Virtual Machine Platform is not enabled"                 | Recurso do Windows desligado                | PowerShell **Administrador**: `Enable-WindowsOptionalFeature -Online -FeatureName VirtualMachinePlatform -NoRestart` e `Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Windows-Subsystem-Linux -NoRestart`, depois **reiniciar** o Windows |
| `pre-commit` não é reconhecido                            | Pasta `Scripts` do Python fora do PATH      | Usar `python -m pre_commit ...`                                                                                                                                                                                                                          |
| `npm warn EBADENGINE ... node >=22.18`                    | Node antigo                                 | `winget upgrade -e --id OpenJS.NodeJS.22` e reabrir o terminal                                                                                                                                                                                           |
| `npm run db:migrate` com `ECONNREFUSED`                   | Banco não está de pé                        | `docker compose up -d --wait`                                                                                                                                                                                                                            |
| `required variable MOCK_ERP_USER is missing a value`      | `.env` sem as variáveis novas               | Copiar as linhas novas do `.env.example` para o `.env`                                                                                                                                                                                                   |
| `npm run db:migrate` com `password authentication failed` | `.env` diferente do usado ao criar o volume | Ajustar o `.env` ou recriar o banco (seção 3)                                                                                                                                                                                                            |

Versões esperadas: Node **22.18+**, Python **3.13**, Docker Desktop com WSL2.

## 7. Cronograma do P1

| Etapa                         | Período  | Entrega                                                                      | Status |
| ----------------------------- | -------- | ---------------------------------------------------------------------------- | ------ |
| 0. Ambiente                   | 29–30/12 | Estrutura, compose, lint, pre-commit, CI                                     | ✅     |
| 1. Modelagem                  | 30/12    | Migrations `erp`, `chatbot`, `controle` + runner + doc do modelo             | ✅     |
| 2. Dados fictícios + mock-erp | 30/12    | Gerador com seed fixa; serviço SOAP `ConsultarClientes` / `ConsultarTitulos` | ✅     |
| 3. API core                   | 05–07/01 | Express em camadas; consultas de clientes, títulos e pedidos; `/health`      | ⬜     |
| 4. Webhooks do chatbot        | 08–10/01 | 3 webhooks com HMAC, CNPJ normalizado, idempotência; mock-chatbot            | ⬜     |
| 5. sync-worker                | 11–13/01 | Carga incremental ERP → Postgres; `controle.execucao`; retry                 | ⬜     |
| 6. notifier                   | 14–15/01 | Regras a vencer / vencido; envio único por título e regra                    | ⬜     |
| 7. Testes e CI                | 16–17/01 | CI completo, testes dos pontos críticos, imagens não-root                    | ⬜     |
| 8. Entrega                    | 18–20/01 | README final, OpenAPI, demo em GIF, publicação                               | ⬜     |

Critério de "pronto" de cada etapa: está no README, seção **Status**.

## 8. Mapa do projeto

```
db/
  migrations/     SQL numerado, aplicado por npm run db:migrate
  migrate.js      runner das migrations
docs/
  modelo-de-dados.md   diagrama e decisões do banco
  guia-desenvolvimento.md   este arquivo
services/
  api/            API REST + webhooks (Etapas 3 e 4)
  mock-erp/       ERP simulado em SOAP (Etapa 2) - src/, wsdl/, test/
  mock-chatbot/   chatbot simulado (Etapa 4)
workers/
  sync/           carga ERP → Postgres em Python (Etapa 5)
  notifier/       avisos de cobrança em Python (Etapa 6)
.github/workflows/ci.yml   CI: segredos, lint, migrations, Python
```
