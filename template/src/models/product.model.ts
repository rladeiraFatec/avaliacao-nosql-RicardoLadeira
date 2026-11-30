import { Schema, model, InferSchemaType } from 'mongoose';

// TODO 1 – ALUNO: completar validações, normalização e índice(s) adequados.
// A referência para Category demonstra o relacionamento referencing.
const productSchema = new Schema(
  {
    nome: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    descricao: { type: String, trim: true, maxlength: 500 },
    preco: {
      type: Number,
      required: [true, 'preco é obrigatório.'],
      min: [0, 'preco não pode ser negativo.'],
    },
    estoque: {
      type: Number,
      required: [true, 'estoque é obrigatório.'],
      default: 0,
      min: [0, 'estoque não pode ser negativo.'],
      validate: {
        validator: Number.isInteger,
        message: 'estoque deve ser um número inteiro.',
      },
    },
    ativo: { type: Boolean, default: true },
    categoriaId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'categoriaId é obrigatório.'],
    },
    tags: [{ type: String, trim: true, maxlength: 40 }],
  },
  { timestamps: true },
);

// Índice composto para as consultas recorrentes por categoria e situação.
productSchema.index({ categoriaId: 1, ativo: 1 });

// Índice para o filtro de monitoramento (ativo + faixa de preço) usado no explain.
productSchema.index({ ativo: 1, preco: 1 });

export const Product = model('Product', productSchema);

export type ProductDocument = InferSchemaType<typeof productSchema>;
