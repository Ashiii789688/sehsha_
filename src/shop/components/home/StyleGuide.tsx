import { SafeImage } from "@/shared/components/SafeImage";
import { FadeUp } from "@/shop/components/FadeUp";
import type { SiteContent } from "@/shared/data/content";

export function StyleGuide({ style }: { style: SiteContent["style"] }) {
  if (!style.cards.length) return null;
  return (
    <section id="style" className="scroll-mt-16 bg-sand/50 py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <FadeUp className="text-center">
          <p className="text-xs uppercase tracking-[0.25em] text-gold">Style Guide</p>
          <h2 className="mt-3 font-display text-4xl md:text-5xl">{style.title}</h2>
        </FadeUp>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {style.cards.map((l, i) => (
            <FadeUp key={i} delay={i * 100}>
              <div className="group overflow-hidden rounded-2xl bg-card shadow-soft">
                <div className="overflow-hidden">
                  <SafeImage
                    key={l.image}
                    src={l.image}
                    label={l.title}
                    alt={`${l.title} styling`}
                    loading="lazy"
                    className="aspect-[4/5] w-full transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="p-6">
                  <h3 className="font-display text-2xl">{l.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{l.text}</p>
                </div>
              </div>
            </FadeUp>
          ))}
        </div>
      </div>
    </section>
  );
}
