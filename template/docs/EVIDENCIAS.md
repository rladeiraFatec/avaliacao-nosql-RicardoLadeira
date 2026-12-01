# Evidências do estudante

**Nome:** Ricardo Ladeira  
**Turma:** 3º semestre — DSM (FATEC Jacareí)  
**Data:** 30/11/2026  
**RA:** 2581392523010  
**Repositório:** https://github.com/rladeiraFatec/avaliacao-nosql-RicardoLadeira

**Ambiente:** Node.js 24.15.0 · MongoDB 8.3.17 local (`mongodb://127.0.0.1:27017/avaliacao_nosql_dsm`)
**Coleção de testes:** `cartero/collection.postman.json` (Postman v2.1, importável no Cartero com `Ctrl+O`) e `cartero/requests.http`.
**Base no momento das capturas:** 4 categorias e 18 produtos (12 ativos), incluindo produtos criados e um desativado durante os testes.

Como executar:
```bash
cd template
cp .env.example .env          # ajuste MONGODB_URI se necessário
npm install && npm run seed
npm run dev                   # API em http://localhost:3000
```

> Os números abaixo são a fotografia do banco no momento dos testes. Qualquer novo
> `npm run seed` reinicia as coleções e recria os ObjectIds.

---

## 1. API e CRUD

| Endpoint | Resultado observado |
|---|---|
| `GET /api/health` | 200 `{"status":"ok","database":true}` |
| `POST /api/products` | 201, documento com `_id` e timestamps |
| `POST` preço negativo | 400 `preco não pode ser negativo.` |
| `POST` categoria inexistente | 400 `Categoria informada não existe.` |
| `POST` campos ausentes | 400 `Campos obrigatórios ausentes: preco, estoque, categoriaId.` |
| `GET /api/products/:id` | 200 com o documento |
| `GET` id inválido (`abc123`) | 400 `Identificador inválido.` |
| `GET` id inexistente | 404 `Produto não encontrado.` |
| `PATCH /api/products/:id` | 200, `preco` 1299.90 → 1399.90 e `estoque` 8 → 5 |
| `PATCH` estoque insuficiente | 400 `Estoque insuficiente para a operação solicitada.` |
| `DELETE /api/products/:id` | 200 `{"mensagem":"Produto desativado."}` com `ativo:false` |

### 1.1 Inicialização e conexão

```bash
$ node -v            # v24.15.0
$ mongod --version   # db version v8.3.17
$ npm run seed       # Seed concluído: 4 categorias e 16 produtos inseridos.
$ npm run dev        # Conexão com MongoDB estabelecida. / API disponível na porta 3000.
```

```bash
curl -i http://localhost:3000/api/health
```
```http
HTTP/1.1 200 OK
{"status":"ok","database":true}
```

Com o `mongod` parado, o mesmo endpoint responde `503 {"status":"unavailable","database":false}` —
ou seja, o campo reflete `mongoose.connection.readyState`, não é constante.

### 1.2 Ciclo completo de um produto (mesmo `_id`)

Evidência capturada em sequência, sobre um único documento:

```bash
B=http://localhost:3000
CAT=$(mongosh --quiet "mongodb://127.0.0.1:27017/avaliacao_nosql_dsm" \
  --eval 'print(db.categories.findOne({nome:"Periféricos"})._id.toString())')

# CREATE
curl -s -X POST $B/api/products -H 'Content-Type: application/json' -d "{
  \"nome\":\"Monitor 28 EV\",\"descricao\":\"Produto de evidencia\",\"preco\":1299.9,
  \"estoque\":8,\"ativo\":true,\"categoriaId\":\"$CAT\",\"tags\":[\"monitor\",\"evidencia\"]}"
```

