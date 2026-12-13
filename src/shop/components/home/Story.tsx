import { Link } from "@tanstack/react-router";
import { primaryButton } from "@/shared/components/form";
import { SafeImage } from "@/shared/components/SafeImage";
import { FadeUp } from "@/shop/components/FadeUp";
import type { SiteContent } from "@/shared/data/content";

export function Story({ story }: { story: SiteContent["story"] }) {
  return (
    <section
      id="story"
      className="mx-auto grid max-w-7xl scroll-mt-16 items-center gap-10 px-5 py-16 md:grid-cols-2 md:px-10 md:py-24"
    >
      <FadeUp className="overflow-hidden rounded-2xl">
        <SafeImage
          key={story.image}
          src={story.image}
          label={story.title}
          alt={story.title}
          loading="lazy"
          className="aspect-square w-full"
        />
      </FadeUp>
      <FadeUp delay={120}>
        <p className="text-xs uppercase tracking-[0.25em] text-gold">Our Story</p>
        <h2 className="mt-3 font-display text-4xl md:text-5xl">{story.title}</h2>
        <p className="mt-6 whitespace-pre-line leading-relaxed text-muted-foreground">
          {story.text}
        </p>
        <Link to="/custom-order" className={`mt-8 inline-block ${primaryButton}`}>
          Order Custom Stitching
        </Link>
      </FadeUp>
    </section>
  );
}
