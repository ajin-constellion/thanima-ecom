import mongoose from 'mongoose';

export const CATEGORY_IDS = ['kasavu-sarees', 'kuthampully-silk', 'tissue-mural'];

const colorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    hex: { type: String, required: true, trim: true },
  },
  { _id: false }
);

function clean(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  return ret;
}

const productSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    shortName: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: CATEGORY_IDS, index: true },
    categoryLabel: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0, default: null },
    isNewArrival: { type: Boolean, default: true },
    inStock: { type: Boolean, default: true },
    stockCount: { type: Number, default: 10, min: 0 },
    image: { type: String, required: true, trim: true },
    hoverImage: { type: String, default: '', trim: true },
    alt: { type: String, default: '', trim: true },
    colors: { type: [colorSchema], default: [] },
    sizes: { type: [String], default: ['5.5m Saree', '6.25m (With Blouse)'] },
    fabric: { type: String, default: 'Handloom' },
    weaveOrigin: { type: String, default: 'Kerala, India' },
    description: { type: String, required: true, trim: true },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform: clean },
    toObject: { virtuals: true, transform: clean },
  }
);

productSchema.index({ name: 'text', description: 'text', shortName: 'text' });

export default mongoose.model('Product', productSchema);
