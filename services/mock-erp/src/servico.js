// Regras das operações SOAP: autenticação, filtro incremental e paginação.
import { timingSafeEqual } from 'node:crypto'

export const TAMANHO_PADRAO = 100
export const TAMANHO_MAXIMO = 500

function falha(mensagem, codigo = 'soap:Client') {
  return { Fault: { faultcode: codigo, faultstring: mensagem } }
}

function igual(a = '', b = '') {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Filtra por alteradoDesde, ordena de forma estável e devolve uma página. */
export function paginar(
  lista,
  chave,
  { alteradoDesde, pagina = 1, tamanhoPagina = TAMANHO_PADRAO } = {},
) {
  pagina = Number(pagina)
  tamanhoPagina = Number(tamanhoPagina)
  if (!Number.isInteger(pagina) || pagina < 1) throw falha('pagina deve ser inteiro >= 1')
  if (!Number.isInteger(tamanhoPagina) || tamanhoPagina < 1 || tamanhoPagina > TAMANHO_MAXIMO) {
    throw falha(`tamanhoPagina deve estar entre 1 e ${TAMANHO_MAXIMO}`)
  }

  let filtrados = lista
  if (alteradoDesde) {
    const desde = new Date(alteradoDesde)
    if (Number.isNaN(desde.getTime())) throw falha('alteradoDesde inválido')
    filtrados = lista.filter((r) => new Date(r.datalt) >= desde)
  }
  // datalt + chave: a ordem não muda entre páginas, então nenhum registro some ou repete
  const ordenados = filtrados.toSorted(
    (a, b) => a.datalt.localeCompare(b.datalt) || chave(a).localeCompare(chave(b)),
  )

  const totalRegistros = ordenados.length
  return {
    pagina,
    totalPaginas: Math.max(1, Math.ceil(totalRegistros / tamanhoPagina)),
    totalRegistros,
    // Campo nulo vai omitido (minOccurs=0): o node-soap gera xsi:nil sem declarar o namespace
    registro: ordenados
      .slice((pagina - 1) * tamanhoPagina, pagina * tamanhoPagina)
      .map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null))),
  }
}

export function criarServico(dados, credenciais) {
  const operacao = (lista, chave) => (args) => {
    if (!igual(args.usuario, credenciais.usuario) || !igual(args.senha, credenciais.senha)) {
      throw falha('Credenciais inválidas')
    }
    return paginar(lista, chave, args)
  }

  return {
    ErpService: {
      ErpPort: {
        ConsultarRepresentantes: operacao(dados.representantes, (r) =>
          String(r.codrep).padStart(10, '0'),
        ),
        ConsultarClientes: operacao(dados.clientes, (c) => String(c.codcli).padStart(10, '0')),
        ConsultarTitulos: operacao(dados.titulos, (t) => `${t.codfil}-${t.numtit}`),
      },
    },
  }
}
