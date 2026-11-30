# Evidências do estudante

**Nome:** Ricardo Ladeira  
**Turma:** 3º semestre — DSM (FATEC Jacareí)  
**Data:** 30/11/2026  
**RA:** 2581392523010  
**Repositório:** https://github.com/rladeiraFatec/avaliacao-nosql-RicardoLadeira

**Ambiente:** Node.js 24.15.0 · MongoDB 8.3.17 local (`mongodb://127.0.0.1:27017/avaliacao_nosql_dsm`)
**Coleção de testes:** `cartero/collection.postman.json` (Postman v2.1, importável no Cartero com `Ctrl+O`) e `cartero/requests.http`.
**Dados:** `npm run seed` → 4 categorias e 16 produtos; 2 produtos criados durante os testes (18 no total, 13 ativos).

Como executar:
```bash
cd template
cp .env.example .env          # ajuste MONGODB_URI se necessário
npm install && npm run seed
npm run dev                   # API em http://localhost:3000
bash scripts/backup.sh        # opcional: backup
```

---

## 1. API e CRUD

| Endpoint | Resultado |
|---|---|
| `GET /api/health` | 200 `{"status":"ok","database":true}` |
| `POST /api/products` | 201, documento criado com `_id` e timestamps |
| `POST` preço negativo | 400 `preco não pode ser negativo.` |
| `POST` categoria inexistente | 400 `Categoria informada não existe.` |
| `POST` campos ausentes | 400 `Campos obrigatórios ausentes: preco, estoque, categoriaId.` |
| `GET /api/products/:id` | 200 com o documento |
| `GET` id inválido | 400 `Identificador inválido.` |
| `GET` id inexistente | 404 `Produto não encontrado.` |
| `PATCH /api/products/:id` | 200, `preco` 899.9 → 950 e `estoque` 10 → 8 |
| `PATCH` estoque insuficiente | 400 `Estoque insuficiente para a operação solicitada.` |
| `DELETE /api/products/:id` | 200 `{"mensagem":"Produto desativado."}` com `ativo:false` |
| `DELETE` id inexistente | 404 `Produto não encontrado.` |

### 1.1 Health
```bash
curl -i http://localhost:3000/api/health
```
```http
HTTP/1.1 200 OK
{"status":"ok","database":true}
```

### 1.2 Criar produto
```bash
curl -X POST http://localhost:3000/api/products \
  -H "Content-Type: application/json" \
  -d '{"nome":"Monitor 24","descricao":"Monitor Full HD","preco":899.90,"estoque":10,"ativo":true,"categoriaId":"6b0e03a32b0adab5d4e56bf1","tags":["monitor","fullhd"]}'
```
```http
HTTP/1.1 201 Created
{"nome":"Monitor 24","descricao":"Monitor Full HD","preco":899.9,"estoque":10,"ativo":true,"categoriaId":"6b0e03a32b0adab5d4e56bf1","tags":["monitor","fullhd"],"_id":"6b0e03b4bee6b678896aaa75","createdAt":"2026-11-30T23:16:04.759Z","updatedAt":"2026-11-30T23:16:04.759Z"}
```

Validação de payload (preço negativo):
```bash
curl -i -X POST http://localhost:3000/api/products \
  -H "Content-Type: application/json" \
  -d '{"nome":"Teste Negativo","preco":-10,"estoque":1,"categoriaId":"6b0e03a32b0adab5d4e56bf1"}'
```
```http
HTTP/1.1 400 Bad Request
{"erro":"preco não pode ser negativo."}
```

### 1.3 Consulta por ID
```bash
curl -i http://localhost:3000/api/products/6b0e03b4bee6b678896aaa75
curl -i http://localhost:3000/api/products/abc123                    # 400
curl -i http://localhost:3000/api/products/000000000000000000000000  # 404
```

### 1.4 Atualização com `$set` e `$inc`
```bash
curl -X PATCH http://localhost:3000/api/products/6b0e03b4bee6b678896aaa75 \
  -H "Content-Type: application/json" \
  -d '{"preco":950,"estoqueDelta":-2,"descricao":"Monitor atualizado"}'
```
```http
HTTP/1.1 200 OK
{"_id":"6b0e03b4bee6b678896aaa75","nome":"Monitor 24","descricao":"Monitor atualizado","preco":950,"estoque":8,"ativo":true,...}
```
`preco`/`descricao` vão em `$set`; `estoqueDelta` vira `$inc: { estoque: -2 }`. O filtro
`{ _id, estoque: { $gte: 2 } }` impede estoque negativo — por isso `{"estoqueDelta": -99}` retorna 400.

