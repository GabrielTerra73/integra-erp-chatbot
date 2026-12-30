-- Histórico central de execuções dos processos (sync, notifier, cargas manuais).
-- Uma linha por execução: abre como RUNNING e fecha com SUCCESS, WARNING ou FAILED.

CREATE TABLE controle.execucao (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    processo    varchar(50) NOT NULL,
    status      varchar(10) NOT NULL DEFAULT 'RUNNING'
                CHECK (status IN ('RUNNING', 'SUCCESS', 'WARNING', 'FAILED')),
    host        text,
    parametros  jsonb NOT NULL DEFAULT '{}',
    registros_lidos     integer NOT NULL DEFAULT 0,
    registros_gravados  integer NOT NULL DEFAULT 0,
    mensagem    text,
    inicio      timestamptz NOT NULL DEFAULT now(),
    fim         timestamptz,
    CHECK ((status = 'RUNNING') = (fim IS NULL))
);

CREATE INDEX execucao_processo_inicio_idx ON controle.execucao (processo, inicio DESC);

-- Execuções que ficaram RUNNING por queda do processo: marca como FAILED.
-- Chamada no início de cada processo antes de abrir uma nova execução.
CREATE FUNCTION controle.encerrar_execucoes_presas(p_processo varchar, p_limite interval)
RETURNS integer
LANGUAGE sql
AS $$
    WITH presas AS (
        UPDATE controle.execucao
           SET status = 'FAILED',
               fim = now(),
               mensagem = 'Execução interrompida ou não finalizada'
         WHERE processo = p_processo
           AND status = 'RUNNING'
           AND inicio < now() - p_limite
        RETURNING 1
    )
    SELECT count(*)::integer FROM presas;
$$;

CREATE VIEW controle.vw_execucao AS
SELECT id,
       processo,
       status,
       host,
       registros_lidos,
       registros_gravados,
       mensagem,
       inicio,
       fim,
       fim - inicio AS duracao
  FROM controle.execucao;
