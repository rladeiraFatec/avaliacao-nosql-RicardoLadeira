#!/usr/bin/env bash
# Backup do banco de avaliação em ./backup (ignorado pelo Git).
set -euo pipefail

URI="${MONGODB_URI:-mongodb://127.0.0.1:27017/avaliacao_nosql_dsm}"
OUT="${1:-./backup}"

mongodump --uri="$URI" --out="$OUT"
echo "Backup gravado em $OUT"
