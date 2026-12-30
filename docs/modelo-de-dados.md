# Modelo de dados

Três schemas, cada um com um único dono de escrita:

| Schema     | Quem escreve               | Conteúdo                                      |
| ---------- | -------------------------- | --------------------------------------------- |
| `erp`      | `workers/sync`             | Espelho de representantes, clientes e títulos |
| `chatbot`  | `services/api`, `notifier` | Contatos, atendimentos, pedidos e envios      |
| `controle` | todos os processos         | Histórico de execuções                        |

```mermaid
erDiagram
  REPRESENTANTES ||--o{ CLIENTES : atende
  CLIENTES ||--o{ TITULOS : deve
  REPRESENTANTES ||--o{ TITULOS : comissiona
  CONTATOS ||--o{ CONTATO_CLIENTE : fala_por
  CLIENTES ||--o{ CONTATO_CLIENTE : tem
  CLIENTES ||--o{ PEDIDOS : faz
  PEDIDOS ||--|{ PEDIDO_ITENS : contem
  CLIENTES ||--o{ ATENDIMENTOS : recebe
  TITULOS ||--o{ ENVIOS : notificado_por

  REPRESENTANTES { int codigo PK }
  CLIENTES { int codigo PK  varchar documento UK  int representante_codigo FK }
  TITULOS { bigint id PK  smallint filial  varchar numero  date vence_em  numeric saldo  varchar situacao }
  CONTATOS { varchar telefone PK }
  CONTATO_CLIENTE { varchar telefone PK  int cliente_codigo PK }
  PEDIDOS { bigint id PK  text chat_id  timestamptz enviado_em  varchar documento }
  PEDIDO_ITENS { bigint pedido_id PK  smallint item PK  text sku }
  ATENDIMENTOS { bigint id PK  text chat_id  timestamptz enviado_em }
  ENVIOS { bigint id PK  bigint titulo_id  varchar regra }
```

`controle.execucao` não aparece no diagrama porque não se relaciona com os dados de negócio.

## Decisões

- **Chaves naturais do ERP preservadas** (`clientes.codigo`, `titulos.filial + numero`). A carga
  incremental faz upsert direto por elas, sem tabela de-para.
- **`alterado_em` como marca d'água.** O sync busca no ERP só o que mudou desde o maior
  `alterado_em` já gravado.
- **Documento só com dígitos, validado no banco** (11 ou 14). CNPJ com máscara é normalizado antes
  de gravar; o banco recusa o que escapar.
- **Idempotência no banco, não só no código.** `UNIQUE (chat_id, enviado_em)` nos webhooks e
  `UNIQUE (titulo_id, regra)` nos envios: um reenvio do chatbot ou um notifier rodando duas vezes
  não duplica nada, mesmo com dois processos concorrentes.
- **Pedido aceito mesmo sem cliente no espelho.** `cliente_codigo` fica nulo e o documento é
  guardado; o vínculo acontece quando o sync trouxer o cliente.
- **Itens de pedido em tabela própria**, não em colunas fixas por produto: o catálogo muda sem
  migration.
- **Execuções presas.** `controle.encerrar_execucoes_presas(processo, limite)` marca como `FAILED`
  o que ficou `RUNNING` além do limite (processo que caiu sem fechar a execução).

## Migrations

Arquivos SQL numerados em `db/migrations`, aplicados por `npm run db:migrate`
([db/migrate.js](../db/migrate.js)):

- cada arquivo roda numa transação e fica registrado em `public.schema_migrations`;
- rodar de novo não faz nada; dois processos ao mesmo tempo esperam um ao outro (advisory lock);
- migration já aplicada não pode ser editada: o checksum acusa. A correção vai num arquivo novo.
