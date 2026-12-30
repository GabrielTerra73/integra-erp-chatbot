// Ponta a ponta: sobe o serviço SOAP numa porta livre e consulta com um cliente SOAP real.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import soap from 'soap'
import { gerarDados } from '../src/gerador.js'
import { criarServico } from '../src/servico.js'

const credenciais = { usuario: 'teste', senha: 'segredo' }
const dados = gerarDados({ semente: 1, hoje: new Date('2026-06-15T00:00:00Z') })
let servidor
let cliente

before(async () => {
  const wsdl = readFileSync(join(import.meta.dirname, '..', 'wsdl', 'erp.wsdl'), 'utf8')
  servidor = createServer()
  soap.listen(servidor, '/erp', criarServico(dados, credenciais), wsdl)
  await new Promise((ok) => servidor.listen(0, ok))
  const url = `http://localhost:${servidor.address().port}/erp`
  cliente = await soap.createClientAsync(`${url}?wsdl`, { endpoint: url })
})

after(() => servidor.close())

const consultar = async (operacao, args) =>
  (await cliente[`${operacao}Async`]({ ...credenciais, ...args }))[0]

test('percorrer todas as páginas traz cada título uma única vez', async () => {
  const vistos = new Set()
  let pagina = 1
  let resposta
  do {
    resposta = await consultar('ConsultarTitulos', { pagina, tamanhoPagina: 500 })
    for (const t of resposta.registro ?? []) vistos.add(`${t.codfil}-${t.numtit}`)
  } while (pagina++ < resposta.totalPaginas)
  assert.equal(vistos.size, dados.titulos.length)
})

test('alteradoDesde filtra a carga incremental', async () => {
  const desde = '2026-06-01T00:00:00Z'
  const esperado = dados.clientes.filter((c) => c.datalt >= desde).length
  const r = await consultar('ConsultarClientes', { alteradoDesde: desde, tamanhoPagina: 500 })
  assert.equal(r.totalRegistros, esperado)
})

test('recusa credencial errada e página inválida', async () => {
  await assert.rejects(
    cliente.ConsultarClientesAsync({ ...credenciais, senha: 'errada' }),
    /Credenciais inválidas/,
  )
  await assert.rejects(consultar('ConsultarClientes', { tamanhoPagina: 501 }), /tamanhoPagina/)
})
