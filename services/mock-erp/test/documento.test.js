import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cnpjValido, formatarCnpj, gerarCnpj } from '../src/documento.js'

test('reconhece CNPJ válido e inválido', () => {
  assert.equal(cnpjValido('11222333000181'), true)
  assert.equal(cnpjValido('11222333000182'), false) // dígito errado
  assert.equal(cnpjValido('11111111111111'), false) // repetido
  assert.equal(cnpjValido('11.222.333/0001-81'), false) // só aceita dígitos
})

test('gera CNPJs válidos', () => {
  for (let i = 0; i < 1000; i++) assert.ok(cnpjValido(gerarCnpj(Math.random)))
})

test('formata com máscara', () => {
  assert.equal(formatarCnpj('11222333000181'), '11.222.333/0001-81')
})
