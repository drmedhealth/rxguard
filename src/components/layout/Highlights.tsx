import { Card } from "@/components/ui/Card";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";

const ITEMS: Array<{ icon: IconName; title: string; body: string }> = [
  {
    icon: "search",
    title: "Real drug data",
    body: "Names and ingredients come from the NIH RxNorm database; safety text from official FDA labels via openFDA.",
  },
  {
    icon: "shield",
    title: "Cited, checkable findings",
    body: "Every finding names the label section it relies on, and quotes are verified against the text we sent.",
  },
  {
    icon: "key",
    title: "Your model, your key",
    body: "Anthropic, OpenAI, Gemini, OpenRouter or local Ollama. Calls go straight from your browser to the provider.",
  },
  {
    icon: "lock",
    title: "No RxGuard server",
    body: "No accounts, no backend. Your list, profile and history live in this browser and go only to the services you choose; keys are AES-GCM encrypted.",
  },
];

export function Highlights() {
  return (
    <section
      aria-labelledby="how-title"
      className="mx-auto mt-24 max-w-7xl px-4 sm:px-6 print:hidden"
    >
      <Reveal>
        <h2 id="how-title" className="text-fg text-2xl font-semibold tracking-tight sm:text-3xl">
          Built for careful questions, not quick answers
        </h2>
        <p className="text-muted mt-2 max-w-2xl">
          RxGuard helps you understand your list and prepare for a conversation with a pharmacist or
          doctor. It does not replace one.
        </p>
      </Reveal>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ITEMS.map((item, i) => (
          <Reveal key={item.title} delay={i * 0.08}>
            <Card className="hover:border-accent/50 h-full p-5 transition-colors">
              <span className="bg-accent-soft text-accent grid h-10 w-10 place-items-center rounded-xl">
                <Icon name={item.icon} />
              </span>
              <h3 className="text-fg mt-4 font-semibold">{item.title}</h3>
              <p className="text-muted mt-1 text-sm">{item.body}</p>
            </Card>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