| Etapa | Requisição | Status | Documento |
|---|---|---|---|
| create | `POST /api/products` | 201 | `{"_id":"6b0e0ebb57b4db364c3b0139","preco":1299.9,"estoque":8,"ativo":true}` |
| read | `GET /api/products/:id` | 200 | `{"nome":"Monitor 28 EV","preco":1299.9,"estoque":8,"ativo":true}` |
| update | `PATCH /api/products/:id` | 200 | `{"preco":1399.9,"estoque":5,"descricao":"Descricao atualizada"}` |
| delete | `DELETE /api/products/:id` | 200 | `{"mensagem":"Produto desativado.","ativo":false}` |
| read | `GET /api/products/:id` | 200 | `{"nome":"Monitor 28 EV","preco":1399.9,"estoque":5,"ativo":false}` |

Update usado: `{"preco":1399.9,"estoqueDelta":-3,"descricao":"Descricao atualizada"}`.
`preco`/`descricao` vão em `$set`; `estoqueDelta` vira `$inc: { estoque: -3 }` (8 → 5).

Estoque insuficiente — o filtro `{ _id, estoque: { $gte: 999 } }` não encontra documento:
```bash
curl -s -X PATCH $B/api/products/:id -H 'Content-Type: application/json' -d '{"estoqueDelta":-999}'
# 400 {"erro":"Estoque insuficiente para a operação solicitada."}
```

O `DELETE` é **exclusão lógica**: o documento continua existindo com `ativo:false`, preservando
histórico. O produto de evidência acima foi removido fisicamente da base depois da captura, para
não alterar os totais registrados neste documento.

Validação de payload:
```bash
curl -s -X POST $B/api/products -H 'Content-Type: application/json' \
  -d '{"nome":"Teste Negativo","preco":-10,"estoque":1,"categoriaId":"'"$CAT"'"}'
# 400 {"erro":"preco não pode ser negativo."}

curl -s -X POST $B/api/products -H 'Content-Type: application/json' \
  -d '{"nome":"Teste Cat","preco":10,"estoque":1,"categoriaId":"000000000000000000000000"}'
# 400 {"erro":"Categoria informada não existe."}

curl -s -X POST $B/api/products -H 'Content-Type: application/json' -d '{"nome":"Sem preco"}'
# 400 {"erro":"Campos obrigatórios ausentes: preco, estoque, categoriaId."}
```

---

## 2. Operadores

Executados com `GET http://localhost:3000/api/products?...` sobre 18 documentos (12 ativos).

| Consulta | Operador MongoDB | Total |
|---|---|---|
| `?ativo=true` | igualdade booleana | 12 |
| `?estoqueMax=10` | `$lte` | 10 |
| `?precoMin=100&precoMax=500` | `$gte` + `$lte` | 6 |
| `?termo=note` | `$regex` com `$options: "i"` (escapada) | 2 |
| `?ativo=true&precoMin=100` | `$and` (padrão) | 10 |
| `?ativo=true&precoMin=100&modo=ou` | `$or` | 16 |
| `?somenteComDescricao=true` | `$exists: true` + `$nin: [null, ""]` | 17 |
| `?somenteComDescricao=false` | `$exists: false` / `null` / `""` | 1 |

```bash
curl -s "http://localhost:3000/api/products?ativo=true"
curl -s "http://localhost:3000/api/products?estoqueMax=10"
curl -s "http://localhost:3000/api/products?precoMin=100&precoMax=500"
curl -s "http://localhost:3000/api/products?termo=note"
curl -s "http://localhost:3000/api/products?ativo=true&precoMin=100"
curl -s "http://localhost:3000/api/products?ativo=true&precoMin=100&modo=ou"
curl -s "http://localhost:3000/api/products?somenteComDescricao=true"
curl -s "http://localhost:3000/api/products?somenteComDescricao=false"
```

Resposta (resumida):
```json
{"items":[{"nome":"Notebook Compacto","preco":3100,"estoque":5,"ativo":true}, ...],
 "page":1,"limit":10,"total":2,"totalPages":1}
```

**`$and` × `$or`:** mesma query string, `modo=ou` muda o resultado de 10 para 16 — prova de que o
operador lógico é realmente aplicado.

**`$exists` nos dois lados:** existe um produto criado sem o campo `descricao`
(`?somenteComDescricao=false` → 1 item). No banco, o campo está ausente, não vazio:

