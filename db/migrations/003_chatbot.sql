-- Eventos do chatbot. Cada webhook é idempotente por (chat_id, enviado_em):
-- o mesmo payload reenviado pelo chatbot não gera um segundo registro.

CREATE TABLE chatbot.contatos (
    telefone     varchar(13) PRIMARY KEY CHECK (telefone ~ '^[0-9]{10,13}$'),
    nome         text,
    criado_em    timestamptz NOT NULL DEFAULT now(),
    atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- Um contato pode falar por vários clientes (ex.: comprador de uma rede) e vice-versa
CREATE TABLE chatbot.contato_cliente (
    telefone        varchar(13) NOT NULL REFERENCES chatbot.contatos (telefone),
    cliente_codigo  integer NOT NULL REFERENCES erp.clientes (codigo),
    vinculado_em    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (telefone, cliente_codigo)
);

CREATE TABLE chatbot.atendimentos (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    chat_id         text NOT NULL,
    enviado_em      timestamptz NOT NULL,
    telefone        varchar(13) NOT NULL,
    documento       varchar(14),
    cliente_codigo  integer REFERENCES erp.clientes (codigo),
    campanha_id     text,
    campanha_nome   text,
    origem          text,
    tags            text[] NOT NULL DEFAULT '{}',
    mensagem        text,
    responsavel     text,
    recebido_em     timestamptz NOT NULL DEFAULT now(),
    UNIQUE (chat_id, enviado_em)
);

CREATE TABLE chatbot.pedidos (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    chat_id         text NOT NULL,
    enviado_em      timestamptz NOT NULL,
    telefone        varchar(13) NOT NULL,
    documento       varchar(14) NOT NULL,
    -- Nulo quando o documento ainda não existe no espelho do ERP (cliente novo)
    cliente_codigo  integer REFERENCES erp.clientes (codigo),
    numero_erp      varchar(20),
    observacoes     text,
    responsavel     text,
    recebido_em     timestamptz NOT NULL DEFAULT now(),
    UNIQUE (chat_id, enviado_em)
);

CREATE TABLE chatbot.pedido_itens (
    pedido_id       bigint NOT NULL REFERENCES chatbot.pedidos (id) ON DELETE CASCADE,
    item            smallint NOT NULL,
    sku             text NOT NULL,
    descricao       text,
    quantidade      numeric(12, 3) NOT NULL CHECK (quantidade > 0),
    preco_unitario  numeric(14, 2) NOT NULL CHECK (preco_unitario >= 0),
    PRIMARY KEY (pedido_id, item)
);

-- Mensagens enviadas pelo notifier. A UNIQUE é a trava de idempotência:
-- um título nunca recebe duas mensagens da mesma regra.
CREATE TABLE chatbot.envios (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titulo_id       bigint NOT NULL REFERENCES erp.titulos (id),
    regra           varchar(30) NOT NULL,
    canal           varchar(20) NOT NULL,
    destino         text NOT NULL,
    status          varchar(10) NOT NULL CHECK (status IN ('PENDENTE', 'ENVIADO', 'FALHOU')),
    tentativas      smallint NOT NULL DEFAULT 0,
    erro            text,
    criado_em       timestamptz NOT NULL DEFAULT now(),
    enviado_em      timestamptz,
    UNIQUE (titulo_id, regra)
);
