#!/usr/bin/env bash
# Restaura o backup em um banco de TESTE (padrão: avaliacao_nosql_dsm_restore).
# Nunca execute sobre base com dados reais.
set -euo pipefail

SRC="${1:-./backup/avaliacao_nosql_dsm}"
DB_RESTORE="${DB_RESTORE:-avaliacao_nosql_dsm_restore}"
HOST="${MONGODB_HOST:-mongodb://127.0.0.1:27017}"

if [ ! -d "$SRC" ]; then
  echo "Backup não encontrado em $SRC" >&2
  exit 1
fi

mongorestore --uri="$HOST/$DB_RESTORE" --drop "$SRC"
echo "Restauração concluída em $DB_RESTORE"
