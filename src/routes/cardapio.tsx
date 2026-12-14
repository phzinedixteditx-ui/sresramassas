import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  BEVERAGE_CATEGORIES,
  brl,
  DAILY_PASTAS,
  DESSERT_ITEMS,
  FINISHINGS,
  INGREDIENTS,
  LASAGNA_ITEMS,
  LASAGNA_PRICE,
  LASAGNA_WEIGHT_INFO,
  MIXED_SAUCE_PRICE,
  PASTAS,
  SAUCES,
  SAUTES,
  SHRIMP_PRICE,
  SIZES,
} from "@/lib/menu";
import {
  fetchUnavailableIngredients,
  getStoredUnavailableIngredients,
  isItemUnavailable,
  subscribeToStockRealtime,
} from "@/lib/stock";

export const Route = createFileRoute("/cardapio")({
  head: () => ({
    meta: [
      { title: "Cardápio — Sr e Sra Massas" },
      {
        name: "description",
        content:
          "Massas, molhos, 20 ingredientes, camarão, refogado, finalizações, bebidas e doces do Sr e Sra Massas. Preços de R$ 24,00 a R$ 27,00.",
      },
      { property: "og:title", content: "Cardápio — Sr e Sra Massas" },
      {
        property: "og:description",
        content: "Conheça todas as opções para montar sua massa no Sr e Sra Massas.",
      },
    ],
  }),
  component: Cardapio,
});

