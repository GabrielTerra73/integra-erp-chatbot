# mock-erp

ERP simulado que expõe representantes, clientes e títulos fictícios via **SOAP**
(document/literal), no formato de um ERP legado: nomes de campo curtos (`codcli`, `cgccpf`,
`vlrabe`...), autenticação por usuário e senha no corpo da mensagem e paginação.

- WSDL: `http://localhost:8081/erp?wsdl`
- Saúde: `http://localhost:8081/health`

## Operações

`ConsultarRepresentantes`, `ConsultarClientes` e `ConsultarTitulos` recebem os mesmos parâmetros:

| Parâmetro       | Obrigatório | Descrição                                                |
| --------------- | ----------- | -------------------------------------------------------- |
| `usuario`       | sim         | `MOCK_ERP_USER`                                          |
| `senha`         | sim         | `MOCK_ERP_PASSWORD`                                      |
| `alteradoDesde` | não         | só registros com `datalt >= alteradoDesde` (incremental) |
| `pagina`        | não         | começa em 1                                              |
| `tamanhoPagina` | não         | padrão 100, máximo 500                                   |

Resposta: `pagina`, `totalPaginas`, `totalRegistros` e a lista `registro`. A ordem é estável
(`datalt` + chave), então percorrer as páginas nunca pula nem repete um registro.

## Dados

Gerados na subida do serviço com semente fixa (`MOCK_ERP_SEED`) e data de referência = hoje
(UTC). Mesmo dia + mesma semente = mesmos dados. Volume padrão: 20 representantes,
500 clientes e cerca de 5 mil títulos em 3 filiais.

Casos de borda propositais, que o sync-worker precisa tratar:

- ~10% dos CNPJs com máscara (`12.345.678/0001-90`)
- ~1% de CNPJ repetido em códigos de cliente diferentes
- telefones formatados e não formatados; clientes sem e-mail, sem telefone ou sem representante
- títulos vencidos, a vencer, liquidados, cancelados e com pagamento parcial
- campos nulos vêm omitidos da resposta

Situação do título: `AB` aberto, `LQ` liquidado, `CA` cancelado.

## Rodar

```powershell
docker compose up -d --build mock-erp    # pelo compose (usa o .env)
npm test -w @integra/mock-erp            # testes
```
