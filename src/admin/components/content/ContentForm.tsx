import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { Card } from "@/admin/components/Card";
import { toEnglishDigits } from "@/shared/lib/digits";
import { backend } from "@/shared/backend";
import {
  Field,
  FormError,
  inputClass,
  outlineButton,
  primaryButton,
} from "@/shared/components/form";
import type { SiteContent } from "@/shared/data/content";
import { ImageField } from "./ImageField";
import { SizeRows } from "./SizeRows";
import { StyleCards } from "./StyleCards";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card>
    <h2 className="mb-4 font-display text-2xl">{title}</h2>
    <div className="space-y-4">{children}</div>
  </Card>
);

const link = (value: string) => {
  const text = value.trim();
  return !text || /^https?:\/\//i.test(text) ? text : `https://${text}`;
};

/** Removes blank entries and completes links before saving. */
function tidy(c: SiteContent): SiteContent {
  const fabrics = c.fabrics.map((f) => f.trim()).filter(Boolean);
  if (!fabrics.length || fabrics.some((f) => f.length < 2 || f.length > 60)) {
    throw new Error("Please list at least one fabric, each 2 to 60 letters.");
  }
  return {
    ...c,
    style: { ...c.style, cards: c.style.cards.filter((card) => card.title.trim()) },
    sizes: c.sizes.filter((row) => row.size.trim()),
    fabrics,
    contact: {
      ...c.contact,
      whatsapp: toEnglishDigits(c.contact.whatsapp).replace(/\D/g, ""),
      instagram: link(c.contact.instagram),
      facebook: link(c.contact.facebook),
      tiktok: link(c.contact.tiktok),
    },
  };
}

type Section = "hero" | "style" | "story" | "contact";

export function ContentForm({ content }: { content: SiteContent }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(content);
  // What the page looked like when opened: only sections that differ from it are saved.
  const [opened, setOpened] = useState(content);
  const [fabrics, setFabrics] = useState(content.fabrics.join("\n"));
  const save = useMutation({
    mutationFn: async () => {
      const next = tidy({ ...form, fabrics: fabrics.split("\n") });
      const changes = Object.fromEntries(
        Object.entries(next).filter(
          ([key, value]) =>
            JSON.stringify(value) !== JSON.stringify(opened[key as keyof SiteContent]),
        ),
      ) as Partial<SiteContent>;
      if (Object.keys(changes).length) await backend.saveContent(changes);
      return next;
    },
    onSuccess: async (next) => {
      await queryClient.invalidateQueries();
      setOpened(next);
      setForm(next);
    },
  });

  /** Changes one value inside one section. */
  const set = <K extends Section>(section: K, changes: Partial<SiteContent[K]>) =>
    setForm((f) => ({ ...f, [section]: { ...f[section], ...changes } }));

  const text = <K extends Section>(
    section: K,
    key: keyof SiteContent[K],
    label: string,
    placeholder = "",
  ) => (
    <Field label={label}>
      <input
        value={String(form[section][key])}
        onChange={(e) => set(section, { [key]: e.target.value } as Partial<SiteContent[K]>)}
        placeholder={placeholder}
        className={inputClass}
      />
    </Field>
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-4">
      <Section title="Top banner">
        {text("hero", "label", "Small line")}
        {text("hero", "title", "Headline")}
        {text("hero", "subtitle", "Text under the headline")}
        {text("hero", "button", "Button text")}
        <ImageField
          label="Big photo"
          value={form.hero.image}
          onChange={(image) => set("hero", { image })}
        />
        <ImageField
          label="Side photo"
          value={form.hero.sideImage}
          onChange={(sideImage) => set("hero", { sideImage })}
        />
        {text("hero", "sideTitle", "Side photo title")}
        {text("hero", "sideText", "Side photo offer")}
      </Section>

      <Section title="Style guide">
        {text("style", "title", "Section title")}
        <StyleCards cards={form.style.cards} onChange={(cards) => set("style", { cards })} />
      </Section>

      <Section title="Our story">
        {text("story", "title", "Title")}
        <Field label="Story">
          <textarea
            rows={5}
            value={form.story.text}
            onChange={(e) => set("story", { text: e.target.value })}
            className={inputClass}
          />
        </Field>
        <ImageField
          label="Photo"
          value={form.story.image}
          onChange={(image) => set("story", { image })}
        />
      </Section>

      <Section title="Footer and social links">
        {text("contact", "tagline", "Line under the shop name")}
        {text("contact", "whatsapp", "WhatsApp number", "923001234567")}
        {text("contact", "instagram", "Instagram link", "instagram.com/yourshop")}
        {text("contact", "facebook", "Facebook link")}
        {text("contact", "tiktok", "TikTok link")}
      </Section>

      <Section title="Size guide (inches)">
        <SizeRows rows={form.sizes} onChange={(sizes) => setForm({ ...form, sizes })} />
      </Section>

      <Section title="Custom order fabrics">
        <Field label="One fabric on each line">
          <textarea
            rows={6}
            value={fabrics}
            onChange={(e) => setFabrics(e.target.value)}
            className={inputClass}
          />
        </Field>
      </Section>

      <FormError message={save.error?.message ?? ""} />
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 bg-background py-3">
        <button disabled={save.isPending} className={primaryButton}>
          {save.isPending ? "Saving…" : "Save Changes"}
        </button>
        <a href="/" target="_blank" rel="noreferrer" className={outlineButton}>
          View shop
        </a>
        {save.isSuccess && <span className="text-sm text-muted-foreground">Saved</span>}
      </div>
    </form>
  );
}
