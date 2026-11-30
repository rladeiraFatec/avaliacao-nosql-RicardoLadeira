# Template reduzido — Avaliação prática MongoDB DSM

Projeto-base Node.js + TypeScript + Express + Mongoose + MongoDB, organizado em MVC. A infraestrutura, conexão, rotas e seed estão preparados; os pontos avaliativos estão marcados com TODO.

## Preparação
1. Requer Node.js 20+ e MongoDB local ou Atlas.
2. Copie `.env.example` para `.env` e configure `MONGODB_URI`.
3. Execute `npm install`.
4. Execute `npm run seed` somente em banco de teste (apaga as coleções products e categories).
5. Execute `npm run dev`.
6. Teste `GET http://localhost:3000/api/health`.

## TODOs do estudante
1. `src/models/product.model.ts`: validações e índice.
2. `src/services/product.service.ts`: criação e consulta por ID.
3. Filtros permitidos: igualdade, comparação, intervalo, regex, operadores lógicos e $exists.
4. Atualização com $set/$inc e exclusão/desativação.
5. Paginação com page/limit e ordenação estável.
6. Aggregation de estoque por categoria.

Consulte `docs/` para modelagem, endpoints, evidências e roteiro de segurança/backup. Nunca versione o arquivo .env nem use o seed em banco com dados reais.

## Implementação entregue

Todos os TODOs foram concluídos:

- `src/utils/pagination.ts`: `page`/`limit` (padrão 10, máximo **50**) e `skip`.
- `src/utils/query-builders.ts`: filtros por allowlist (`ativo`, `estoqueMax`, `precoMin`,
  `precoMax`, `termo`, `somenteComDescricao`, `modo`), regex escapada e `$and`/`$or`.
- `src/models/product.model.ts`: validações (preço/estoque ≥ 0, estoque inteiro, `trim`) e
  índices `{categoriaId, ativo}` e `{ativo, preco}`.
- `src/services/product.service.ts`: CRUD, `$set`/`$inc`, desativação lógica, paginação e
  aggregation por categoria.

### MongoDB local (sem Docker, sem sudo)

```bash
bash scripts/mongo-start.sh   # mongod em ~/.local/share/mongodb-p2 (fora do repositório)
bash scripts/mongo-stop.sh
```

### Testes e evidências

- `docs/EVIDENCIAS.md`: endpoints, filtros, aggregation, explain e backup/restauração.
- `cartero/collection.postman.json`: coleção Postman v2.1 (importável no Cartero com `Ctrl+O`).
- `cartero/requests.http`: as mesmas requisições em formato `.http`.
- `scripts/backup.sh` e `scripts/restore.sh`: dump e restauração no banco de teste.
