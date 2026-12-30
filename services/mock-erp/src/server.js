import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import soap from 'soap'
import { gerarDados } from './gerador.js'
import { criarServico } from './servico.js'

const porta = Number(process.env.MOCK_ERP_PORT ?? 8081)
const credenciais = { usuario: process.env.MOCK_ERP_USER, senha: process.env.MOCK_ERP_PASSWORD }
if (!credenciais.usuario || !credenciais.senha) {
  console.error('Defina MOCK_ERP_USER e MOCK_ERP_PASSWORD')
  process.exit(1)
}

const dados = gerarDados({ semente: Number(process.env.MOCK_ERP_SEED ?? 42) })
const wsdl = readFileSync(join(import.meta.dirname, '..', 'wsdl', 'erp.wsdl'), 'utf8')

const servidor = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' })
    return res.end(JSON.stringify({ status: 'ok' }))
  }
  res.writeHead(404).end()
})

soap.listen(servidor, '/erp', criarServico(dados, credenciais), wsdl)
servidor.listen(porta, () => {
  console.log(
    `mock-erp em http://localhost:${porta}/erp?wsdl ` +
      `(${dados.representantes.length} representantes, ${dados.clientes.length} clientes, ${dados.titulos.length} títulos)`,
  )
})
