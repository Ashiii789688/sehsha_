import Link from "next/link";
import { Heart, Menu, ShoppingBag, X } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";

const sections = [
  { label: "Shop", hash: "shop", wide: false },
  { label: "Style Guide", hash: "style", wide: true },
  { label: "Our Story", hash: "story", wide: true },
];

function Badge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] font-medium text-ivory">
      {count}
    </span>
  );
}

export function Navbar({
  wishlistCount,
  cartCount,
  onWishlist,
  onCart,
}: {
  wishlistCount: number;
  cartCount: number;
  onWishlist: () => void;
  onCart: () => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 10);
    h();
    window.addEventListener("scroll", h, { passive: true });
    return () => window.removeEventListener("scroll", h);
  }, []);

  // Smooth scroll when the section is on this page; otherwise let the link navigate.
  const go = (hash: string) => (e: MouseEvent) => {
    setMenu(false);
    const target = document.getElementById(hash);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: "smooth" });
  };

  const links = (className: string) => (
    <>
      {sections.map((s) => (
        <Link
          key={s.hash}
          href={`/#${s.hash}`}
          onClick={go(s.hash)}
          className={`${className} ${s.wide ? "lg:hidden xl:inline" : ""}`}
        >
          {s.label}
        </Link>
      ))}
      <Link
        href="/look"
        onClick={() => setMenu(false)}
        className={`${className} font-medium text-gold`}
      >
        Build Your Look
      </Link>
      <Link href="/custom-order" onClick={() => setMenu(false)} className={className}>
        Custom Order
      </Link>
    </>
  );

  return (
    <header
      className={`sticky top-0 z-40 bg-card transition-shadow ${scrolled ? "shadow-soft" : ""}`}
    >
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center px-5 md:px-10 lg:grid-cols-[1fr_auto_1fr]">
        <nav className="hidden gap-6 whitespace-nowrap text-sm lg:flex">
          {links("hover:text-gold")}
        </nav>
        <Link
          href="/"
          className="font-display text-2xl tracking-[0.3em] md:text-3xl lg:text-center"
        >
          SEHSHA
        </Link>
        <div className="flex items-center justify-end gap-1">
          <button onClick={onWishlist} aria-label="Open wishlist" className="relative p-2">
            <Heart className="h-5 w-5" />
            <Badge count={wishlistCount} />
          </button>
          <button onClick={onCart} aria-label="Open cart" className="relative p-2">
            <ShoppingBag className="h-5 w-5" />
            <Badge count={cartCount} />
          </button>
          <button
            className="p-2 lg:hidden"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {menu && (
        <nav className="flex flex-col border-t border-border bg-card px-5 py-3 lg:hidden">
          {links("py-3 text-left")}
        </nav>
      )}
    </header>
  );
}