### 1.5 Desativação (exclusão lógica)
```bash
curl -X DELETE http://localhost:3000/api/products/6b0e03c3bee6b678896aaaa1
```
```http
HTTP/1.1 200 OK
{"mensagem":"Produto desativado.","produto":{"_id":"6b0e03c3bee6b678896aaaa1","nome":"Produto Descartavel","ativo":false,...}}
```

---

## 2. Operadores

Todos executados com `GET http://localhost:3000/api/products?...` sobre 18 documentos (13 ativos).

| Consulta | Operador | Total retornado |
|---|---|---|
| `?ativo=true` | igualdade booleana | 13 |
| `?estoqueMax=10` | `$lte` | 11 |
| `?precoMin=100&precoMax=500` | `$gte` + `$lte` | 6 |
| `?termo=note` | regex `i` escapada | 2 |
| `?ativo=true&precoMin=100` | `$and` (padrão) | 10 |
| `?ativo=true&precoMin=100&modo=ou` | `$or` | 16 |
| `?somenteComDescricao=true` | `$exists` + `$nin` | 18 |

```bash
curl "http://localhost:3000/api/products?ativo=true"
curl "http://localhost:3000/api/products?estoqueMax=10"
curl "http://localhost:3000/api/products?precoMin=100&precoMax=500"
curl "http://localhost:3000/api/products?termo=note"
curl "http://localhost:3000/api/products?ativo=true&precoMin=100"
curl "http://localhost:3000/api/products?ativo=true&precoMin=100&modo=ou"
curl "http://localhost:3000/api/products?somenteComDescricao=true"
```
Resposta (resumida):
```json
{"items":[{"_id":"6b0e03a32b0adab5d4e56bf8","nome":"Notebook Compacto","preco":3100,"estoque":5,"ativo":true},...],
 "page":1,"limit":10,"total":2,"totalPages":1}
```
O `modo=ou` retorna 16 (13 ativos **ou** preço ≥ 100) contra 10 do `$and` — confirma a troca de operador lógico.

**Segurança do filtro:** `buildProductFilter` lê apenas `ativo`, `estoqueMax`, `precoMin`,
`precoMax`, `termo`, `somenteComDescricao` e `modo`. O `req.query` nunca é repassado ao
Mongoose; `termo` é escapado (`escapeRegExp`) e limitado a 60 caracteres, impedindo
injeção de regex/operadores.

---

## 3. Paginação e aggregation

### 3.1 Paginação
```bash
curl "http://localhost:3000/api/products?page=2&limit=5"
```
```json
{"items":[...5 itens...],"page":2,"limit":5,"total":18,"totalPages":4}
```

`limit=100` acima do máximo:
```bash
curl "http://localhost:3000/api/products?limit=100"
```
```json
{"items":[...],"page":1,"limit":50,"total":18,"totalPages":1}
```

Ordenação estável `{ createdAt: -1, _id: -1 }`; `page`/`limit` inválidos retornam 400.

### 3.2 Resultado do relatório por categoria
```bash
curl http://localhost:3000/api/reports/stock-by-category
```
```json
[
  {"quantidadeProdutos":3,"unidadesEmEstoque":91,"categoriaId":"...bf3","categoria":"Armazenamento","valorTotalEstoque":18380},
  {"quantidadeProdutos":3,"unidadesEmEstoque":16,"categoriaId":"...bf0","categoria":"Informática","valorTotalEstoque":66500},
  {"quantidadeProdutos":4,"unidadesEmEstoque":70,"categoriaId":"...bf1","categoria":"Periféricos","valorTotalEstoque":22559},
  {"quantidadeProdutos":3,"unidadesEmEstoque":46,"categoriaId":"...bf2","categoria":"Áudio","valorTotalEstoque":6947.5}
]
```

Pipeline em `stockByCategory`:
1. `$match { ativo: true }` — só produtos ativos;
2. `$group` por `categoriaId` com `$sum: 1`, `$sum: "$estoque"` e
   `$sum: { $multiply: ["$preco", "$estoque"] }`;
3. `$lookup` em `categories` + `$unwind` para trazer o nome;
4. `$project` renomeia `_id` → `categoriaId` e arredonda o valor;
5. `$sort { categoria: 1 }`.

