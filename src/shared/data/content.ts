/**
 * The shop's own words and pictures. The admin edits them under "Site Content"; these are the
 * starting values. supabase/schema.sql puts the same ones into a new database.
 */
export interface SiteContent {
  hero: {
    label: string;
    title: string;
    subtitle: string;
    button: string;
    image: string;
    sideImage: string;
    sideTitle: string;
    sideText: string;
  };
  style: { title: string; cards: { title: string; text: string; image: string }[] };
  story: { title: string; text: string; image: string };
  contact: {
    tagline: string;
    whatsapp: string;
    instagram: string;
    facebook: string;
    tiktok: string;
  };
  /** The size guide. Sample measurements: replace with the shop's own before selling. */
  sizes: { size: string; bust: string; waist: string }[];
  /** Choices on the custom order form. */
  fabrics: string[];
}

export const defaultContent: SiteContent = {
  hero: {
    label: "New Collection · Autumn 2026",
    title: "Grace in Every Thread",
    subtitle: "Thoughtfully designed modest wear for the modern woman.",
    button: "Explore Collection",
    image: "/site/hero-abaya.jpg",
    sideImage: "/products/hero-dress.jpg",
    sideTitle: "Festive Edit",
    sideText: "Up to 30% Off",
  },
  style: {
    title: "One Abaya, Three Moods",
    cards: [
      {
        title: "Everyday Chic",
        text: "Pair with white sneakers and a canvas tote.",
        image: "/site/hero-abaya.jpg",
      },
      {
        title: "Office Elegance",
        text: "Add a slim belt and a structured bag.",
        image: "/products/p-layla.jpg",
      },
      {
        title: "Evening Grace",
        text: "Finish with heels and statement gold earrings.",
        image: "/products/p-sahar.jpg",
      },
    ],
  },
  story: {
    title: "Crafted With Intention",
    text: "SEHSHA was born from a simple belief: modest fashion should feel luxurious, modern and effortless. Every piece is thoughtfully cut from premium fabrics and finished by hand, so you can move through your day with quiet confidence and grace.",
    image: "/site/story.jpg",
  },
  contact: {
    tagline: "Grace in Every Thread.",
    whatsapp: "",
    instagram: "",
    facebook: "",
    tiktok: "",
  },
  sizes: [
    { size: "XS", bust: "32", waist: "25" },
    { size: "S", bust: "34", waist: "27" },
    { size: "M", bust: "36", waist: "29" },
    { size: "L", bust: "39", waist: "32" },
    { size: "XL", bust: "42", waist: "35" },
  ],
  fabrics: ["Premium Nida", "Chiffon", "Linen", "Satin", "Crepe", "Not sure — advise me"],
};

/** Anything not saved yet keeps its starting value. */
export const withDefaults = (saved?: Partial<SiteContent> | null): SiteContent => ({
  hero: { ...defaultContent.hero, ...saved?.hero },
  style: { ...defaultContent.style, ...saved?.style },
  story: { ...defaultContent.story, ...saved?.story },
  contact: { ...defaultContent.contact, ...saved?.contact },
  sizes: saved?.sizes ?? defaultContent.sizes,
  fabrics: saved?.fabrics?.length ? saved.fabrics : defaultContent.fabrics,
});