```javascript
db.products.countDocuments({ descricao: { $exists: true } })   // 17
db.products.countDocuments({ descricao: null })                // 1
```

### 2.1 Segurança dos filtros

`buildProductFilter` lê apenas a allowlist (`ativo`, `estoqueMax`, `precoMin`, `precoMax`,
`termo`, `somenteComDescricao`, `modo`); o `req.query` nunca é repassado ao Mongoose.

```bash
# a) regex tratada como texto literal: ".*" não funciona como curinga
curl -s "http://localhost:3000/api/products?termo=.*"          # total 0

# b) operador arbitrário embutido na query é rejeitado
curl -sg "http://localhost:3000/api/products?ativo[\$ne]=true"
# 400 {"erro":"ativo deve ser true ou false."}

# c) chave desconhecida é ignorada (não vira operador)
curl -sg "http://localhost:3000/api/products?preco[\$gt]=1000" # 200 com os 18 produtos
```

`termo` também é limitado a 60 caracteres e recebe `escapeRegExp` antes de virar `$regex`.

---

## 3. Paginação e aggregation

### 3.1 Paginação

```bash
curl -s "http://localhost:3000/api/products?page=2&limit=5"
```
```json
{"items":[...5 itens...],"page":2,"limit":5,"total":18,"totalPages":4}
```

```bash
curl -s "http://localhost:3000/api/products?limit=100"
```
```json
{"items":[...],"page":1,"limit":50,"total":18,"totalPages":1}
```

`limit` acima de 50 é truncado; `page`/`limit` não inteiros ou menores que 1 retornam 400.
Ordenação estável: `{ createdAt: -1, _id: -1 }`.

### 3.2 Resultado do relatório por categoria

```bash
curl -s http://localhost:3000/api/reports/stock-by-category
```
```json
[
  {"quantidadeProdutos":2,"unidadesEmEstoque":31,"categoria":"Armazenamento","valorTotalEstoque":15680},
  {"quantidadeProdutos":3,"unidadesEmEstoque":16,"categoria":"Informática","valorTotalEstoque":66500},
  {"quantidadeProdutos":4,"unidadesEmEstoque":74,"categoria":"Periféricos","valorTotalEstoque":28157.8},
  {"quantidadeProdutos":3,"unidadesEmEstoque":46,"categoria":"Áudio","valorTotalEstoque":6947.5}
]
```

Pipeline em `stockByCategory`:
1. `$match { ativo: true }` — apenas produtos ativos;
2. `$group` por `categoriaId`: `$sum: 1`, `$sum: "$estoque"` e
   `$sum: { $multiply: ["$preco", "$estoque"] }`;
3. `$lookup` em `categories` + `$unwind` para trazer o nome;
4. `$project` renomeia `_id` → `categoriaId` e arredonda o valor com `$round`;
5. `$sort { categoria: 1 }`.

Conferência manual: Periféricos = Mouse (40 un.) + Teclado (12) + Monitor 24 (10) + Monitor 27 (12)
= 74 unidades; valor = (65×40) + (280×12) + (899,9×10) + (1099,9×12) = 28.157,80.

---

## 4. Segurança e monitoramento

### 4.1 Credenciais e validação

- `MONGODB_URI` existe apenas no `.env` (ignorado pelo `.gitignore`); o repositório tem só `.env.example`.
- Nenhum log imprime a URI; o `errorHandler` responde `{ "erro": "..." }` sem stack trace.
- Payloads passam por allowlist de campos (`sanitize`) e pelo schema (tipos, mínimos, ObjectId, categoria existente).
- Filtros seguem allowlist (item 2.1) e regex escapada.
- Usuário do MongoDB: instância local de teste, escutando apenas em `127.0.0.1`; em produção seria um usuário restrito ao banco.

### 4.2 Explain — antes e depois do índice

```javascript
db.products.find({ ativo: true, preco: { $gte: 100, $lte: 1000 } })
  .explain("executionStats")
```

