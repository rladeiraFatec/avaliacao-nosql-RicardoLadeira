#!/usr/bin/env bash
# Sobe uma instância local do MongoDB sem Docker e sem sudo.
# Usa um dbPath fora do repositório para não versionar dados.
set -euo pipefail

DATA_DIR="${MONGO_DATA_DIR:-$HOME/.local/share/mongodb-p2/db}"
LOG_DIR="${MONGO_LOG_DIR:-$HOME/.local/share/mongodb-p2/log}"
PORT="${MONGO_PORT:-27017}"

mkdir -p "$DATA_DIR" "$LOG_DIR"

if pgrep -x mongod >/dev/null 2>&1; then
  echo "mongod já está em execução."
  exit 0
fi

mongod --dbpath "$DATA_DIR" \
       --logpath "$LOG_DIR/mongod.log" \
       --port "$PORT" \
       --bind_ip 127.0.0.1 \
       --fork

echo "MongoDB disponível em mongodb://127.0.0.1:$PORT"
