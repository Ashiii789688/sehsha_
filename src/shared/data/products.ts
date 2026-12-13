export interface Product {
  id: string;
  name: string;
  /** A category id, see data/categories.ts */
  category: string;
  price: number;
  oldPrice: number | null;
  badge: "New" | "Sale" | null;
  colors: { name: string; hex: string }[];
  sizes: string[];
  fabric: string | null;
  image: string;
  description: string;
  inStock: boolean;
  /** Pieces left per "size|color". null means stock is not counted. */
  stock: Record<string, number> | null;
}

const clothing = ["XS", "S", "M", "L", "XL"];

type Seed = Omit<Product, "oldPrice" | "badge" | "sizes" | "fabric" | "inStock" | "stock"> &
  Partial<Pick<Product, "oldPrice" | "badge" | "sizes" | "fabric">>;

const product = (p: Seed): Product => ({
  oldPrice: null,
  badge: null,
  fabric: null,
  sizes: ["abayas", "dresses", "co-ord-sets", "tops", "bottoms"].includes(p.category)
    ? clothing
    : [],
  inStock: true,
  stock: null,
  ...p,
});

/** Shown only in demo mode, when no database is connected. Mirrors supabase/schema.sql. */
export const demoProducts: Product[] = [
  product({
    id: "sahar",
    name: "Sahar Pleated Abaya",
    category: "abayas",
    price: 8500,
    badge: "New",
    fabric: "Premium Nida",
    colors: [
      { name: "Black", hex: "#1f1b19" },
      { name: "Beige", hex: "#d9c6a8" },
    ],
    image: "/products/p-sahar.jpg",
    description: "Softly pleated from shoulder to hem, with flared sleeves that move with you.",
  }),
  product({
    id: "layla",
    name: "Layla Kimono Abaya",
    category: "abayas",
    price: 9900,
    oldPrice: 12500,
    badge: "Sale",
    fabric: "Premium Nida",
    colors: [
      { name: "Taupe", hex: "#9c8b7c" },
      { name: "Olive", hex: "#6b6b47" },
    ],
    image: "/products/p-layla.jpg",
    description: "An open kimono silhouette with wide sleeves, made for effortless layering.",
  }),
  product({
    id: "rania",
    name: "Rania Maxi Dress",
    category: "dresses",
    price: 7200,
    badge: "New",
    fabric: "Chiffon",
    colors: [
      { name: "Blush", hex: "#e3c4bd" },
      { name: "Ivory", hex: "#f4efe6" },
    ],
    image: "/products/hero-dress.jpg",
    description: "A flowing chiffon maxi with a gathered waist and bishop sleeves.",
  }),
  product({
    id: "inaya",
    name: "Inaya Wrap Dress",
    category: "dresses",
    price: 6400,
    oldPrice: 8000,
    badge: "Sale",
    colors: [
      { name: "Sage", hex: "#9aab8f" },
      { name: "Navy", hex: "#2b3550" },
    ],
    image: "/products/p-inaya.jpg",
    description: "A flattering wrap with a tie waist and soft balloon sleeves.",
  }),
  product({
    id: "zara",
    name: "Zara Linen Co-ord",
    category: "co-ord-sets",
    price: 6800,
    badge: "New",
    fabric: "Linen",
    colors: [
      { name: "Sand", hex: "#cdbb9f" },
      { name: "White", hex: "#fbfaf7" },
    ],
    image: "/products/p-zara.jpg",
    description: "A breathable linen longline shirt with matching wide-leg trousers.",
  }),
  product({
    id: "mehr",
    name: "Mehr Satin Co-ord",
    category: "co-ord-sets",
    price: 7900,
    fabric: "Satin",
    colors: [
      { name: "Champagne", hex: "#e6d3b3" },
      { name: "Black", hex: "#1f1b19" },
    ],
    image: "/products/p-mehr.jpg",
    description: "Liquid satin top and trousers for evenings that call for quiet shine.",
  }),
  product({
    id: "aiza",
    name: "Aiza Pearl Hijab Pin Set",
    category: "hijab-accessories",
    price: 1800,
    badge: "New",
    colors: [{ name: "Gold", hex: "#c9a86a" }],
    image: "/products/p-aiza.jpg",
    description: "Six gold-tone pins finished with lustrous faux pearls.",
  }),
  product({
    id: "noor",
    name: "Noor Structured Tote",
    category: "handbags",
    price: 5500,
    oldPrice: 6500,
    badge: "Sale",
    fabric: "Vegan leather",
    colors: [
      { name: "Tan", hex: "#a8693b" },
      { name: "Black", hex: "#1f1b19" },
    ],
    image: "/products/p-noor.jpg",
    description: "A roomy structured tote in smooth vegan leather.",
  }),
  product({
    id: "amal",
    name: "Amal Tunic Top",
    category: "tops",
    price: 3200,
    badge: "New",
    fabric: "Cotton",
    colors: [{ name: "Sage", hex: "#9aab8f" }],
    image: "/products/top-tunic.svg",
    description: "A relaxed long tunic with a button placket.",
  }),
  product({
    id: "hana",
    name: "Hana Wide-Leg Trousers",
    category: "bottoms",
    price: 2900,
    fabric: "Crepe",
    colors: [{ name: "Espresso", hex: "#2e2521" }],
    image: "/products/bottom-trousers.svg",
    description: "High-waisted wide legs that fall cleanly.",
  }),
  product({
    id: "dua",
    name: "Dua Pleated Skirt",
    category: "bottoms",
    price: 3400,
    fabric: "Chiffon",
    colors: [{ name: "Rose", hex: "#c9a9a6" }],
    image: "/products/bottom-skirt.svg",
    description: "A floor-length pleated skirt with soft movement.",
  }),
  product({
    id: "mina",
    name: "Mina Shoulder Bag",
    category: "handbags",
    price: 4200,
    badge: "New",
    fabric: "Vegan leather",
    colors: [{ name: "Tan", hex: "#a8693b" }],
    image: "/products/bag-shoulder.svg",
    description: "A compact flap bag with a curved handle.",
  }),
  product({
    id: "rida",
    name: "Rida Pearl Drop Earrings",
    category: "jewellery",
    price: 1500,
    colors: [{ name: "Gold", hex: "#c9a86a" }],
    image: "/products/jewel-earrings.svg",
    description: "Gold-tone drops finished with a faux pearl.",
  }),
  product({
    id: "sana",
    name: "Sana Layered Necklace",
    category: "jewellery",
    price: 2100,
    colors: [{ name: "Gold", hex: "#c9a86a" }],
    image: "/products/jewel-necklace.svg",
    description: "Two fine layers with a single drop pendant.",
  }),
];

export const formatPrice = (n: number) => `Rs. ${n.toLocaleString("en-US")}`;
