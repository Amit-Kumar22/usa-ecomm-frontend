export type Product = {
  slug: string;
  name: string;
  sub: string;
  description: string;
  price: number;
  old?: number;
  rating: number;
  reviews: number;
  weight: string;
  packSizes: string[];
  category: string;
  categories?: string[];
  image: string;
  bestseller?: boolean;
  newest?: boolean;
};

export const products: Product[] = [
  { slug: 'traditional-thekua', name: 'Traditional Thekua', sub: 'Handcrafted jaggery cookies', description: 'A beloved Bihari classic, hand-shaped and slow-fried for a crisp, fragrant bite.', price: 14.99, old: 17.99, rating: 4.9, reviews: 128, weight: '12 oz', packSizes: ['12 oz', '24 oz', 'Family pack'], category: 'Traditional Bihari Sweets', categories: ['Traditional Bihari Sweets', 'Festival Specials'], image: 'photo-1601050690597-df0568f70950', bestseller: true },
  { slug: 'roasted-makhana', name: 'Roasted Makhana', sub: 'Himalayan pink salt', description: 'Lightly roasted foxnuts finished with a pinch of Himalayan pink salt.', price: 12.49, old: 14.99, rating: 4.8, reviews: 96, weight: '8 oz', packSizes: ['8 oz', '16 oz', 'Family pack'], category: 'Makhana & Dry Fruits', categories: ['Healthy Snacks', 'Makhana & Dry Fruits'], image: 'photo-1571115177098-24ec42ed204d', bestseller: true },
  { slug: 'premium-sattu', name: 'Premium Sattu', sub: 'Stone-ground roasted gram flour', description: 'Nutty roasted gram flour for sattu sharbat, litti and everyday cooking.', price: 10.99, rating: 4.9, reviews: 74, weight: '2 lb', packSizes: ['2 lb', '5 lb'], category: 'Sattu & Flour', image: 'photo-1601050690117-94f5f6fa8bd7', newest: true },
  { slug: 'tilkut', name: 'Tilkut', sub: 'Gaya’s sesame delicacy', description: 'A festive Gaya speciality made from toasted sesame and jaggery.', price: 16.99, rating: 4.7, reviews: 58, weight: '10 oz', packSizes: ['10 oz', '20 oz'], category: 'Regional Specialities', categories: ['Traditional Bihari Sweets', 'Festival Specials', 'Regional Specialities'], image: 'photo-1571115177098-24ec42ed204d' },
  { slug: 'anarsa', name: 'Anarsa', sub: 'Rice and jaggery festive bites', description: 'Crisp-edged, soft-centered anarsa made for celebrations.', price: 15.49, rating: 4.8, reviews: 42, weight: '10 oz', packSizes: ['10 oz', '20 oz'], category: 'Traditional Bihari Sweets', categories: ['Traditional Bihari Sweets', 'Festival Specials'], image: 'photo-1512058564366-18510be2db19', newest: true },
  { slug: 'khaja', name: 'Silao Khaja', sub: 'Layered traditional pastry', description: 'Delicate, flaky layers inspired by the famous Khaja of Silao.', price: 13.99, rating: 4.6, reviews: 35, weight: '8 oz', packSizes: ['8 oz', '16 oz'], category: 'Traditional Snacks', categories: ['Traditional Snacks', 'Regional Specialities'], image: 'photo-1601050690597-df0568f70950' },
  { slug: 'chura', name: 'Premium Chura', sub: 'Thin, crisp flattened rice', description: 'A pantry staple for poha, chura-dahi and festive offerings.', price: 9.99, rating: 4.8, reviews: 61, weight: '2 lb', packSizes: ['2 lb', '5 lb'], category: 'Chura & Rice Products', image: 'photo-1512058564366-18510be2db19', bestseller: true },
];

export const categories = [
  { name: 'All Products', value: 'All', image: 'photo-1512058564366-18510be2db19' },
  { name: 'Traditional Bihari Sweets', value: 'Traditional Bihari Sweets', image: 'photo-1601050690597-df0568f70950' },
  { name: 'Healthy Snacks', value: 'Healthy Snacks', image: 'photo-1571115177098-24ec42ed204d' },
  { name: 'Makhana & Dry Fruits', value: 'Makhana & Dry Fruits', image: 'photo-1571115177098-24ec42ed204d' },
  { name: 'Sattu & Flour', value: 'Sattu & Flour', image: 'photo-1601050690117-94f5f6fa8bd7' },
  { name: 'Chura & Rice Products', value: 'Chura & Rice Products', image: 'photo-1512058564366-18510be2db19' },
  { name: 'Festival Specials', value: 'Festival Specials', image: 'photo-1603905179139-db12ab535b0a' },
  { name: 'Traditional Snacks', value: 'Traditional Snacks', image: 'photo-1626776876729-bab4369a5a5a' },
  { name: 'Regional Specialities', value: 'Regional Specialities', image: 'photo-1559847844-5315695dadae' },
];