function Section({
  index,
  title,
  children,
}: {
  index: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="animate-rise panel p-6 md:p-8">
      <div className="flex items-center gap-3">
        <span className="flex size-8 items-center justify-center rounded-lg bg-gold/12 font-display text-sm font-bold text-gold">
          {index}
        </span>
        <h2 className="font-display text-xl font-bold text-foreground">{title}</h2>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Cardapio() {
  const [unavailableIngredients, setUnavailableIngredients] = useState<string[]>(
    getStoredUnavailableIngredients,
  );

  useEffect(() => {
    void fetchUnavailableIngredients().then((list) => {
      setUnavailableIngredients(list);
    });

    const unsubscribe = subscribeToStockRealtime("stock-realtime-cardapio", (list) => {
      setUnavailableIngredients(list);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-5xl space-y-6 px-6 py-12">
        <header className="text-center">
          <p className="text-xs tracking-[0.3em] text-gold">CARDÁPIO</p>
          <h1 className="mt-3 font-display text-4xl font-bold text-foreground">
            Tudo que entra na <span className="text-gradient-gold">sua massa</span>
          </h1>
        </header>

        {/* SEÇÃO NOVIDADE: LASANHAS */}
        <section className="animate-rise rounded-3xl border border-gold/40 bg-gradient-to-br from-gold/15 via-gold/5 to-background p-6 md:p-8 shadow-xl">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <div>
              <span className="inline-block rounded-full bg-gradient-to-r from-red-600 to-amber-500 px-3 py-1 text-xs font-black uppercase text-white shadow">
                🔥 NOVIDADE — AGORA TEMOS LASANHA!
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold text-foreground md:text-3xl">
                🧀 LASANHAS ARTESANAIS
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Três sabores irresistíveis, preparados com muito carinho! Tamanho único:{" "}
                <strong className="text-foreground">{LASAGNA_WEIGHT_INFO}</strong>.
              </p>
            </div>
            <div className="rounded-2xl border border-gold/40 bg-background/80 px-4 py-3 text-right shrink-0">
              <p className="text-[11px] font-bold text-gold uppercase tracking-wider">
                Porção 800g (até 2 pessoas)
              </p>
              <p className="font-display text-2xl font-bold text-gold">{brl(LASAGNA_PRICE)}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {LASAGNA_ITEMS.map((item) => {
              const isUnavailable = isItemUnavailable([item.id, item.name], unavailableIngredients);
              return (
                <div
                  key={item.id}
                  className={`relative flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                    isUnavailable
                      ? "border-red-500/30 bg-red-950/20 opacity-70"
                      : "border-gold/40 bg-secondary/40"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className={`font-display text-lg font-bold ${
                          isUnavailable ? "line-through text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {item.name}
                      </h3>
                      {isUnavailable ? (
                        <span className="rounded bg-red-600/80 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase shrink-0">
                          Esgotado
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-medium">{item.weightInfo}</span>
                    <span className="font-display text-base font-bold text-gold">
                      {brl(item.price)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SEÇÃO NOVIDADE: MASSA DO DIA */}
        <section className="animate-rise rounded-3xl border border-gold/40 bg-gradient-to-br from-gold/15 via-gold/5 to-background p-6 md:p-8 shadow-xl">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <div>
              <span className="inline-block rounded-full bg-gradient-to-r from-red-600 to-amber-500 px-3 py-1 text-xs font-black uppercase text-white shadow">
                🔥 NOVO — PORÇÃO ESPECIAL
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold text-foreground md:text-3xl">
                🍝 MASSA DO DIA
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Uma combinação especial preparada para cada dia da semana! (Segunda-feira: Fechado)
              </p>
            </div>
            <div className="rounded-2xl border border-gold/40 bg-background/80 px-4 py-3 text-right">
              <p className="text-[11px] font-bold text-gold uppercase tracking-wider">Preços por tamanho</p>
              <p className="font-display text-sm font-bold text-foreground">
                PP/Kids: <span className="text-gold">{brl(19.99)}</span> | Pequena: <span className="text-gold">{brl(24)}</span> | Grande: <span className="text-gold">{brl(27)}</span>
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DAILY_PASTAS.map((dp) => {
              const isToday = new Date().getDay() === dp.dayOfWeek;
              return (
                <div
                  key={dp.dayOfWeek}
                  className={`relative flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                    isToday
                      ? "border-gold bg-gold/15 shadow-gold ring-1 ring-gold"
                      : "border-border bg-secondary/40"
                  }`}
                >
                  {isToday ? (
                    <span className="absolute -top-2.5 right-4 rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-primary-foreground shadow">
                      HOJE ⭐
                    </span>
                  ) : null}
                  <div>
                    <div className="flex items-center justify-between border-b border-border/60 pb-2">
                      <span className="text-xs font-bold text-gold uppercase tracking-wider">{dp.dayName}</span>
                      <span className="text-2xl">{dp.emoji}</span>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-bold text-foreground">{dp.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{dp.desc}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-border/40 text-xs font-medium text-foreground/80">
                    <span className="text-gold font-bold">Massa:</span> {dp.pasta} • <span className="text-gold font-bold">Molho:</span> {dp.sauce}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <Section index="1" title="Tamanhos">
          <div className="grid gap-4 sm:grid-cols-3">
            {SIZES.map((s) => {
              const isUnavailable = isItemUnavailable([s.id, s.label], unavailableIngredients);
              return (
                <div
                  key={s.id}
                  className={`relative rounded-2xl border p-5 transition-colors ${
                    isUnavailable
                      ? "border-red-500/30 bg-red-950/20 opacity-70"
                      : "border-border bg-secondary/40"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      {s.badge ? (
                        <span className="inline-block mb-1.5 rounded-full bg-gradient-to-r from-red-600 to-amber-500 px-2.5 py-0.5 text-[10px] font-black uppercase text-white shadow-md">
                          {s.badge}
                        </span>
                      ) : null}
                      <p
                        className={`font-display text-lg font-bold uppercase ${
                          isUnavailable ? "line-through text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {s.label}
                      </p>
                    </div>
                    {isUnavailable ? (
                      <span className="rounded bg-red-600/80 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                        Esgotado
                      </span>
                    ) : null}
                  </div>
                  <p
                    className={`font-display text-3xl font-bold ${
                      isUnavailable ? "text-muted-foreground line-through" : "text-gold"
                    }`}
                  >
                    {brl(s.price)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    até {s.limit} ingredientes inclusos
                  </p>
                </div>
              );
            })}
          </div>
        </Section>

        <Section index="2" title="Tipos de massa">
          <div className="grid gap-3 sm:grid-cols-3">
            {PASTAS.map((p) => {
              const isUnavailable = isItemUnavailable(p.id, unavailableIngredients);
              return (
                <div
                  key={p.id}
                  className={`relative rounded-2xl border p-4 transition-colors ${
                    isUnavailable
                      ? "border-red-500/30 bg-red-950/20 opacity-70"
                      : "border-border bg-secondary/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p
                      className={`font-semibold ${
                        isUnavailable ? "line-through text-muted-foreground" : "text-foreground"
                      }`}
                    >
                      {p.id}
                    </p>
                    {isUnavailable ? (
                      <span className="rounded bg-red-600/80 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                        Esgotado
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </Section>

        <Section index="3" title="Molhos">
          <div className="grid gap-3 sm:grid-cols-2">
            {SAUCES.map((s) => {
              const isUnavailable = isItemUnavailable(s.id, unavailableIngredients);
              return (
                <div
                  key={s.id}
                  className={`relative rounded-2xl border p-4 transition-colors ${
                    isUnavailable
                      ? "border-red-500/30 bg-red-950/20 opacity-70"
                      : "border-border bg-secondary/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <p
                        className={`font-semibold ${
                          isUnavailable ? "line-through text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {s.id}
                      </p>
                      {s.badge ? (
                        <span className="rounded-full bg-gradient-to-r from-red-600 to-amber-500 px-2 py-0.5 text-[9px] font-extrabold uppercase text-white shadow">
                          {s.badge}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      {s.id === "Misturado" && MIXED_SAUCE_PRICE > 0 && (
                        <span className="rounded-md border border-gold/40 bg-gold/10 px-2 py-0.5 font-display text-xs font-bold text-gold">
                          + {brl(MIXED_SAUCE_PRICE)}
                        </span>
                      )}
                      {isUnavailable ? (
                        <span className="rounded bg-red-600/80 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                          Esgotado
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </Section>

        <Section index="4" title="Ingredientes">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {INGREDIENTS.map((i) => {
              const isUnavailable = isItemUnavailable(
                [i.id, i.id === "Azeitona comum" ? "Azeitona preta" : undefined],
                unavailableIngredients,
              );
              return (
                <div
                  key={i.id}
                  className={`relative flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                    isUnavailable
                      ? "border-red-500/30 bg-red-950/20 text-muted-foreground"
                      : "border-border bg-secondary/40 text-foreground"
                  }`}
                >
                  {i.emoji.startsWith("/") ? (
                    <img src={i.emoji} alt={i.id} className="size-5 object-contain" />
                  ) : (
                    <span className="text-lg">{i.emoji}</span>
                  )}
                  <span className="text-sm font-medium">{i.id}</span>
                  {isUnavailable ? (
                    <span className="ml-auto rounded bg-red-600/80 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                      Esgotado
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Section>

        <Section index="5" title="Adicional">
          <div className="flex items-center justify-between rounded-2xl border border-gold/40 bg-gold/8 px-5 py-4">
            <span className="font-semibold text-foreground">🍤 Camarão</span>
            <span className="font-display text-xl font-bold text-gold">
              + {brl(SHRIMP_PRICE)}
            </span>
          </div>
        </Section>

        <Section index="6" title="Refogado">
          <div className="grid gap-3 sm:grid-cols-2">
            {SAUTES.map((s) => {
              const isUnavailable = isItemUnavailable(s.id, unavailableIngredients);
              return (
                <div
                  key={s.id}
                  className={`relative rounded-2xl border p-4 transition-colors ${
                    isUnavailable
                      ? "border-red-500/30 bg-red-950/20 opacity-70"
                      : "border-border bg-secondary/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p
                      className={`font-semibold ${
                        isUnavailable ? "line-through text-muted-foreground" : "text-foreground"
                      }`}
                    >
                      {s.emoji} {s.id}
                    </p>
                    {isUnavailable ? (
                      <span className="rounded bg-red-600/80 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                        Esgotado
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </Section>

        <Section index="7" title="Finalização">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {FINISHINGS.map((f) => {
              const isUnavailable = isItemUnavailable(f.id, unavailableIngredients);
              return (
                <div
                  key={f.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors ${
                    isUnavailable
                      ? "border-red-500/30 bg-red-950/20 opacity-70"
                      : "border-border bg-secondary/40"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg shrink-0">{f.emoji}</span>
                    <span
                      className={`text-sm truncate ${
                        isUnavailable ? "line-through text-muted-foreground" : "text-foreground"
                      }`}
                    >
                      {f.id}
                    </span>
                    {f.badge ? (
                      <span className="rounded-full bg-gradient-to-r from-red-600 to-amber-500 px-1.5 py-0.5 text-[8px] font-black uppercase text-white shadow shrink-0">
                        {f.badge}
                      </span>
                    ) : null}
                  </div>
                  {isUnavailable ? (
                    <span className="rounded bg-red-600/80 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase shrink-0">
                      Esgotado
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Section>

        {/* SEÇÃO 8: BEBIDAS */}
        <Section index="8" title="Bebidas">
          <div className="space-y-4">
            {BEVERAGE_CATEGORIES.map((cat) => (
              <div
                key={cat.id}
                className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-2xl border border-border/80 bg-secondary/30 p-4"
              >
                <div className="h-20 w-full sm:w-24 overflow-hidden rounded-xl bg-muted shrink-0">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="flex-1 w-full">
                  <div className="flex justify-between items-baseline">
                    <h3 className="font-display font-bold text-foreground">{cat.name}</h3>
                    {cat.defaultPrice ? (
                      <span className="text-sm font-bold text-gold">{brl(cat.defaultPrice)}</span>
                    ) : null}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {cat.items.map((item) => {
                      const isUnavailable = isItemUnavailable(
                        [
                          item.id,
                          item.name,
                          `${cat.name} — ${item.name}`,
                          `${cat.name} - ${item.name}`,
                        ],
                        unavailableIngredients,
                      );
                      return (
                        <span
                          key={item.id}
                          className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                            isUnavailable
                              ? "border-red-500/40 bg-red-950/20 text-muted-foreground line-through"
                              : "border-border bg-secondary/80 text-foreground"
                          }`}
                        >
                          {item.name} {cat.items.length > 1 && `(${brl(item.price)})`}
                          {isUnavailable && (
                            <span className="ml-1 text-[10px] text-red-400 no-underline font-bold">
                              (Esgotado)
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* SEÇÃO 9: DOCES */}
        <Section index="9" title="Doces & Sobremesas">
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {DESSERT_ITEMS.map((item) => {
              if (item.hasFlavors && item.flavors) {
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-2xl border border-border bg-secondary/30 p-3.5"
                  >
                    {item.image ? (
                      <div className="size-14 overflow-hidden rounded-xl bg-muted shrink-0">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    ) : null}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-sm font-bold text-foreground">
                        {item.name}
                      </h3>
                      <p className="text-xs font-semibold text-gold">{brl(item.price)}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {item.flavors.map((f) => {
                          const key = `${item.id}_${f}`;
                          const isUnavailable = isItemUnavailable(
                            [key, `${item.name} — ${f}`, `${item.name} - ${f}`, f],
                            unavailableIngredients,
                          );
                          return (
                            <span
                              key={f}
                              className={`rounded-md border px-2 py-0.5 text-[11px] ${
                                isUnavailable
                                  ? "border-red-500/40 bg-red-950/20 text-muted-foreground line-through"
                                  : "border-border/60 bg-secondary/50 text-foreground"
                              }`}
                            >
                              {f} {isUnavailable && "(Esgotado)"}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              }

              const isUnavailable = isItemUnavailable(
                [item.id, item.name],
                unavailableIngredients,
              );
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 rounded-2xl border p-3.5 transition-colors ${
                    isUnavailable
                      ? "border-red-500/30 bg-red-950/20 opacity-70"
                      : "border-border bg-secondary/30"
                  }`}
                >
                  {item.image ? (
                    <div className="size-14 overflow-hidden rounded-xl bg-muted shrink-0">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  ) : null}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h3
                        className={`font-display text-sm font-bold ${
                          isUnavailable ? "line-through text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {item.name}
                      </h3>
                      {isUnavailable ? (
                        <span className="rounded bg-red-600/80 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                          Esgotado
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs font-semibold text-gold">{brl(item.price)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>

        <div className="pt-4 text-center">
          <Button asChild variant="gold" size="xl">
            <Link to="/montar">MONTE SUA MASSA</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}