import { CatalogItem } from '../utils/catalogSearch';

const BLOUSE_FILES = [
  { file: 'blouse_1__a7476e35.jpg', title: 'Rani Maggam Bridal Blouse', color: 'Pink', fabric: 'Silk', price: 2800, brand: 'Shravani Bridal' },
  { file: 'blouse_2__cf2b6a31.jpg', title: 'Lavender Rosette Tie-Back Blouse', color: 'Purple', fabric: 'Organza', price: 2400, brand: 'Shravani Pastel' },
  { file: 'blouse_3__ffcffe83.jpg', title: 'Royal Blue Button-Back Blouse', color: 'Blue', fabric: 'Silk', price: 1950, brand: 'Shravani Couture' },
  { file: 'blouse_4__dc6e0fc1.jpg', title: 'Olive Green Tassel Lattice Blouse', color: 'Green', fabric: 'Silk', price: 2100, brand: 'Shravani Festive' },
  { file: 'blouse_5__30f3fc26.jpg', title: 'Plum Starburst Strap-Back Blouse', color: 'Purple', fabric: 'Silk', price: 3200, brand: 'Shravani Bridal' },
  { file: 'blouse_6__e4666fb6.jpg', title: 'Mauve Scallop Dori-Back Blouse', color: 'Purple', fabric: 'Brocade', price: 2350, brand: 'Shravani Couture' },
  { file: 'blouse_7__43b2656b.jpg', title: 'Rani Brocade Keyhole-Back Blouse', color: 'Pink', fabric: 'Brocade', price: 2600, brand: 'Kanjeevaram Craft' },
  { file: 'blouse_8__e86290b9.jpg', title: 'Indigo Cutout Cold-Shoulder Blouse', color: 'Blue', fabric: 'Cotton', price: 1850, brand: 'Shravani Festive' },
  { file: 'blouse_9__4d1d6c5a.jpg', title: 'Pastel Green Bridal Cutwork Blouse', color: 'Green', fabric: 'Silk', price: 2750, brand: 'Shravani Bridal' },
  { file: 'blouse_10__7014b215.jpg', title: 'Coral & Rani Bow-Back Blouse', color: 'Pink', fabric: 'Silk', price: 3100, brand: 'Kanjeevaram Craft' },
  { file: 'blouse_11__9bc25aa5.jpg', title: 'Scallop Back Pastel Blouse', color: 'Purple', fabric: 'Silk', price: 2250, brand: 'Shravani Pastel' },
  { file: 'blouse_12__2a42052d.jpg', title: 'Puff Sleeve Festive Blouse', color: 'Yellow', fabric: 'Brocade', price: 1650, brand: 'Shravani Festive' },
  { file: 'blouse_13__55e1ed3c.jpg', title: 'Potli Button Collar Blouse', color: 'Maroon', fabric: 'Cotton', price: 1450, brand: 'Shravani Classic' },
  { file: 'blouse_14__64747919.jpg', title: 'Pearl Fringe Party Blouse', color: 'Ivory', fabric: 'Net', price: 2550, brand: 'Shravani Couture' },
  { file: 'blouse_15__85c306c3.jpg', title: 'Mirror Work Navratri Blouse', color: 'Pink', fabric: 'Silk', price: 2150, brand: 'Shravani Festive' },
  { file: 'blouse_16__917e6d03.jpg', title: 'Keyhole Back Zardosi Blouse', color: 'Purple', fabric: 'Velvet', price: 3400, brand: 'Shravani Bridal' },
];

