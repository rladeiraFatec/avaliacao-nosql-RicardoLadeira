#!/usr/bin/env bash
# Encerra a instância local iniciada por mongo-start.sh.
set -euo pipefail

if ! pgrep -x mongod >/dev/null 2>&1; then
  echo "Nenhum mongod em execução."
  exit 0
fi

mongod --dbpath "${MONGO_DATA_DIR:-$HOME/.local/share/mongodb-p2/db}" --shutdown
echo "mongod encerrado."
