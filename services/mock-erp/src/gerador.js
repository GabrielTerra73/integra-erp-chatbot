// Gera a base fictícia do ERP. Mesma semente + mesma data de referência = mesmos dados.
// Os nomes de campo imitam um ERP legado (codcli, cgccpf, vlrabe...): traduzir para o
// modelo do projeto é trabalho do sync-worker, como seria numa integração real.
import { fakerPT_BR as faker } from '@faker-js/faker'
import { formatarCnpj, gerarCnpj } from './documento.js'

const DIA = 86_400_000

const data = (d) => d.toISOString().slice(0, 10)
const addDias = (d, n) => new Date(d.getTime() + n * DIA)

function telefone() {
  const ddd = faker.helpers.arrayElement(['11', '21', '31', '41', '51', '61', '71', '81'])
  const numero = `9${faker.string.numeric(8)}`
  // ERP legado: parte dos telefones vem formatada, parte só com dígitos
  return faker.datatype.boolean(0.3)
    ? `(${ddd}) ${numero.slice(0, 5)}-${numero.slice(5)}`
    : `55${ddd}${numero}`
}

// hoje à meia-noite UTC: reiniciar o serviço no mesmo dia devolve exatamente os mesmos dados
const hojeUtc = () => new Date(new Date().toISOString().slice(0, 10))

export function gerarDados({
  semente = 42,
  hoje = hojeUtc(),
  representantes = 20,
  clientes = 500,
} = {}) {
  faker.seed(semente)
  faker.setDefaultRefDate(hoje)
  const inicio = addDias(hoje, -365)

  const reps = Array.from({ length: representantes }, (_, i) => ({
    codrep: i + 1,
    nomrep: faker.person.fullName(),
    intnet: faker.internet.email().toLowerCase(),
    sitrep: faker.datatype.boolean(0.9) ? 'A' : 'I',
    datalt: faker.date.between({ from: inicio, to: hoje }).toISOString(),
  }))

  const clis = []
  for (let i = 0; i < clientes; i++) {
    const cadastro = faker.date.between({ from: inicio, to: hoje })
    // ~1% de CNPJ duplicado em outro código: acontece em ERP real e o sync precisa tratar
    const duplicado = i > 0 && faker.datatype.boolean(0.01)
    const cnpj = duplicado
      ? clis[faker.number.int(i - 1)].cgccpf.replace(/\D/g, '')
      : gerarCnpj(() => faker.number.float())
    const empresa = faker.company.name()
    clis.push({
      codcli: 1000 + i,
      // ~10% com máscara, como digitado no cadastro
      cgccpf: faker.datatype.boolean(0.1) ? formatarCnpj(cnpj) : cnpj,
      nomcli: empresa,
      apecli: faker.datatype.boolean(0.8) ? empresa.split(' ')[0].replace(/[,.]/g, '') : null,
      intnet: faker.datatype.boolean(0.9)
        ? faker.internet.email({ provider: 'exemplo.com.br' }).toLowerCase()
        : null,
      foncli: faker.datatype.boolean(0.95) ? telefone() : null,
      sigufs: faker.location.state({ abbreviated: true }),
      cidcli: faker.location.city(),
      codrep: faker.datatype.boolean(0.95)
        ? faker.number.int({ min: 1, max: representantes })
        : null,
      sitcli: faker.datatype.boolean(0.95) ? 'A' : 'I',
      datcad: data(cadastro),
      datalt: faker.date.between({ from: cadastro, to: hoje }).toISOString(),
    })
  }

  const tits = []
  const sequencia = { 1: 0, 2: 0, 3: 0 }
  for (const cli of clis) {
    const quantidade = faker.number.int({ min: 0, max: 20 })
    for (let j = 0; j < quantidade; j++) {
      const codfil = faker.number.int({ min: 1, max: 3 })
      const emissao = faker.date.between({ from: addDias(hoje, -180), to: hoje })
      const vencimento = addDias(emissao, faker.helpers.arrayElement([14, 21, 28, 30, 45, 60]))
      const valor = faker.number.float({ min: 150, max: 25_000, fractionDigits: 2 })
      const vencido = vencimento < hoje

      let sittit = 'AB'
      if (faker.datatype.boolean(0.03)) sittit = 'CA'
      else if (faker.datatype.boolean(vencido ? 0.75 : 0.1)) sittit = 'LQ'

      const pagamento =
        sittit === 'LQ'
          ? faker.date.between({ from: emissao, to: vencido ? addDias(vencimento, 10) : hoje })
          : null
      // ~10% dos abertos com pagamento parcial
      const vlrabe =
        sittit !== 'AB'
          ? 0
          : faker.datatype.boolean(0.1)
            ? Math.round(valor * faker.number.float({ min: 0.2, max: 0.9 }) * 100) / 100
            : valor

      sequencia[codfil]++
      tits.push({
        codfil,
        numtit: `${String(sequencia[codfil]).padStart(6, '0')}-1`,
        codcli: cli.codcli,
        codrep: cli.codrep,
        datemi: data(emissao),
        vctpro: data(vencimento),
        vlrori: valor,
        vlrabe,
        sittit,
        datpgt: pagamento ? data(pagamento > hoje ? hoje : pagamento) : null,
        datalt: (pagamento ?? emissao).toISOString(),
      })
    }
  }

  return { representantes: reps, clientes: clis, titulos: tits }
}