const FROCK_FILES = [
  { file: 'frock_1__06fae18a.jpg', title: 'Midnight Blue Tiered Ruffle Frock', color: 'Blue', fabric: 'Net', price: 3200, brand: 'Shravani Couture' },
  { file: 'frock_2__8b2e61a8.jpg', title: 'Rani Pink Rosette Off-Shoulder Frock', color: 'Pink', fabric: 'Silk', price: 3450, brand: 'Shravani Festive' },
  { file: 'frock_3__693fde7d.jpg', title: 'Pink & Green Pattu Pavadai Frock', color: 'Pink', fabric: 'Silk', price: 2850, brand: 'Shravani Festive' },
  { file: 'frock_4__2a35002e.jpg', title: 'Baby Pink Fairy Tulle Frock', color: 'Pink', fabric: 'Net', price: 3650, brand: 'Shravani Pastel' },
  { file: 'frock_5__a6f10fbe.jpg', title: 'Kids Ribbon Silk Frock', color: 'Red', fabric: 'Silk', price: 1950, brand: 'Shravani Kids' },
  { file: 'frock_6__303b4de9.jpg', title: 'Ivory Lace Princess Frock', color: 'Ivory', fabric: 'Net', price: 3300, brand: 'Shravani Pastel' },
  { file: 'frock_7__aee3fbb8.jpg', title: 'Lavender Ruffle Long Frock', color: 'Purple', fabric: 'Georgette', price: 3100, brand: 'Shravani Pastel' },
  { file: 'frock_8__00d077ef.jpg', title: 'Banarasi Brocade Anarkali Frock', color: 'Gold', fabric: 'Brocade', price: 3900, brand: 'Shravani Couture' },
];

const GOWN_FILES = [
  { file: 'gown_1__68547be4.jpg', title: 'Crimson Reception Silk Gown', color: 'Red', fabric: 'Silk', price: 5400, brand: 'Shravani Bridal' },
  { file: 'gown_2__f89c0fdf.jpg', title: 'Champagne Sequin Evening Gown', color: 'Gold', fabric: 'Net', price: 5800, brand: 'Shravani Couture' },
  { file: 'gown_3__6cb2ad65.jpg', title: 'Peacock Drape Pleated Gown', color: 'Green', fabric: 'Georgette', price: 4950, brand: 'Shravani Festive' },
  { file: 'gown_4__fcc2f9b1.jpg', title: 'Sapphire Velvet Trail Gown', color: 'Blue', fabric: 'Velvet', price: 6200, brand: 'Shravani Bridal' },
  { file: 'gown_5__36fe241e.jpg', title: 'Blush Rose Cape Gown', color: 'Pink', fabric: 'Organza', price: 4850, brand: 'Shravani Pastel' },
  { file: 'gown_6__021de521.jpg', title: 'Amethyst Embroidered Gown', color: 'Purple', fabric: 'Silk', price: 5250, brand: 'Shravani Couture' },
  { file: 'gown_7__5cfd633c.jpg', title: 'Pearl Ivory Sangeet Gown', color: 'Ivory', fabric: 'Net', price: 5600, brand: 'Shravani Bridal' },
  { file: 'gown_8__4849c77b.jpg', title: 'Maroon Zari Belt Maxi Gown', color: 'Maroon', fabric: 'Silk', price: 4700, brand: 'Shravani Festive' },
];

const LEHENGA_FILES = [
  { file: 'lehenga-blouse_1__a1a4d23f.jpg', title: 'Royal Gold Bridal Lehenga Set', color: 'Gold', fabric: 'Brocade', price: 6800, brand: 'Shravani Bridal' },
  { file: 'lehenga-blouse_2__f9d08791.jpg', title: 'Rani Pink Zardosi Lehenga Choli', color: 'Pink', fabric: 'Silk', price: 7200, brand: 'Shravani Bridal' },
  { file: 'lehenga-blouse_3__ab33dc1d.jpg', title: 'Emerald Mirror Lehenga Blouse', color: 'Green', fabric: 'Georgette', price: 5900, brand: 'Shravani Festive' },
  { file: 'lehenga-blouse_4__2498944f.jpg', title: 'Maroon Heritage Bridal Lehenga', color: 'Maroon', fabric: 'Velvet', price: 7800, brand: 'Shravani Bridal' },
  { file: 'lehenga-blouse_5__c842acbf.jpg', title: 'Midnight Blue Flared Choli', color: 'Blue', fabric: 'Silk', price: 5500, brand: 'Shravani Couture' },
  { file: 'lehenga-blouse_6__32cd0b07.jpg', title: 'Sunlit Haldi Lehenga Choli', color: 'Yellow', fabric: 'Organza', price: 4600, brand: 'Shravani Festive' },
  { file: 'lehenga-blouse_7__d871f92d.jpg', title: 'Lilac Floral Embroidered Lehenga', color: 'Purple', fabric: 'Net', price: 6100, brand: 'Shravani Pastel' },
  { file: 'lehenga-blouse_8__3787046e.jpg', title: 'Kanjeevaram Border Lehenga Set', color: 'Red', fabric: 'Silk', price: 6950, brand: 'Kanjeevaram Craft' },
];

