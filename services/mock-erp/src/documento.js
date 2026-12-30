// CNPJ: 12 dígitos base + 2 dígitos verificadores (módulo 11)
const PESOS_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
const PESOS_2 = [6, ...PESOS_1]

function digito(base, pesos) {
  const resto = base.reduce((soma, n, i) => soma + n * pesos[i], 0) % 11
  return resto < 2 ? 0 : 11 - resto
}

/** Gera um CNPJ válido (somente dígitos) usando a função aleatória recebida. */
export function gerarCnpj(aleatorio) {
  const base = Array.from({ length: 8 }, () => Math.floor(aleatorio() * 10))
  base.push(0, 0, 0, 1) // matriz
  base.push(digito(base, PESOS_1))
  base.push(digito(base, PESOS_2))
  return base.join('')
}

export function cnpjValido(cnpj) {
  if (!/^\d{14}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false
  const n = [...cnpj].map(Number)
  return digito(n.slice(0, 12), PESOS_1) === n[12] && digito(n.slice(0, 13), PESOS_2) === n[13]
}

export function formatarCnpj(cnpj) {
  return cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
}
