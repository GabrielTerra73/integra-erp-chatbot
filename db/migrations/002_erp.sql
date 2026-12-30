-- Espelho do ERP. As chaves naturais do ERP (codigo, filial + numero) são preservadas
-- para que a carga incremental faça upsert sem depender de IDs gerados aqui.
-- alterado_em vem do ERP e é a marca d'água da carga incremental.

CREATE TABLE erp.representantes (
    codigo       integer PRIMARY KEY,
    nome         text NOT NULL,
    email        text,
    ativo        boolean NOT NULL DEFAULT true,
    alterado_em  timestamptz NOT NULL,
    sincronizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE erp.clientes (
    codigo          integer PRIMARY KEY,
    -- Somente dígitos: a normalização acontece antes de gravar (CPF ou CNPJ)
    documento       varchar(14) NOT NULL UNIQUE CHECK (documento ~ '^([0-9]{11}|[0-9]{14})$'),
    razao_social    text NOT NULL,
    nome_fantasia   text,
    email           text,
    telefone        varchar(13) CHECK (telefone ~ '^[0-9]{10,13}$'),
    uf              char(2),
    cidade          text,
    representante_codigo integer REFERENCES erp.representantes (codigo),
    ativo           boolean NOT NULL DEFAULT true,
    cadastrado_em   date NOT NULL,
    alterado_em     timestamptz NOT NULL,
    sincronizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX clientes_representante_idx ON erp.clientes (representante_codigo);
CREATE INDEX clientes_alterado_em_idx ON erp.clientes (alterado_em);

CREATE TABLE erp.titulos (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    filial          smallint NOT NULL,
    numero          varchar(20) NOT NULL,
    cliente_codigo  integer NOT NULL REFERENCES erp.clientes (codigo),
    representante_codigo integer REFERENCES erp.representantes (codigo),
    emitido_em      date NOT NULL,
    vence_em        date NOT NULL,
    valor           numeric(14, 2) NOT NULL CHECK (valor >= 0),
    saldo           numeric(14, 2) NOT NULL CHECK (saldo >= 0 AND saldo <= valor),
    situacao        varchar(10) NOT NULL CHECK (situacao IN ('ABERTO', 'LIQUIDADO', 'CANCELADO')),
    liquidado_em    date,
    alterado_em     timestamptz NOT NULL,
    sincronizado_em timestamptz NOT NULL DEFAULT now(),
    UNIQUE (filial, numero),
    CHECK (vence_em >= emitido_em),
    CHECK ((situacao = 'LIQUIDADO') = (liquidado_em IS NOT NULL))
);

CREATE INDEX titulos_cliente_idx ON erp.titulos (cliente_codigo);
-- Consulta principal do notifier: títulos em aberto por data de vencimento
CREATE INDEX titulos_abertos_vencimento_idx ON erp.titulos (vence_em) WHERE situacao = 'ABERTO';
CREATE INDEX titulos_alterado_em_idx ON erp.titulos (alterado_em);
