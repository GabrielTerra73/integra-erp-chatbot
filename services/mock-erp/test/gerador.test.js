import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cnpjValido } from '../src/documento.js'
import { gerarDados } from '../src/gerador.js'

const hoje = new Date('2026-06-15T00:00:00Z')
const dados = gerarDados({ semente: 7, hoje })

test('mesma semente e data geram os mesmos dados', () => {
  assert.deepEqual(gerarDados({ semente: 7, hoje }), dados)
  assert.notDeepEqual(gerarDados({ semente: 8, hoje }).clientes, dados.clientes)
})

test('clientes: documento válido depois de normalizado, com os casos de borda presentes', () => {
  const docs = dados.clientes.map((c) => c.cgccpf.replace(/\D/g, ''))
  assert.ok(docs.every(cnpjValido))
  assert.ok(
    dados.clientes.some((c) => c.cgccpf.includes('/')),
    'algum CNPJ com máscara',
  )
  assert.ok(new Set(docs).size < docs.length, 'algum CNPJ duplicado')
  assert.ok(
    dados.clientes.some((c) => c.intnet === null),
    'algum cliente sem e-mail',
  )
})

test('títulos coerentes com as regras do banco', () => {
  const chaves = new Set()
  for (const t of dados.titulos) {
    chaves.add(`${t.codfil}-${t.numtit}`)
    assert.ok(t.vlrabe >= 0 && t.vlrabe <= t.vlrori)
    assert.ok(t.vctpro >= t.datemi)
    assert.equal(t.sittit === 'LQ', t.datpgt !== null)
    if (t.sittit !== 'AB') assert.equal(t.vlrabe, 0)
  }
  assert.equal(chaves.size, dados.titulos.length, 'filial + número é único')

  const iso = hoje.toISOString().slice(0, 10)
  const abertos = dados.titulos.filter((t) => t.sittit === 'AB')
  assert.ok(
    abertos.some((t) => t.vctpro < iso),
    'há títulos vencidos',
  )
  assert.ok(
    abertos.some((t) => t.vctpro >= iso),
    'há títulos a vencer',
  )
})
