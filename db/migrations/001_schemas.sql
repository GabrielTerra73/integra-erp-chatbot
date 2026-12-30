-- Um schema por responsabilidade:
--   erp      : espelho dos dados vindos do ERP (somente o sync-worker escreve)
--   chatbot  : eventos recebidos do chatbot e mensagens enviadas a ele
--   controle : rastreio de execuções dos processos
CREATE SCHEMA erp;
CREATE SCHEMA chatbot;
CREATE SCHEMA controle;
