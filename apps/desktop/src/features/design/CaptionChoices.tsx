import { useState } from "react";
import { generateCaption, promotionCaptionChoices } from "./captions";
import type { PromotionFacts } from "./model";

export function CaptionChoices({
  facts,
  emoji,
  model,
  onSelect,
}: {
  facts: PromotionFacts;
  emoji: boolean;
  model: string;
  onSelect: (text: string) => void;
}) {
  const [choices, setChoices] = useState<
    ReturnType<typeof promotionCaptionChoices>
  >([]);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState("");
  const [generatedFacts, setGeneratedFacts] = useState("");
  const factsChanged = generatedFacts !== JSON.stringify(facts);
  async function generate() {
    setBusy(true);
    const initial = promotionCaptionChoices(facts, emoji);
    setChoices(initial);
    setSelected("");
    setGeneratedFacts(JSON.stringify(facts));
    try {
      // Separate prompts ensure genuinely different approaches rather than repeated lengths.
      const results = await Promise.all(
        initial.map((c) => generateCaption(facts, c.tone, emoji, model)),
      );
      const accepted = new Set<string>();
      setChoices(
        initial.map((c, i) => {
          const text = results[i].text.trim();
          const usable = results[i].source.startsWith("Local Ollama") && /[\u0d80-\u0dff]/.test(text) && /[a-zA-Z]/.test(text) && !accepted.has(text);
          if (usable) accepted.add(text);
          return {...c, text: usable ? text : c.text};
        }),
      );
      setSource(
        accepted.size === 3
          ? "Generated with your local model. Review facts before publishing."
          : "Ready offline using your offer facts. Local AI is optional.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="caption-choice-studio">
      <div className="promotion-feature-heading">
        <span>CAPTION STUDIO</span>
        <strong>One offer. Three ways to stand out.</strong>
        <small>
          English + සිංහල · choose, edit and copy your favourite below.
        </small>
      </div>
      <button disabled={busy} onClick={() => void generate()}>
        {busy ? "Crafting three options…" : "Generate 3 caption options"}
      </button>
      {choices.length > 0 && factsChanged && <small role="status">Offer details changed. Generate fresh options before choosing.</small>}
      {choices.map((c) => (
        <article
          key={c.id}
          className={`caption-choice ${selected === c.id ? "is-selected" : ""}`}
        >
          <header>
            <strong>{c.title}</strong>
            <small>{c.subtitle}</small>
          </header>
          <p>{c.text}</p>
          <button
            disabled={busy || factsChanged}
            aria-pressed={selected === c.id}
            onClick={() => {
              setSelected(c.id);
              onSelect(c.text);
            }}
          >
            {selected === c.id ? "Selected · edit below" : "Use this caption"}
          </button>
        </article>
      ))}
      {source && <small>{source}</small>}
    </section>
  );
}