| Momento | Plano | executionTimeMillis | totalDocsExamined | totalKeysExamined | nReturned |
|---|---|---|---|---|---|
| Antes (índices `_id` e `{categoriaId, ativo}`) | `COLLSCAN` | 0 | 18 | 0 | 6 |
| Depois de `{ ativo: 1, preco: 1 }` | `FETCH` → `IXSCAN` | 0 | 6 | 6 | 6 |

O tempo em milissegundos foi 0 nos dois casos porque a coleção tem apenas 18 documentos — a
métrica que revela o ganho é o **trabalho examinado**: 18 documentos varridos caem para 6 chaves
de índice e 6 documentos. Com uma base maior, essa diferença se traduz em tempo.

Índices definidos em `product.model.ts`: `{ categoriaId: 1, ativo: 1 }` (consultas por categoria)
e `{ ativo: 1, preco: 1 }` (filtro de monitoramento). O MongoDB usa o índice porque `ativo` é
igualdade e `preco` é faixa — a ordem das chaves segue essa seletividade.

---

## 5. Backup e restauração

```bash
mongodump --uri="mongodb://127.0.0.1:27017/avaliacao_nosql_dsm" --out="./backup"

mongorestore --uri="mongodb://127.0.0.1:27017/avaliacao_nosql_dsm_restore" \
  ./backup/avaliacao_nosql_dsm
```

Equivalente versionado: `bash scripts/backup.sh` e `bash scripts/restore.sh`
(o restore usa `--drop` e o banco `avaliacao_nosql_dsm_restore`).

Saída do dump:
```
done dumping avaliacao_nosql_dsm.products (18 documents)
done dumping avaliacao_nosql_dsm.categories (4 documents)
```

Restauração:
```
22 document(s) restored successfully. 0 document(s) failed to restore.
```

Confirmação:
```bash
mongosh --quiet "mongodb://127.0.0.1:27017/avaliacao_nosql_dsm_restore" --eval \
 'printjson({colecoes: db.getCollectionNames(), produtos: db.products.countDocuments(), categorias: db.categories.countDocuments(), ativos: db.products.countDocuments({ativo:true})})'
```
```json
{ "colecoes": ["products", "categories"], "produtos": 18, "categorias": 4, "ativos": 12 }
```

Os índices também são recriados pelo `mongorestore`: `_id_`, `categoriaId_1_ativo_1`,
`nome_1` (unique em categories) e `ativo_1_preco_1`.

---

## 6. Checklist de conclusão

| Item | Evidência | Status |
|---|---|---|
| Iniciei a aplicação e conectei ao MongoDB | §1.1 — `health` 200 `database:true` | ✅ |
| Compreendi Product-Category (referencing) | `categoriaId` com `ref: 'Category'`; `$lookup` em §3.2 | ✅ |
| Cadastrei, consultei, atualizei e excluí/desativei | §1.2 — ciclo completo no mesmo `_id` | ✅ |
| Filtros: igualdade, comparação, intervalo, regex, lógicos e `$exists` | §2 — tabela + `$and`/`$or` 10×16 | ✅ |
| Usei `$set` e `$inc` | §1.2 — `estoque` 8 → 5 com `estoqueDelta: -3` | ✅ |
| Paginação com limite máximo e ordenação estável | §3.1 — `limit=100` retorna `limit: 50` | ✅ |
| Relatório com Aggregation Framework | §3.2 — 4 categorias com contagem, unidades e valor | ✅ |
| Cuidados com credenciais, validação e filtros permitidos | §4.1 + §2.1 | ✅ |
| Explain executado e interpretado | §4.2 — `COLLSCAN` → `IXSCAN` | ✅ |
| Backup e restauração em ambiente de teste | §5 — 22 documentos restaurados | ✅ |
| Repositório e evidências enviados | repositório do cabeçalho | ✅ |

> O checklist §16 do guia do aluno tem redação equivalente; os onze itens acima cobrem todos os
> pontos listados lá, cada um com a evidência correspondente.
