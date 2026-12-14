import { SafeImage } from "@/shared/components/SafeImage";
import type { SiteContent } from "@/shared/data/content";

export function Hero({ hero }: { hero: SiteContent["hero"] }) {
  return (
    <section className="mx-auto grid max-w-7xl gap-5 px-5 py-8 md:grid-cols-[3fr_2fr] md:px-10 md:py-12">
      <div className="relative overflow-hidden rounded-2xl">
        <SafeImage
          key={hero.image}
          src={hero.image}
          label={hero.title}
          alt={hero.title}
          fetchPriority="high"
          width={1024}
          height={1280}
          className="aspect-[4/5] w-full md:aspect-auto md:h-[640px]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso/70 via-espresso/10 to-transparent" />
        <div className="absolute bottom-0 left-0 p-6 text-ivory md:p-10">
          <span className="text-xs uppercase tracking-[0.25em] text-gold-light">{hero.label}</span>
          <h1 className="mt-3 font-display text-4xl leading-tight md:text-6xl">{hero.title}</h1>
          <p className="mt-3 max-w-md text-sm text-ivory/85 md:text-base">{hero.subtitle}</p>
          <button
            onClick={() => document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" })}
            className="mt-6 rounded-full bg-ivory px-7 py-3 text-sm text-espresso transition hover:bg-sand"
          >
            {hero.button}
          </button>
        </div>
      </div>
      <div className="relative overflow-hidden rounded-2xl">
        <SafeImage
          key={hero.sideImage}
          src={hero.sideImage}
          label={hero.sideTitle}
          loading="lazy"
          alt={hero.sideTitle}
          width={768}
          height={1280}
          className="aspect-[3/4] w-full md:aspect-auto md:h-[640px]"
        />
        <div className="absolute bottom-5 left-5 right-5 rounded-2xl bg-ivory/90 p-5 backdrop-blur">
          <p className="font-display text-2xl">{hero.sideTitle}</p>
          <p className="text-sm text-muted-foreground">{hero.sideText}</p>
        </div>
      </div>
    </section>
  );
}