const TOP_FILES = [
  { file: 'top_1__d18e9519.jpg', title: 'Handloom Cotton Peplum Top', color: 'Pink', fabric: 'Cotton', price: 1150, brand: 'Shravani Classic' },
  { file: 'top_2__e4101bec.jpg', title: 'Floral Organza Balloon Top', color: 'Ivory', fabric: 'Organza', price: 1350, brand: 'Shravani Pastel' },
  { file: 'top_3__a2afeb40.jpg', title: 'Indigo Embroidered Kurta Top', color: 'Blue', fabric: 'Cotton', price: 1250, brand: 'Shravani Classic' },
  { file: 'top_4__7844e145.jpg', title: 'Emerald Wrap Silk Top', color: 'Green', fabric: 'Silk', price: 1550, brand: 'Shravani Couture' },
  { file: 'top_5__120ff160.jpg', title: 'Mustard Festive Angrakha Top', color: 'Yellow', fabric: 'Cotton', price: 1200, brand: 'Shravani Festive' },
  { file: 'top_6__e74e22d0.jpg', title: 'Plum Lace Neckline Top', color: 'Purple', fabric: 'Georgette', price: 1400, brand: 'Shravani Couture' },
  { file: 'top_7__97d96043.jpg', title: 'Crimson Pintuck Designer Top', color: 'Red', fabric: 'Cotton', price: 1180, brand: 'Shravani Classic' },
  { file: 'top_8__13b67252.jpg', title: 'Gold Trim Mandarin Collar Top', color: 'Gold', fabric: 'Brocade', price: 1480, brand: 'Shravani Festive' },
];

const EXTRA_SERVICES: CatalogItem[] = [
  {
    id: 'svc-saree-fall-pico',
    title: 'Saree Fall, Pico & Tassel Finishing',
    category: 'Saree Services',
    size: 'Free Size, Custom',
    color: 'Gold',
    brand: 'Shravani Classic',
    fabric: 'Silk',
    priceINR: 450,
    mediaUrl: '/assets/aistudio/blouse_10__7014b215.jpg',
    mediaType: 'image',
    description: 'Precision hand-stitched silk saree fall, rolled pico edging, and custom kuchu tassels.',
  },
  {
    id: 'svc-kurta-salwar',
    title: 'Tailored Kurta & Salwar Suit Set',
    category: 'Kurtas & Salwar',
    size: 'XS, S, M, L, XL, XXL, Custom',
    color: 'Green',
    brand: 'Shravani Classic',
    fabric: 'Cotton',
    priceINR: 1350,
    mediaUrl: '/assets/aistudio/top_3__a2afeb40.jpg',
    mediaType: 'image',
    description: 'Custom-fitted salwar kameez, churidar, straight pants, or palazzo kurta tailoring.',
  },
  {
    id: 'svc-kids-ethnic',
    title: 'Kids Pattu Pavadai & Party Wear',
    category: 'Kids Wear',
    size: 'XS, S, M, Custom',
    color: 'Red',
    brand: 'Shravani Kids',
    fabric: 'Silk',
    priceINR: 1800,
    mediaUrl: '/assets/aistudio/frock_5__a6f10fbe.jpg',
    mediaType: 'image',
    description: 'Soft-lined silk pattu pavadai, birthday frocks, and festive lehenga sets for children.',
  },
  {
    id: 'svc-alteration',
    title: 'Precision Fitting & Garment Alteration',
    category: 'Alterations',
    size: 'XS, S, M, L, XL, XXL, Custom',
    color: 'Ivory',
    brand: 'Shravani Classic',
    fabric: 'Cotton',
    priceINR: 350,
    mediaUrl: '/assets/aistudio/image-shop_b2288399.jpg',
    mediaType: 'image',
    description: 'Same-day blouse refitting, zip replacement, sleeve redesign, and bridal dress tailoring.',
  },
];