---

## 4. Segurança e monitoramento

### 4.1 Credenciais e validação
- `MONGODB_URI` só existe no `.env` (ignorado pelo `.gitignore`); o repositório tem apenas `.env.example`.
- Nenhum log imprime a URI; o `errorHandler` devolve apenas `{ "erro": "..." }` sem stack trace.
- Payloads passam por allowlist de campos (`sanitize`) e validação do schema (tipos, mínimos, ObjectId, categoria existente).
- O usuário do MongoDB é o local de teste; em produção seria um usuário restrito ao banco (`readWrite` no database da aplicação).

### 4.2 Explain — antes e depois do índice
```javascript
db.products.find({ ativo: true, preco: { $gte: 100, $lte: 1000 } })
  .explain("executionStats")
```

| Momento | Plano | executionTimeMillis | totalDocsExamined | totalKeysExamined | nReturned |
|---|---|---|---|---|---|
| Antes (só `{categoriaId, ativo}`) | `COLLSCAN` | 0 | 18 | 0 | 7 |
| Depois de `{ ativo: 1, preco: 1 }` | `FETCH` + `IXSCAN` | 3 | 7 | 7 | 7 |

Índices criados no schema: `{ categoriaId: 1, ativo: 1 }` (consultas por categoria) e
`{ ativo: 1, preco: 1 }` (filtro de monitoramento). Com o índice, o banco examina 7 chaves
em vez de varrer os 18 documentos: a varredura cai de `totalDocsExamined = 18` para `7`.
Um índice adequado reduz I/O porque o MongoDB localiza só os documentos da faixa em vez
de ler a coleção inteira.

---

## 5. Backup e restauração

```bash
# backup (gera ./backup/avaliacao_nosql_dsm)
mongodump --uri="mongodb://127.0.0.1:27017/avaliacao_nosql_dsm" --out="./backup"

# restauração em banco de TESTE
mongorestore --uri="mongodb://127.0.0.1:27017/avaliacao_nosql_dsm_restore" \
  ./backup/avaliacao_nosql_dsm
```
Equivalente versionado: `bash scripts/backup.sh` e `bash scripts/restore.sh`
(`restore.sh` usa `--drop` e o banco `avaliacao_nosql_dsm_restore`).

Saída do dump: `done dumping avaliacao_nosql_dsm.products (18 documents)` e
`categories (4 documents)`. Restauração: `22 document(s) restored successfully. 0 document(s) failed`.

Confirmação:
```bash
mongosh --quiet "mongodb://127.0.0.1:27017/avaliacao_nosql_dsm_restore" \
  --eval 'printjson({colecoes: db.getCollectionNames(), produtos: db.products.countDocuments(), categorias: db.categories.countDocuments()})'
```
```json
{ "colecoes": ["products", "categories"], "produtos": 18, "categorias": 4 }
```
Os índices também foram recriados pelo `mongorestore` (`nome_1`, `categoriaId_1_ativo_1`,
`ativo_1_preco_1`).

---

## 6. Checklist de conclusão

| Item | Evidência | Status |
|---|---|---|
| Iniciei a aplicação e conectei ao MongoDB | `GET /api/health` → 200 `database:true` (§1.1) | ✅ |
| Compreendi Product-Category (referencing) | `categoriaId` com `ref: 'Category'` + `$lookup` (§3.2) | ✅ |
| Cadastrei, consultei, atualizei e excluí/desativei | §1.2, §1.3, §1.4, §1.5 | ✅ |
| Filtros: igualdade, comparação, intervalo, regex, lógicos e `$exists` | tabela do §2 | ✅ |
| Usei `$set` e `$inc` | §1.4 (estoque 10 → 8) | ✅ |
| Paginação com limite máximo e ordenação estável | §3.1 (`limit=100` → 50) | ✅ |
| Relatório com Aggregation Framework | §3.2 | ✅ |
| Cuidados com credenciais, validação e filtros permitidos | §4.1 | ✅ |
| Explain executado e interpretado | §4.2 (COLLSCAN → IXSCAN) | ✅ |
| Backup e restauração em ambiente de teste | §5 | ✅ |
| Repositório e evidências enviados | commit no repositório do cabeçalho | ✅ |

> O guia do aluno (§16) traz checklist equivalente; os itens acima cobrem todos os pontos
> listados lá, com a evidência correspondente.
