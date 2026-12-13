import { Field, inputClass, outlineButton } from "@/shared/components/form";
import type { SiteContent } from "@/shared/data/content";
import { ImageField } from "./ImageField";

type Cards = SiteContent["style"]["cards"];

/** The looks in the style guide: add, change or remove them. */
export function StyleCards({
  cards,
  onChange,
}: {
  cards: Cards;
  onChange: (cards: Cards) => void;
}) {
  const change = (index: number, changes: Partial<Cards[number]>) =>
    onChange(cards.map((card, i) => (i === index ? { ...card, ...changes } : card)));

  return (
    <div className="space-y-4">
      {cards.map((card, i) => (
        <fieldset key={i} className="space-y-3 rounded-xl border border-border p-3">
          <legend className="px-1 text-sm">Look {i + 1}</legend>
          <Field label="Look name">
            <input
              value={card.title}
              onChange={(e) => change(i, { title: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Styling tip">
            <input
              value={card.text}
              onChange={(e) => change(i, { text: e.target.value })}
              className={inputClass}
            />
          </Field>
          <ImageField
            label="Look photo"
            value={card.image}
            onChange={(image) => change(i, { image })}
          />
          <button
            type="button"
            onClick={() => onChange(cards.filter((_, x) => x !== i))}
            className={outlineButton}
          >
            Remove look {i + 1}
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => onChange([...cards, { title: "", text: "", image: "" }])}
        className={outlineButton}
      >
        + Add a look
      </button>
    </div>
  );
}