export const SEED_CATALOG: CatalogItem[] = [
  ...BLOUSE_FILES.map((item, idx) => ({
    id: `blouse-${idx + 1}`,
    title: item.title,
    category: 'Blouses',
    size: idx % 2 === 0 ? 'XS, S, M, L, XL, Custom' : 'S, M, L, XL, XXL, Custom',
    color: item.color,
    brand: item.brand,
    fabric: item.fabric,
    priceINR: item.price,
    mediaUrl: `/assets/aistudio/${item.file}`,
    mediaType: 'image' as const,
    description: `Custom stitched ${item.title.toLowerCase()} with padded lining, concealed finish, and precision measurements by Miss Gangamma.`,
  })),
  ...FROCK_FILES.map((item, idx) => ({
    id: `frock-${idx + 1}`,
    title: item.title,
    category: 'Frocks',
    size: 'XS, S, M, L, XL, Custom',
    color: item.color,
    brand: item.brand,
    fabric: item.fabric,
    priceINR: item.price,
    mediaUrl: `/assets/aistudio/${item.file}`,
    mediaType: 'image' as const,
    description: `Graceful ${item.title.toLowerCase()} tailored with breathable cotton inner lining and full flare drape.`,
  })),
  ...GOWN_FILES.map((item, idx) => ({
    id: `gown-${idx + 1}`,
    title: item.title,
    category: 'Gowns',
    size: 'S, M, L, XL, XXL, Custom',
    color: item.color,
    brand: item.brand,
    fabric: item.fabric,
    priceINR: item.price,
    mediaUrl: `/assets/aistudio/${item.file}`,
    mediaType: 'image' as const,
    description: `Floor-length ${item.title.toLowerCase()} sculpted for receptions, sangeet evenings, and festive celebrations.`,
  })),
  ...LEHENGA_FILES.map((item, idx) => ({
    id: `lehenga-${idx + 1}`,
    title: item.title,
    category: 'Lehenga Blouses',
    size: 'XS, S, M, L, XL, Custom',
    color: item.color,
    brand: item.brand,
    fabric: item.fabric,
    priceINR: item.price,
    mediaUrl: `/assets/aistudio/${item.file}`,
    mediaType: 'image' as const,
    description: `Richly detailed ${item.title.toLowerCase()} crafted with can-can volume, hand tassels, and matching dupatta edging.`,
  })),
  ...TOP_FILES.map((item, idx) => ({
    id: `top-${idx + 1}`,
    title: item.title,
    category: 'Tops',
    size: 'XS, S, M, L, XL, XXL, Custom',
    color: item.color,
    brand: item.brand,
    fabric: item.fabric,
    priceINR: item.price,
    mediaUrl: `/assets/aistudio/${item.file}`,
    mediaType: 'image' as const,
    description: `Tailored ${item.title.toLowerCase()} designed for crisp everyday elegance and effortless pairing.`,
  })),
  ...EXTRA_SERVICES,
];

export const CATEGORIES = [
  'All',
  'Blouses',
  'Frocks',
  'Gowns',
  'Lehenga Blouses',
  'Tops',
  'Kurtas & Salwar',
  'Saree Services',
  'Kids Wear',
  'Alterations',
];

export const SIZES = ['All', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'Custom'];
export const COLORS = ['All', 'Pink', 'Gold', 'Green', 'Blue', 'Maroon', 'Red', 'Purple', 'Yellow', 'Ivory'];
export const BRANDS = ['All', 'Shravani Bridal', 'Shravani Couture', 'Shravani Festive', 'Shravani Pastel', 'Shravani Classic', 'Shravani Kids', 'Kanjeevaram Craft'];
export const FABRICS = ['All', 'Silk', 'Brocade', 'Velvet', 'Organza', 'Georgette', 'Cotton', 'Net'];

export const HERO_HIGHLIGHTS = [
  SEED_CATALOG[0],
  SEED_CATALOG[32],
  SEED_CATALOG[24],
  SEED_CATALOG[16],
];
