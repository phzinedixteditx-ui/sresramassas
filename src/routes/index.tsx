import { createFileRoute, Link } from "@tanstack/react-router";
import { ChefHat, Clock, Heart, ShoppingBag, Sparkles, UtensilsCrossed } from "lucide-react";

import heroImage from "@/assets/hero-massa.jpg";
import { Logo } from "@/components/brand/Logo";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { brl, LASAGNA_ITEMS, LASAGNA_PRICE, LASAGNA_WEIGHT_INFO, PASTAS, SAUCES, SIZES } from "@/lib/menu";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sr e Sra Massas — Monte sua massa do seu jeito" },
      {
        name: "description",
        content:
          "Escolha sua massa, molho, ingredientes e finalização. Peça online no Sr e Sra Massas: sabor que conquista em cada garfada.",
      },
      { property: "og:title", content: "Sr e Sra Massas — Monte sua massa do seu jeito" },
      {
        property: "og:description",
        content: "Massas artesanais montadas por você. Peça online em poucos toques.",
      },
    ],
  }),
  component: Index,
});

const STEPS = [
  { icon: UtensilsCrossed, title: "Escolha o tamanho", text: "Pequeno com 6 ou grande com 8 adicionais." },
  { icon: ChefHat, title: "Monte do seu jeito", text: "Massa, molho, ingredientes e finalização." },
  { icon: Clock, title: "Peça direto pelo WhatsApp", text: "Tudo rápido e prático direto no nosso WhatsApp." },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <main>
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 md:grid-cols-2 md:py-24">
            <div className="animate-rise">
              <div className="mb-6 flex items-center gap-3 md:hidden">
                <Logo size={72} />
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-4 py-1.5 text-xs tracking-[0.2em] text-gold">
                <Sparkles className="size-3.5" /> AMOR EM FORMA DE MASSAS
              </span>
              <h1 className="mt-6 font-display text-5xl leading-[1.05] font-bold text-foreground md:text-6xl">
                MONTE SUA <span className="text-gradient-gold">MASSA</span>
                <br />
                DO SEU JEITO
              </h1>
              <p className="mt-5 max-w-md text-base text-muted-foreground">
                Escolha sua massa, molho, ingredientes e finalização.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild variant="gold" size="xl">
                  <Link to="/montar">
                    <ShoppingBag /> COMEÇAR PEDIDO
                  </Link>
                </Button>
                <Button asChild variant="goldOutline" size="xl">
                  <Link to="/cardapio">Ver cardápio</Link>
                </Button>
              </div>
              <div className="mt-10 grid grid-cols-2 gap-6 sm:flex sm:flex-wrap sm:gap-8">
                {SIZES.map((size) => (
                  <div key={size.id}>
                    <p className="text-xs tracking-widest text-muted-foreground uppercase">
                      {size.label}
                    </p>
                    <p className="font-display text-2xl font-bold text-gold">{brl(size.price)}</p>
                    <p className="text-xs text-muted-foreground">até {size.limit} adicionais</p>
                  </div>
                ))}
                <div>
                  <p className="text-xs tracking-widest text-gold uppercase">
                    Lasanha 800g 🔥
                  </p>
                  <p className="font-display text-2xl font-bold text-gold">{brl(LASAGNA_PRICE)}</p>
                  <p className="text-xs text-muted-foreground">serve até 2 pessoas</p>
                </div>
              </div>
            </div>

            <div className="animate-rise relative [animation-delay:120ms]">
              <div className="absolute inset-0 rounded-[2rem] bg-gradient-gold opacity-20 blur-2xl" />
              <img
                src={heroImage}
                alt="Prato de espaguete ao molho bolonhesa com parmesão e manjericão"
                width={1408}
                height={1408}
                className="relative aspect-square w-full rounded-[2rem] border border-gold/20 object-cover shadow-elegant"
              />
              <div className="panel absolute -bottom-6 left-6 hidden items-center gap-3 px-5 py-4 sm:flex">
                <Logo size={44} />
                <div>
                  <p className="text-xs text-muted-foreground">Sabor que conquista</p>
                  <p className="font-display text-sm font-semibold text-gold">em cada garfada</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-14">
          <div className="grid gap-4 md:grid-cols-3">
            {STEPS.map((step) => (
              <div key={step.title} className="panel p-6">
                <span className="inline-flex size-11 items-center justify-center rounded-xl bg-gold/12 text-gold">
                  <step.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-14">
          <div className="rounded-3xl border border-gold/40 bg-gradient-to-br from-gold/15 via-gold/5 to-background p-8 md:p-10 shadow-xl">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <span className="inline-block rounded-full bg-gradient-to-r from-red-600 to-amber-500 px-3 py-1 text-xs font-black uppercase text-white shadow">
                  🔥 NOVIDADE! AGORA TEMOS LASANHA
                </span>
                <h2 className="mt-3 font-display text-3xl font-bold text-foreground">
                  Três sabores <span className="text-gradient-gold">irresistíveis</span>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Porção única de <strong className="text-foreground">{LASAGNA_WEIGHT_INFO}</strong> — preparadas com muito carinho!
                </p>
              </div>
              <div className="rounded-2xl border border-gold/40 bg-background/80 px-5 py-3 text-left md:text-right shrink-0">
                <p className="text-[11px] font-bold text-gold uppercase tracking-wider">Valor único (800g)</p>
                <p className="font-display text-3xl font-bold text-gold">{brl(LASAGNA_PRICE)}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {LASAGNA_ITEMS.map((item) => (
                <div key={item.id} className="rounded-2xl border border-border bg-secondary/40 p-5">
                  <h3 className="font-display text-lg font-bold text-foreground">{item.name}</h3>
                  <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                  <p className="mt-3 text-xs font-bold text-gold">{item.weightInfo}</p>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <Button asChild variant="gold" size="lg">
                <Link to="/montar">
                  <ShoppingBag /> PEDIR LASANHA AGORA
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-16">
          <div className="panel overflow-hidden p-8 md:p-12">
            <h2 className="font-display text-3xl font-bold text-foreground">
              Você escolhe, <span className="text-gradient-gold">a gente prepara</span>
            </h2>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">
              Três massas, molhos especiais, 20 ingredientes e finalizações à sua escolha.
            </p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              <div>
                <p className="text-xs tracking-[0.2em] text-gold">MASSAS</p>
                <ul className="mt-3 space-y-2">
                  {PASTAS.map((p) => (
                    <li key={p.id} className="text-sm text-muted-foreground">
                      <span className="text-foreground">{p.id}</span> — {p.desc}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs tracking-[0.2em] text-gold">MOLHOS</p>
                <ul className="mt-3 space-y-2">
                  {SAUCES.map((s) => (
                    <li key={s.id} className="text-sm text-muted-foreground">
                      <span className="text-foreground">{s.id}</span> — {s.desc}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Button asChild variant="gold" size="lg" className="mt-10">
              <Link to="/montar">
                <Heart /> MONTE SUA MASSA
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
