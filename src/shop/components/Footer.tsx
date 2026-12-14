import { Link } from "@tanstack/react-router";
import { Facebook, Instagram, MessageCircle, Music2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useWishlist } from "@/shop/context/WishlistContext";
import { backend } from "@/shared/backend";
import { errorText } from "@/shared/backend/errors";
import type { SiteContent } from "@/shared/data/content";
import { whatsappLink } from "@/shared/lib/whatsapp";
import { useHydrated } from "@/shop/hooks/use-hydrated";

export function Footer({ contact }: { contact: SiteContent["contact"] }) {
  const ready = useHydrated();
  const { showToast } = useWishlist();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await backend.subscribe(email.trim());
      setEmail("");
      showToast("Welcome to SEHSHA ✨");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <footer className="bg-espresso text-ivory">
      <div className="mx-auto flex max-w-7xl flex-col items-center px-5 py-16 text-center md:px-10">
        <p className="font-display text-4xl tracking-[0.4em]">SEHSHA</p>
        <p className="mt-2 font-display text-lg italic text-ivory/70">{contact.tagline}</p>
        <form
          onSubmit={submit}
          noValidate
          inert={!ready}
          className="inert:opacity-60 mt-8 w-full max-w-md"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              aria-label="Email"
              className="min-w-0 flex-1 rounded-full border border-ivory/30 bg-transparent px-5 py-3 text-base placeholder:text-ivory/50 focus:border-gold focus:outline-none md:text-sm"
            />
            <button
              disabled={busy}
              className="rounded-full bg-gold px-6 py-3 text-sm text-ivory hover:opacity-90 disabled:opacity-50"
            >
              Join the Circle
            </button>
          </div>
          {error && <p className="mt-2 text-left text-xs text-gold-light">{error}</p>}
        </form>
        <div className="mt-8 flex gap-5">
          {contact.whatsapp && (
            <a
              href={whatsappLink(contact.whatsapp)}
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="hover:text-gold-light"
            >
              <MessageCircle className="h-5 w-5" />
            </a>
          )}
          <a
            href={contact.instagram || "#"}
            target={contact.instagram ? "_blank" : undefined}
            rel="noreferrer"
            aria-label="Instagram"
            className="hover:text-gold-light"
          >
            <Instagram className="h-5 w-5" />
          </a>
          <a
            href={contact.facebook || "#"}
            target={contact.facebook ? "_blank" : undefined}
            rel="noreferrer"
            aria-label="Facebook"
            className="hover:text-gold-light"
          >
            <Facebook className="h-5 w-5" />
          </a>
          <a
            href={contact.tiktok || "#"}
            target={contact.tiktok ? "_blank" : undefined}
            rel="noreferrer"
            aria-label="TikTok"
            className="hover:text-gold-light"
          >
            <Music2 className="h-5 w-5" />
          </a>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
          <Link to="/track" className="underline hover:text-gold-light">
            Track your order
          </Link>
          <Link to="/help" className="underline hover:text-gold-light">
            Ask us a question
          </Link>
        </div>
        <p className="mt-6 text-xs text-ivory/60">© 2026 SEHSHA. All rights reserved.</p>
      </div>
    </footer>
  );
}
