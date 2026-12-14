import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Loader2, MessageCircle, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { OptionCard } from "@/components/order/OptionCard";
import { StepProgress } from "@/components/order/StepProgress";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  BASE_MIXABLE_SAUCES,
  BEVERAGE_CATEGORIES,
  brl,
  CREDIT_CARD_FEE,
  DELIVERY_FEE,
  DESSERT_ITEMS,
  FINISHINGS,
  getTodayDailyPasta,
  INGREDIENTS,
  LASAGNA_ITEMS,
  LASAGNA_PRICE,
  LASAGNA_WEIGHT_INFO,
  MIXED_SAUCE_PRICE,
  PASTAS,
  PAYMENT_METHODS,
  PaymentMethod,
  RESTAURANT_WHATSAPP,
  SAUCES,
  SAUTES,
  SHRIMP_PRICE,
  SIZES,
  sizeInfo,
  type SizeId,
  whatsappLink,
} from "@/lib/menu";
import {
  fetchUnavailableIngredients,
  getStoredUnavailableIngredients,
  isItemUnavailable,
  subscribeToStockRealtime,
} from "@/lib/stock";

export const Route = createFileRoute("/montar")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Monte sua massa — Sr e Sra Massas" },
      {
        name: "description",
        content:
          "Monte sua massa em poucos passos: tamanho, tipo de massa, molhos, ingredientes, camarão, refogado, finalização, bebidas e doces.",
      },
      { property: "og:title", content: "Monte sua massa — Sr e Sra Massas" },
      {
        property: "og:description",
        content: "Peça online sua massa personalizada no Sr e Sra Massas.",
      },
    ],
  }),
  component: Montar,
});

const STEP_LABELS = [
  "Tamanho",
  "Massa",
  "Molhos",
  "Ingredientes",
  "Camarão",
  "Refogado",
  "Finalização & Nome",
  "Bebidas",
  "Doces",
  "Seus dados & Pagamento",
  "Resumo",
];

type Customer = {
  name: string;
  phone: string;
  orderType: "retirada" | "entrega" | "local";
  address: string;
  number: string;
  complement: string;
  neighborhood: string;
  reference: string;
  notes: string;
};

type CartItem = {
  size: SizeId;
  pasta: string;
  sauces: string[];
  isMixedSauce?: boolean;
  ingredients: string[];
  isDailyPasta?: boolean;
  extraIngredientsFee?: number;
  shrimp: boolean;
  saute: string;
  finishing: string[];
  massaLabel: string;
  total: number;
};

function Montar() {
  const [step, setStep] = useState(0);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // Estado da massa atual
  const [size, setSize] = useState<SizeId | null>(null);
  const [pasta, setPasta] = useState<string | null>(null);
  const [sauceMode, setSauceMode] = useState<string | null>(null);
  const [sauces, setSauces] = useState<string[]>([]);
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [isDailyPasta, setIsDailyPasta] = useState(false);
  const [presetIngredients, setPresetIngredients] = useState<string[]>([]);
  const [shrimp, setShrimp] = useState(false);
  const [saute, setSaute] = useState<string | null>(null);
  const [finishing, setFinishing] = useState<string[]>([]);
  const [massaLabel, setMassaLabel] = useState("");

  // Estado de Lasanhas, Bebidas e Doces selecionados (item_id -> quantidade)
  const [lasagnaCounts, setLasagnaCounts] = useState<{ [key: string]: number }>({});
  const [beverageCounts, setBeverageCounts] = useState<{ [key: string]: number }>({});
  const [dessertCounts, setDessertCounts] = useState<{ [key: string]: number }>({});

  // Estado da forma de pagamento
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);

  // Ingredientes indisponíveis
  const [unavailableIngredients, setUnavailableIngredients] = useState<string[]>([]);

  const [customer, setCustomer] = useState<Customer>({
    name: "",
    phone: "",
    orderType: "retirada",
    address: "",
    number: "",
    complement: "",
    neighborhood: "",
    reference: "",
    notes: "",
  });

  const [submitting, setSubmitting] = useState(false);

  // Notificação flutuante com animação descendo/subindo (fade-in / fade-out)
  const [dailyNotice, setDailyNotice] = useState<{ text: string; isAdd: boolean; id: number } | null>(null);
  const [noticeExiting, setNoticeExiting] = useState(false);

  function showDailyNotice(text: string, isAdd: boolean) {
    setNoticeExiting(false);
    const id = Date.now();
    setDailyNotice({ text, isAdd, id });

    setTimeout(() => {
      setNoticeExiting(true);
      setTimeout(() => {
        setDailyNotice((curr) => (curr?.id === id ? null : curr));
      }, 400);
    }, 2400);
  }

  // Carrega e escuta estoque em tempo real
  useEffect(() => {
    setUnavailableIngredients(getStoredUnavailableIngredients());
    void fetchUnavailableIngredients().then((list) => {
      setUnavailableIngredients(list);
    });

    const unsubscribe = subscribeToStockRealtime("stock-realtime-montar", (list) => {
      setUnavailableIngredients(list);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const info = sizeInfo(size);
  const sizeLimit = info?.limit ?? 0;

  // Preço base do tamanho (Promocional na Massa do Dia: PP 19.99, Pequeno 24.00, Grande 27.00)
  const baseSizePrice = useMemo(() => {
    if (!size) return 0;
    if (isDailyPasta) {
      if (size === "kids") return 19.99;
      if (size === "pequeno") return 24.0;
      if (size === "grande") return 27.0;
    }
    return info?.price ?? 0;
  }, [size, isDailyPasta, info]);

  // Quantidade de ingredientes adicionais (R$ 1,00 cada)
  const extraIngredientsCount = useMemo(() => {
    if (isDailyPasta) return 0;
    return Math.max(0, ingredients.length - sizeLimit);
  }, [isDailyPasta, ingredients, sizeLimit]);

  const extraIngredientsFee = extraIngredientsCount * 1.0;
  const isMixedSauce = sauceMode === "Misturado";
  const mixedSauceFee = isMixedSauce ? MIXED_SAUCE_PRICE : 0;
  const currentTotal = baseSizePrice + extraIngredientsFee + (shrimp ? SHRIMP_PRICE : 0) + mixedSauceFee;

  const cartTotal = cartItems.reduce((acc, item) => acc + item.total, 0);

  // Calcula total de bebidas
  const beveragesTotal = useMemo(() => {
    let sum = 0;
    for (const cat of BEVERAGE_CATEGORIES) {
      for (const item of cat.items) {
        const count = beverageCounts[item.id] || 0;
        if (count > 0) sum += item.price * count;
      }
    }
    return sum;
  }, [beverageCounts]);

  // Calcula total de doces
  const dessertsTotal = useMemo(() => {
    let sum = 0;
    for (const item of DESSERT_ITEMS) {
      if (item.hasFlavors && item.flavors) {
        for (const f of item.flavors) {
          const count = dessertCounts[`${item.id}_${f}`] || 0;
          if (count > 0) sum += item.price * count;
        }
      } else {
        const count = dessertCounts[item.id] || 0;
        if (count > 0) sum += item.price * count;
      }
    }
    return sum;
  }, [dessertCounts]);

  // Calcula quantidade e total de lasanhas
  const lasagnaTotalCount = useMemo(
    () => Object.values(lasagnaCounts).reduce((acc, qty) => acc + qty, 0),
    [lasagnaCounts],
  );

  const lasagnasTotal = useMemo(() => {
    let sum = 0;
    for (const item of LASAGNA_ITEMS) {
      const count = lasagnaCounts[item.id] || 0;
      if (count > 0) sum += item.price * count;
    }
    return sum;
  }, [lasagnaCounts]);

  const deliveryFee = customer.orderType === "entrega" ? DELIVERY_FEE : 0;
  const creditCardFee = paymentMethod === "cartao_credito" ? CREDIT_CARD_FEE : 0;
  const isBuildingItem = size !== null;
  const finalTotal =
    cartTotal +
    (isBuildingItem ? currentTotal : 0) +
    lasagnasTotal +
    beveragesTotal +
    dessertsTotal +
    deliveryFee +
    creditCardFee;

  const canAdvance = useMemo(() => {
    switch (step) {
      case 0:
        return (
          (!!size &&
            !isItemUnavailable([size, SIZES.find((s) => s.id === size)?.label], unavailableIngredients)) ||
          (!size && (lasagnaTotalCount > 0 || cartItems.length > 0))
        );
      case 1:
        return !!pasta && !isItemUnavailable(pasta, unavailableIngredients);
      case 2:
        if (sauceMode === "Misturado") {
          return (
            sauces.length === 2 &&
            !sauces.some((s) => isItemUnavailable(s, unavailableIngredients))
          );
        }
        return (
          !!sauceMode &&
          sauces.length === 1 &&
          !isItemUnavailable(sauceMode, unavailableIngredients)
        );
      case 3:
        return ingredients.length > 0;
      case 5:
        return !!saute && !isItemUnavailable(saute, unavailableIngredients);
      case 6:
        return massaLabel.trim().length >= 1;
      case 7: // Bebidas (opcional)
        return true;
      case 8: // Doces (opcional)
        return true;
      case 9: // Seus dados & Pagamento
        return (
          customer.name.trim().length >= 2 &&
          (customer.orderType !== "entrega" ||
            (customer.address.trim() !== "" && customer.neighborhood.trim() !== "")) &&
          !!paymentMethod
        );
      default:
        return true;
    }
  }, [step, size, pasta, sauceMode, sauces, ingredients, saute, massaLabel, customer, paymentMethod, unavailableIngredients, lasagnaTotalCount, cartItems.length]);

  function toggleIngredient(id: string) {
    if (isItemUnavailable([id, id === "Azeitona comum" ? "Azeitona preta" : undefined], unavailableIngredients)) {
      toast.error("⚠️ Ingrediente esgotado", {
        description: `${id} está temporariamente indisponível hoje.`,
      });
      return;
    }
    if (isDailyPasta) {
      toast.info("🔒 Ingredientes fixos", {
        description: "Os ingredientes da Massa do Dia são fixos e não podem ser alterados nem adicionados.",
      });
      return;
    }
    setIngredients((prev) => {
      if (prev.includes(id)) return prev.filter((i) => i !== id);

      const willBeCount = prev.length + 1;
      if (sizeLimit > 0 && willBeCount > sizeLimit) {
        toast.info("Ingrediente adicional (+ R$ 1,00)", {
          description: `${id} ultrapassa os ${sizeLimit} inclusos no tamanho selecionado.`,
        });
      }
      return [...prev, id];
    });
  }

  function updateBeverageCount(itemId: string, delta: number) {
    let itemAliases: string[] = [itemId];
    for (const cat of BEVERAGE_CATEGORIES) {
      const found = cat.items.find((i) => i.id === itemId);
      if (found) {
        itemAliases = [
          found.id,
          found.name,
          `${cat.name} — ${found.name}`,
          `${cat.name} - ${found.name}`,
        ];
        break;
      }
    }

    if (delta > 0 && isItemUnavailable(itemAliases, unavailableIngredients)) {
      toast.error("⚠️ Bebida esgotada", {
        description: "Esta bebida está temporariamente indisponível.",
      });
      return;
    }
    setBeverageCounts((prev) => {
      const current = prev[itemId] || 0;
      const nextVal = Math.max(0, current + delta);
      if (nextVal === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextVal };
    });
  }

  function updateLasagnaCount(itemId: string, delta: number) {
    const found = LASAGNA_ITEMS.find((l) => l.id === itemId);
    const aliases = found ? [found.id, found.name] : [itemId];
    if (delta > 0 && isItemUnavailable(aliases, unavailableIngredients)) {
      toast.error("⚠️ Lasanha esgotada", {
        description: "Este sabor de lasanha está temporariamente indisponível.",
      });
      return;
    }
    setLasagnaCounts((prev) => {
      const current = prev[itemId] || 0;
      const nextVal = Math.max(0, current + delta);
      if (nextVal === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextVal };
    });
  }

  function updateDessertCount(key: string, delta: number) {
    if (delta > 0 && isItemUnavailable(key, unavailableIngredients)) {
      toast.error("⚠️ Doce esgotado", {
        description: "Este doce está temporariamente indisponível.",
      });
      return;
    }
    setDessertCounts((prev) => {
      const current = prev[key] || 0;
      const nextVal = Math.max(0, current + delta);
      if (nextVal === 0) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      return { ...prev, [key]: nextVal };
    });
  }

  function next() {
    if (!canAdvance) {
      if (
        step === 0 &&
        !canAdvance
      ) {
        toast.error("Escolha o tamanho ou uma lasanha", {
          description: "Selecione um tamanho de massa disponível ou adicione uma lasanha para continuar.",
        });
        return;
      }
      if (step === 1 && (!pasta || isItemUnavailable(pasta, unavailableIngredients))) {
        toast.error("Escolha a massa", { description: "Selecione o tipo de massa para continuar." });
        return;
      }
      if (step === 2) {
        if (sauceMode === "Misturado" && sauces.length < 2) {
          toast.error("Selecione 2 molhos", {
            description: "Por favor, escolha exatamente 2 molhos para a opção misturada.",
          });
          return;
        }
        toast.error("Escolha o molho", { description: "Selecione como deseja o molho para continuar." });
        return;
      }
      if (step === 3 && ingredients.length === 0) {
        toast.error("Escolha os ingredientes", { description: "Selecione ao menos 1 ingrediente para continuar." });
        return;
      }
      if (step === 5 && (!saute || isItemUnavailable(saute, unavailableIngredients))) {
        toast.error("Escolha o refogado", { description: "Selecione como refogar sua massa para continuar." });
        return;
      }
      if (step === 6 && !massaLabel.trim()) {
        toast.error("Identificação obrigatória", {
          description: "Por favor, informe para quem é essa massa.",
        });
        return;
      }
      if (step === 9) {
        if (customer.name.trim().length < 2) {
          toast.error("Informe seu nome", {
            description: "Por favor, preencha o seu nome (pelo menos 2 caracteres).",
          });
          return;
        }
        if (customer.orderType === "entrega") {
          if (!customer.address.trim()) {
            toast.error("Endereço de entrega obrigatório", {
              description: "Por favor, preencha o nome da rua/avenida para a entrega.",
            });
            return;
          }
          if (!customer.neighborhood.trim()) {
            toast.error("Bairro de entrega obrigatório", {
              description: "Por favor, preencha o bairro para a entrega.",
            });
            return;
          }
        }
        if (!paymentMethod) {
          toast.error("Forma de pagamento obrigatória", {
            description: "Por favor, selecione como deseja realizar o pagamento.",
          });
          return;
        }
      }
      toast.error("Preencha os campos obrigatórios para continuar");
      return;
    }
    if (step === 0 && !size && (lasagnaTotalCount > 0 || cartItems.length > 0)) {
      setStep(7);
      return;
    }
    setStep((s) => Math.min(s + 1, STEP_LABELS.length - 1));
  }

  function addToCartAndAddAnother() {
    const isSauceValid =
      sauceMode === "Misturado" ? sauces.length === 2 : !!sauceMode && sauces.length === 1;
    if (!size || !pasta || !isSauceValid || !saute || !massaLabel.trim()) {
      toast.error("Termine de montar a massa atual antes de adicionar outra.", {
        description: "Certifique-se de escolher o molho e preencher o nome de quem vai comer essa massa.",
      });
      return;
    }
    const formattedSauce =
      sauceMode === "Misturado" ? `Misturado (${sauces.join(" + ")})` : sauces[0] || sauceMode || "";
    setCartItems((prev) => [
      ...prev,
      {
        size,
        pasta,
        sauces: [formattedSauce],
        isMixedSauce: sauceMode === "Misturado",
        ingredients,
        isDailyPasta,
        extraIngredientsFee,
        shrimp,
        saute,
        finishing,
        massaLabel: massaLabel.trim(),
        total: currentTotal,
      },
    ]);
    setSize(null);
    setPasta(null);
    setSauceMode(null);
    setSauces([]);
    setIngredients([]);
    setIsDailyPasta(false);
    setPresetIngredients([]);
    setShrimp(false);
    setSaute(null);
    setFinishing([]);
    setMassaLabel("");
    setStep(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast.success("Massa adicionada! Monte a próxima.");
  }

  async function submitOrder() {
    const isSauceValid =
      sauceMode === "Misturado" ? sauces.length === 2 : !!sauceMode && sauces.length === 1;
    const hasCurrentItem = size && pasta && isSauceValid && saute && massaLabel.trim();

    // Prepara lista de lasanhas selecionadas
    const lasagnaList: {
      id: string;
      name: string;
      desc: string;
      sauce: string;
      ingredients: string[];
      price: number;
      weightInfo: string;
      count: number;
      total: number;
    }[] = [];
    for (const item of LASAGNA_ITEMS) {
      const count = lasagnaCounts[item.id] || 0;
      if (count > 0) {
        lasagnaList.push({
          ...item,
          count,
          total: item.price * count,
        });
      }
    }

    if (size !== null && !hasCurrentItem) {
      toast.error("Termine de montar a massa atual ou remova-a na etapa Tamanho.");
      return;
    }

    if (cartItems.length === 0 && !hasCurrentItem && lasagnaList.length === 0) {
      toast.error("Nenhuma massa ou lasanha configurada");
      return;
    }

    setSubmitting(true);

    const allItems: CartItem[] = [...cartItems];
    if (hasCurrentItem) {
      const formattedSauce =
        sauceMode === "Misturado" ? `Misturado (${sauces.join(" + ")})` : sauces[0] || sauceMode || "";
      allItems.push({
        size,
        pasta,
        sauces: [formattedSauce],
        isMixedSauce: sauceMode === "Misturado",
        ingredients,
        isDailyPasta,
        extraIngredientsFee,
        shrimp,
        saute,
        finishing,
        massaLabel: massaLabel.trim(),
        total: currentTotal,
      });
    }

    // Prepara lista de bebidas para texto
    const beverageList: { name: string; count: number; total: number }[] = [];
    for (const cat of BEVERAGE_CATEGORIES) {
      for (const item of cat.items) {
        const count = beverageCounts[item.id] || 0;
        if (count > 0) {
          const fullName =
            cat.name === item.name || cat.items.length === 1
              ? item.name
              : `${cat.name} — ${item.name}`;
          beverageList.push({ name: fullName, count, total: item.price * count });
        }
      }
    }

    // Prepara lista de doces para texto
    const dessertList: { name: string; count: number; total: number }[] = [];
    for (const item of DESSERT_ITEMS) {
      if (item.hasFlavors && item.flavors) {
        for (const f of item.flavors) {
          const count = dessertCounts[`${item.id}_${f}`] || 0;
          if (count > 0) {
            dessertList.push({
              name: `${item.name} — ${f}`,
              count,
              total: item.price * count,
            });
          }
        }
      } else {
        const count = dessertCounts[item.id] || 0;
        if (count > 0) {
          dessertList.push({ name: item.name, count, total: item.price * count });
        }
      }
    }

    const orderNumbers: number[] = [];
    const paymentLabel =
      PAYMENT_METHODS.find((p) => p.id === paymentMethod)?.label ?? "A combinar";

    // Envia cada massa para a tabela do Supabase
    for (let i = 0; i < allItems.length; i++) {
      const item = allItems[i];
      if (!item) continue;
      const extraNotesParts: string[] = [];
      extraNotesParts.push(`[Para: ${item.massaLabel}]`);
      if (paymentMethod) {
        const isCreditWithFee = paymentMethod === "cartao_credito" && CREDIT_CARD_FEE > 0;
        extraNotesParts.push(
          `[Pagamento: ${paymentLabel}${isCreditWithFee ? ` (+ ${brl(CREDIT_CARD_FEE)} taxa da maquininha)` : ""}]`,
        );
      }
      if (i === 0) {
        if (beverageList.length > 0) {
          extraNotesParts.push(
            `[Bebidas: ${beverageList.map((b) => `${b.count}x ${b.name}`).join(", ")}]`,
          );
        }
        if (dessertList.length > 0) {
          extraNotesParts.push(
            `[Doces: ${dessertList.map((d) => `${d.count}x ${d.name}`).join(", ")}]`,
          );
        }
      }
      if (customer.notes) extraNotesParts.push(customer.notes);

      try {
        const { data, error } = await supabase.rpc("create_order", {
          p_customer_name: customer.name,
          p_phone: customer.phone,
          p_order_type: customer.orderType,
          p_address: customer.address,
          p_number: customer.number,
          p_complement: customer.complement,
          p_neighborhood: customer.neighborhood,
          p_reference: customer.reference,
          p_size: item.size,
          p_pasta_type: item.pasta,
          p_sauce: item.sauces.join(" + "),
          p_ingredients: item.ingredients,
          p_shrimp: item.shrimp,
          p_saute_type: item.saute,
          p_finishing: item.finishing,
          p_notes: extraNotesParts.join(" "),
        });

        if (!error) {
          const row = (data as { order_number: number }[] | null)?.[0] ?? null;
          if (row) orderNumbers.push(row.order_number);
        }
      } catch (err) {
        console.error("Erro ao criar pedido no Supabase:", err);
      }
    }

    // Envia cada lasanha para a tabela do Supabase
    let isFirstLasagnaRow = allItems.length === 0;
    for (const lItem of lasagnaList) {
      for (let q = 0; q < lItem.count; q++) {
        const lasagnaNotesParts: string[] = [];
        lasagnaNotesParts.push(`[Para: ${customer.name.trim()}]`);
        lasagnaNotesParts.push(`[Lasanha ${lItem.weightInfo}]`);
        if (paymentMethod) {
          const isCreditWithFee = paymentMethod === "cartao_credito" && CREDIT_CARD_FEE > 0;
          lasagnaNotesParts.push(
            `[Pagamento: ${paymentLabel}${isCreditWithFee ? ` (+ ${brl(CREDIT_CARD_FEE)} taxa da maquininha)` : ""}]`,
          );
        }
        if (isFirstLasagnaRow) {
          if (beverageList.length > 0) {
            lasagnaNotesParts.push(
              `[Bebidas: ${beverageList.map((b) => `${b.count}x ${b.name}`).join(", ")}]`,
            );
          }
          if (dessertList.length > 0) {
            lasagnaNotesParts.push(
              `[Doces: ${dessertList.map((d) => `${d.count}x ${d.name}`).join(", ")}]`,
            );
          }
        }
        if (customer.notes) lasagnaNotesParts.push(customer.notes);
        isFirstLasagnaRow = false;

        try {
          const insertPayload = {
            customer_name: customer.name.trim(),
            phone: customer.phone.trim(),
            order_type: customer.orderType,
            address: customer.address.trim() || null,
            number: customer.number.trim() || null,
            complement: customer.complement.trim() || null,
            neighborhood: customer.neighborhood.trim() || null,
            reference: customer.reference.trim() || null,
            size: "800g",
            base_price: lItem.price,
            pasta_type: lItem.name,
            sauce: lItem.sauce,
            ingredients: lItem.ingredients,
            shrimp: false,
            shrimp_price: 0,
            saute_type: "Forno",
            finishing: [] as string[],
            notes: lasagnaNotesParts.join(" "),
            total: lItem.price,
          };

          const res1 = await supabase
            .from("orders")
            .insert(insertPayload)
            .select("order_number")
            .maybeSingle();

          if (res1.error) {
            // Fallback caso o banco possua restrição no campo size
            const res2 = await supabase
              .from("orders")
              .insert({ ...insertPayload, size: "Grande" })
              .select("order_number")
              .maybeSingle();
            if (!res2.error && res2.data?.order_number) {
              orderNumbers.push(res2.data.order_number);
            }
          } else if (res1.data?.order_number) {
            orderNumbers.push(res1.data.order_number);
          }
        } catch (err) {
          console.error("Erro ao criar pedido de lasanha no Supabase:", err);
        }
      }
    }

    setSubmitting(false);

    // Formatação elegante da mensagem do WhatsApp conforme solicitado
    const massasText =
      allItems.length > 0
        ? allItems
            .map((item, idx) => {
              const extraCount = item.extraIngredientsFee ? Math.round(item.extraIngredientsFee / 1.0) : 0;
              return [
                `*Massa ${idx + 1} — ${item.massaLabel}*${item.isDailyPasta ? " (Massa do Dia 🍝)" : ""}`,
                `• Tamanho: ${sizeInfo(item.size)?.label}`,
                `• Massa: ${item.pasta}`,
                `• Molhos: ${item.sauces.join(", ")}`,
                `• Adicionais: ${item.ingredients.length ? item.ingredients.join(", ") : "Nenhum"}`,
                extraCount > 0 ? `• Ingredientes Extras: ${extraCount} (+ ${brl(item.extraIngredientsFee!)})` : null,
                item.shrimp ? `• Camarão: Sim (+ ${brl(SHRIMP_PRICE)})` : null,
                `• Refogado: ${item.saute}`,
                `• Finalização: ${item.finishing.length ? item.finishing.join(", ") : "Nenhuma"}`,
                `• Valor: ${brl(item.total)}`,
              ]
                .filter(Boolean)
                .join("\n");
            })
            .join("\n\n")
        : null;

    const lasagnasText =
      lasagnaList.length > 0
        ? `*🧀 LASANHAS (${LASAGNA_WEIGHT_INFO})*\n` +
          lasagnaList
            .map((l) => `• ${l.count}x ${l.name} — ${brl(l.total)}\n  _${l.desc}_`)
            .join("\n")
        : null;

    const beveragesText =
      beverageList.length > 0
        ? `*🥤 BEBIDAS*\n` +
          beverageList.map((b) => `• ${b.count}x ${b.name} — ${brl(b.total)}`).join("\n")
        : null;

    const dessertsText =
      dessertList.length > 0
        ? `*🍫 DOCES*\n` +
          dessertList.map((d) => `• ${d.count}x ${d.name} — ${brl(d.total)}`).join("\n")
        : null;

    const waMessageParts = [
      `*🍝 NOVO PEDIDO* — Sr e Sra Massas`,
      orderNumbers.length > 0 ? `(Painel: #${orderNumbers.join(", #")})` : null,
      ``,
      `*Cliente:* ${customer.name}`,
      customer.orderType === "entrega"
        ? `*Entrega:* ${customer.address}${customer.number ? `, ${customer.number}` : ""}${customer.complement ? ` - ${customer.complement}` : ""}${customer.neighborhood ? ` - ${customer.neighborhood}` : ""}`
        : customer.orderType === "retirada"
          ? "*Retirada no restaurante*"
          : "*Comer no local*",
      customer.phone ? `*Telefone:* ${customer.phone}` : null,
      customer.notes ? `*Obs. Gerais:* ${customer.notes}` : null,
      massasText ? `\n${massasText}` : null,
      lasagnasText ? `\n${lasagnasText}` : null,
      beveragesText ? `\n${beveragesText}` : null,
      dessertsText ? `\n${dessertsText}` : null,
      ``,
      `*💳 FORMA DE PAGAMENTO*`,
      `${paymentLabel}`,
      paymentMethod === "cartao_credito" && CREDIT_CARD_FEE > 0 ? `• Taxa maquininha (Crédito): ${brl(CREDIT_CARD_FEE)}` : null,
      ``,
      customer.orderType === "entrega" ? `*🛵 Taxa de entrega:* ${brl(DELIVERY_FEE)}` : null,
      `*💰 TOTAL DO PEDIDO: ${brl(finalTotal)}*`,
    ].filter((line) => line !== null);

    const link = whatsappLink(RESTAURANT_WHATSAPP, waMessageParts.join("\n"));
    window.location.href = link;
  }

  const todayDailyPasta = getTodayDailyPasta();
  const isSundayDailyPasta = isDailyPasta && todayDailyPasta?.dayOfWeek === 0;
  const isFixedSauceDailyPasta = isDailyPasta && !isSundayDailyPasta;

  return (
    <div className="min-h-screen bg-background pb-28 relative">
      {dailyNotice && (
        <div
          key={dailyNotice.id}
          className={cn(
            "fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 rounded-full px-5 py-2.5 text-xs font-bold text-white shadow-2xl backdrop-blur-xl border border-gold/70 bg-gradient-to-r from-gold/30 via-black/90 to-gold/30 transition-all",
            noticeExiting ? "animate-notice-out" : "animate-notice-in"
          )}
        >
          <span className="text-base">{dailyNotice.isAdd ? "🍝" : "🔄"}</span>
          <span className="tracking-wide">{dailyNotice.text}</span>
        </div>
      )}
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {todayDailyPasta ? (
          <div className="mb-6 rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/15 via-gold/5 to-background p-4 shadow-md sm:p-5 transition-all duration-300">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-black uppercase text-primary-foreground shadow">
                  {todayDailyPasta.emoji} MASSA DO DIA — {todayDailyPasta.dayName}
                </span>
                <h3 className="mt-1.5 font-display text-lg font-bold text-foreground">
                  {todayDailyPasta.title}
                </h3>
                <p className="text-xs text-muted-foreground">{todayDailyPasta.desc}</p>
              </div>
              <Button
                type="button"
                variant="gold"
                size="sm"
                className="shrink-0 font-bold shadow-gold transition-transform hover:scale-105 active:scale-95"
                onClick={() => {
                  setIsDailyPasta(true);
                  setPresetIngredients(todayDailyPasta.ingredients);
                  if (
                    !size ||
                    isItemUnavailable(
                      [size, SIZES.find((s) => s.id === size)?.label],
                      unavailableIngredients,
                    )
                  ) {
                    const firstAvailableSize = SIZES.find(
                      (s) => !isItemUnavailable([s.id, s.label], unavailableIngredients),
                    )?.id;
                    if (firstAvailableSize) setSize(firstAvailableSize);
                  }
                  if (PASTAS.some((p) => p.id === todayDailyPasta.pasta)) {
                    setPasta(todayDailyPasta.pasta);
                  }
                  if (todayDailyPasta.sauce === "Misturado") {
                    setSauceMode("Misturado");
                    setSauces(["Molho Branco", "Bolonhesa"]);
                  } else if (SAUCES.some((s) => s.id === todayDailyPasta.sauce)) {
                    setSauceMode(todayDailyPasta.sauce);
                    setSauces([todayDailyPasta.sauce]);
                  }
                  setIngredients(todayDailyPasta.ingredients);
                  showDailyNotice("Massa do Dia selecionada", true);
                }}
              >
                MONTAR MASSA DO DIA
              </Button>
            </div>
          </div>
        ) : (
          <div className="mb-6 rounded-2xl border border-border bg-secondary/30 p-4 text-center">
            <p className="text-xs font-semibold text-muted-foreground">
              📅 Segunda-feira: Restaurante Fechado • Confira as Massas do Dia de Terça a Domingo no Cardápio!
            </p>
          </div>
        )}

        {isDailyPasta ? (
          <div className="animate-slide-down animate-glow-pulse mb-6 rounded-2xl border border-gold/50 bg-gradient-to-r from-gold/20 via-gold/10 to-background p-4 shadow-lg backdrop-blur-md transition-all duration-300">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/20 text-2xl shadow-inner border border-gold/30">
                  {todayDailyPasta?.emoji ?? "🍝"}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-black uppercase text-primary-foreground shadow">
                      ✨ MASSA DO DIA ATIVA
                    </span>
                    <span className="text-xs font-bold text-gold">
                      {todayDailyPasta?.title}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Preços promocionais: PP <span className="font-bold text-foreground">R$ 19,99</span> | Pequena <span className="font-bold text-foreground">R$ 24,00</span> | Grande <span className="font-bold text-foreground">R$ 27,00</span>
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="shrink-0 text-xs font-semibold text-muted-foreground transition-colors hover:bg-gold/15 hover:text-gold"
                onClick={() => {
                  setIsDailyPasta(false);
                  setPresetIngredients([]);
                  showDailyNotice("Massa do Dia removida", false);
                }}
              >
                Trocar para Massa Tradicional 🔄
              </Button>
            </div>
          </div>
        ) : null}

        <StepProgress
          steps={STEP_LABELS}
          current={step}
          onSelect={(idx) => {
            if (!size && (lasagnaTotalCount > 0 || cartItems.length > 0) && idx >= 1 && idx <= 6) {
              setStep(0);
              return;
            }
            setStep(idx);
          }}
        />

        <div key={step} className="animate-rise mt-8">
          {/* ETAPA 0: TAMANHO */}
          {step === 0 ? (
            <StepShell
              title="Escolha o tamanho"
              subtitle={
                isDailyPasta
                  ? "Preços promocionais especiais da Massa do Dia! (Ingredientes e molhos fixos)"
                  : "O tamanho define quantos ingredientes você leva sem custo (extras + R$ 1,00)."
              }
            >
              <div className="grid gap-4 sm:grid-cols-3">
                {SIZES.map((s) => {
                  const isUnavailable = isItemUnavailable([s.id, s.label], unavailableIngredients);
                  const displayPrice = isDailyPasta
                    ? s.id === "kids"
                      ? 19.99
                      : s.id === "pequeno"
                        ? 24.0
                        : 27.0
                    : s.price;
                  const displayDesc = isDailyPasta
                    ? "Porção especial da Massa do Dia (receita original)"
                    : (s.desc || `Até ${s.limit} adicionais inclusos (extras + R$ 1,00)`);

                  return (
                    <div key={s.id} className="relative">
                      <OptionCard
                        title={s.label.toUpperCase()}
                        description={displayDesc}
                        price={brl(displayPrice)}
                        selected={size === s.id}
                        disabled={isUnavailable}
                        badge={isDailyPasta ? "PROMO DIA!" : s.badge}
                        onClick={() => {
                          if (isUnavailable) {
                            toast.error("Tamanho indisponível", {
                              description: `${s.label} está temporariamente esgotado.`,
                            });
                            return;
                          }
                          setSize(s.id);
                        }}
                      />
                      {isUnavailable ? (
                        <span className="absolute -top-1.5 -right-1.5 rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white shadow z-10">
                          Esgotado
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {size !== null && lasagnaTotalCount > 0 ? (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSize(null);
                      setIsDailyPasta(false);
                    }}
                    className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-gold hover:underline"
                  >
                    Remover massa personalizada (pedir só Lasanha)
                  </button>
                </div>
              ) : null}

              {/* NOVIDADE: LASANHAS 800G */}
              <div className="mt-8 rounded-2xl border border-gold/40 bg-gradient-to-br from-gold/12 via-gold/5 to-background p-4 sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="inline-block rounded-full bg-gradient-to-r from-red-600 to-amber-500 px-2.5 py-0.5 text-[10px] font-black uppercase text-white shadow">
                      🔥 NOVIDADE! AGORA TEMOS LASANHA
                    </span>
                    <h2 className="mt-1.5 font-display text-lg font-bold text-foreground sm:text-xl">
                      🧀 Lasanhas Artesanais — {LASAGNA_WEIGHT_INFO}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Você pode pedir só lasanha ou adicionar junto com sua massa!
                    </p>
                  </div>
                  <div className="rounded-xl border border-gold/40 bg-background/80 px-3.5 py-2 text-left sm:text-right shrink-0">
                    <p className="text-[10px] font-bold text-gold uppercase tracking-wider">Valor único</p>
                    <p className="font-display text-lg font-bold text-gold">{brl(LASAGNA_PRICE)}</p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {LASAGNA_ITEMS.map((item) => {
                    const count = lasagnaCounts[item.id] || 0;
                    const isUnavailable = isItemUnavailable([item.id, item.name], unavailableIngredients);
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 transition-colors ${
                          isUnavailable
                            ? "border-red-500/30 bg-red-950/20 opacity-60"
                            : count > 0
                              ? "border-gold/70 bg-gold/10"
                              : "border-border/70 bg-secondary/40"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={`font-display text-sm font-bold ${
                                isUnavailable ? "line-through text-muted-foreground" : "text-foreground"
                              }`}
                            >
                              {item.name}
                            </p>
                            {isUnavailable ? (
                              <span className="rounded-full bg-red-600/90 px-2 py-0.5 text-[9px] font-bold text-white shadow shrink-0">
                                Esgotado
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1.5 text-[11px] text-muted-foreground leading-relaxed">
                            {item.desc}
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-border/40 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-gold">{brl(item.price)}</p>
                            <p className="text-[10px] text-muted-foreground">800g • até 2 pessoas</p>
                          </div>
                          {!isUnavailable ? (
                            <div className="flex items-center gap-2">
                              {count > 0 ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => updateLasagnaCount(item.id, -1)}
                                    className="flex size-7 items-center justify-center rounded-lg bg-secondary text-foreground hover:bg-gold/20"
                                  >
                                    <Minus className="size-3.5" />
                                  </button>
                                  <span className="w-5 text-center font-display text-sm font-bold text-gold">
                                    {count}
                                  </span>
                                </>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => updateLasagnaCount(item.id, 1)}
                                className="flex size-7 items-center justify-center rounded-lg bg-gold text-background font-bold hover:bg-gold/90 transition-transform active:scale-95"
                              >
                                <Plus className="size-3.5" />
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {lasagnaTotalCount > 0 && !size ? (
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-gold/40 bg-gold/10 px-4 py-3">
                    <p className="text-xs font-semibold text-foreground">
                      ✅ {lasagnaTotalCount} {lasagnaTotalCount === 1 ? "lasanha selecionada" : "lasanhas selecionadas"} ({brl(lasagnasTotal)})
                    </p>
                    <Button
                      type="button"
                      variant="gold"
                      size="sm"
                      onClick={() => setStep(7)}
                    >
                      Ir para Bebidas e Dados <ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                ) : null}
              </div>
            </StepShell>
          ) : null}

          {/* ETAPA 1: MASSA */}
          {step === 1 ? (
            <StepShell title="Escolha sua massa" subtitle="Uma opção por prato.">
              <div className="grid gap-3 sm:grid-cols-3">
                {PASTAS.map((p) => {
                  const isUnavailable = isItemUnavailable(p.id, unavailableIngredients);
                  return (
                    <div key={p.id} className="relative">
                      <OptionCard
                        title={p.id}
                        description={p.desc}
                        selected={pasta === p.id}
                        disabled={isUnavailable}
                        onClick={() => {
                          if (isUnavailable) {
                            toast.error("Massa indisponível", {
                              description: `${p.id} está temporariamente esgotada.`,
                            });
                            return;
                          }
                          setPasta(p.id);
                        }}
                      />
                      {isUnavailable ? (
                        <span className="absolute -top-1.5 -right-1.5 rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white shadow z-10">
                          Esgotado
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </StepShell>
          ) : null}

          {/* ETAPA 2: MOLHO */}
          {step === 2 ? (
            <StepShell
              title="Escolha o molho da sua massa"
              subtitle={
                isFixedSauceDailyPasta
                  ? "O molho da Massa do Dia de hoje é fixo pela receita original."
                  : isSundayDailyPasta
                    ? "Massa de Domingo: O molho é à sua escolha! Selecione a opção desejada."
                    : "Escolha um molho tradicional ou combine exatamente 2 molhos especiais no misturado."
              }
              badge={
                isFixedSauceDailyPasta
                  ? `Molho Fixo 🔒 (${sauceMode === "Misturado" ? `Misturado: ${sauces.join(" + ")}` : sauceMode})`
                  : sauceMode === "Misturado"
                    ? `${sauces.length} / 2 molhos selecionados`
                    : sauceMode
                      ? sauceMode
                      : "Escolha uma opção"
              }
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {SAUCES.map((s) => {
                  const isUnavailable = isItemUnavailable(s.id, unavailableIngredients);
                  const isSelected = sauceMode === s.id;
                  const isMisturadoOption = s.id === "Misturado";
                  return (
                    <div key={s.id} className="relative">
                      <OptionCard
                        title={s.id}
                        description={s.desc}
                        {...(isMisturadoOption && MIXED_SAUCE_PRICE > 0 ? { price: `+ ${brl(MIXED_SAUCE_PRICE)}` } : {})}
                        selected={isSelected}
                        disabled={isUnavailable}
                        badge={s.badge}
                        onClick={() => {
                          if (isFixedSauceDailyPasta && s.id !== sauceMode) {
                            toast.info("🔒 Molho fixo", {
                              description: "O molho da Massa do Dia de hoje é fixo. (Apenas na Massa de Domingo o molho é à escolha).",
                            });
                            return;
                          }
                          if (isUnavailable) {
                            toast.error("Molho indisponível", {
                              description: `${s.id} está temporariamente esgotado.`,
                            });
                            return;
                          }
                          if (isMisturadoOption) {
                            setSauceMode("Misturado");
                            setSauces((prev) => {
                              const valid = prev.filter((p) =>
                                BASE_MIXABLE_SAUCES.some(
                                  (b) => b.id === p && !isItemUnavailable(b.id, unavailableIngredients),
                                ),
                              );
                              return valid.length === 2 ? valid : [];
                            });
                          } else {
                            setSauceMode(s.id);
                            setSauces([s.id]);
                          }
                        }}
                      />
                      {isUnavailable ? (
                        <span className="absolute -top-1.5 -right-1.5 rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white shadow z-10">
                          Esgotado
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {sauceMode === "Misturado" ? (
                <div className="animate-rise mt-5 rounded-2xl border border-gold/40 bg-gold/5 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/20 pb-3">
                    <div>
                      <p className="font-display text-sm font-bold text-gold uppercase tracking-wider">
                        🥣 Selecione os 2 molhos para misturar
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {isFixedSauceDailyPasta
                          ? "Molhos mistos fixados da receita de hoje da Massa do Dia."
                          : MIXED_SAUCE_PRICE > 0
                            ? `Escolha exatamente 2 opções para compor seu molho misturado (+ ${brl(MIXED_SAUCE_PRICE)}).`
                            : "Escolha exatamente 2 opções para compor seu molho misturado."}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-xs font-bold",
                        sauces.length === 2
                          ? "bg-gold text-primary-foreground shadow-gold"
                          : "bg-secondary text-muted-foreground border border-border",
                      )}
                    >
                      {sauces.length} / 2 selecionados
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3 grid-cols-2 lg:grid-cols-4">
                    {BASE_MIXABLE_SAUCES.map((b) => {
                      const isUnavailable = isItemUnavailable(b.id, unavailableIngredients);
                      const isPicked = sauces.includes(b.id);
                      return (
                        <div key={b.id} className="relative">
                          <button
                            type="button"
                            disabled={isUnavailable}
                            onClick={() => {
                              if (isFixedSauceDailyPasta) {
                                toast.info("🔒 Molho fixo", {
                                  description: "Os molhos da receita da Massa do Dia de hoje são fixos.",
                                });
                                return;
                              }
                              if (isUnavailable) {
                                toast.error("Molho indisponível", {
                                  description: `${b.id} está temporariamente esgotado.`,
                                });
                                return;
                              }
                              if (isPicked) {
                                setSauces((prev) => prev.filter((x) => x !== b.id));
                              } else {
                                if (sauces.length < 2) {
                                  setSauces((prev) => [...prev, b.id]);
                                } else {
                                  toast.error("Limite de 2 molhos", {
                                    description:
                                      "No molho misturado são apenas 2 opções. Desmarque uma para trocar.",
                                  });
                                }
                              }
                            }}
                            className={cn(
                              "group relative flex w-full flex-col gap-1 rounded-xl border p-3.5 text-left transition-all",
                              isPicked
                                ? "border-gold bg-gold/15 text-gold font-bold shadow-sm ring-1 ring-gold"
                                : "border-border bg-secondary/50 hover:border-gold/50 text-foreground",
                              isUnavailable && "cursor-not-allowed opacity-40 hover:border-border hover:bg-secondary/50",
                            )}
                          >
                            {b.badge ? (
                              <span className="absolute -top-2 left-2 z-10 rounded-full bg-gradient-to-r from-red-600 to-amber-500 px-1.5 py-0.5 text-[8px] font-black uppercase text-white shadow-md">
                                {b.badge}
                              </span>
                            ) : null}
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-sm">{b.id}</span>
                              <span
                                className={cn(
                                  "flex size-5 items-center justify-center rounded-full border text-[10px] transition-colors",
                                  isPicked
                                    ? "border-gold bg-gold text-primary-foreground font-bold"
                                    : "border-muted-foreground/40 text-muted-foreground",
                                )}
                              >
                                {isPicked ? "✓" : "+"}
                              </span>
                            </div>
                            <span className="text-[11px] text-muted-foreground font-normal leading-tight">
                              {b.desc}
                            </span>
                          </button>
                          {isUnavailable ? (
                            <span className="absolute -top-1.5 -right-1.5 rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white shadow z-10">
                              Esgotado
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  {sauces.length === 2 ? (
                    <p className="mt-3.5 text-xs font-medium text-emerald-400 flex items-center gap-1.5">
                      ✓ Mistura selecionada: <strong>{sauces.join(" + ")}</strong>
                      {MIXED_SAUCE_PRICE > 0 ? ` (+ ${brl(MIXED_SAUCE_PRICE)})` : ""}
                    </p>
                  ) : (
                    <p className="mt-3.5 text-xs text-amber-400">
                      ⚠️ Selecione mais {2 - sauces.length} molho(s) para completar sua mistura de 2 molhos.
                    </p>
                  )}
                </div>
              ) : null}
            </StepShell>
          ) : null}

          {/* ETAPA 3: INGREDIENTES */}
          {step === 3 ? (
            <StepShell
              title="Escolha seus ingredientes"
              subtitle={
                isDailyPasta
                  ? "Ingredientes originais da Massa do Dia são fixos. Adicionais extras + R$ 1,00 cada."
                  : `Ingredientes inclusos até o limite do tamanho (${sizeLimit}). Adicionais extras + R$ 1,00 cada.`
              }
              badge={
                isDailyPasta
                  ? `${ingredients.length} ingrediente(s) ${extraIngredientsCount > 0 ? `(+ ${brl(extraIngredientsFee)})` : "(receita original)"}`
                  : `${ingredients.length} selecionado(s) ${extraIngredientsCount > 0 ? `(+ ${brl(extraIngredientsFee)})` : `(${ingredients.length}/${sizeLimit} inclusos)`}`
              }
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {INGREDIENTS.map((i) => {
                  const isUnavailable = isItemUnavailable(
                    [i.id, i.id === "Azeitona comum" ? "Azeitona preta" : undefined],
                    unavailableIngredients,
                  );
                  return (
                    <div key={i.id} className="relative">
                      <OptionCard
                        compact
                        emoji={i.emoji}
                        title={i.id}
                        selected={ingredients.includes(i.id)}
                        disabled={isUnavailable}
                        onClick={() => toggleIngredient(i.id)}
                      />
                      {isUnavailable ? (
                        <span className="absolute -top-1.5 -right-1.5 rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white shadow">
                          Esgotado
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </StepShell>
          ) : null}

          {/* ETAPA 4: CAMARÃO */}
          {step === 4 ? (
            <StepShell
              title="Quer adicionar camarão?"
              subtitle="Adicional pago — não conta no limite de ingredientes."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <OptionCard
                  emoji="🍤"
                  title="Adicionar camarão"
                  description="Camarões salteados na manteiga"
                  price={`+ ${brl(SHRIMP_PRICE)}`}
                  selected={shrimp}
                  onClick={() => setShrimp(true)}
                />
                <OptionCard
                  title="Sem camarão"
                  description="Seguir sem adicional"
                  selected={!shrimp}
                  onClick={() => setShrimp(false)}
                />
              </div>
            </StepShell>
          ) : null}

          {/* ETAPA 5: REFOGADO */}
          {step === 5 ? (
            <StepShell title="Como você quer refogar?" subtitle="Uma opção por massa.">
              <div className="grid gap-3 sm:grid-cols-2">
                {SAUTES.map((s) => {
                  const isUnavailable = isItemUnavailable(s.id, unavailableIngredients);
                  return (
                    <div key={s.id} className="relative">
                      <OptionCard
                        emoji={s.emoji}
                        title={s.id}
                        description={s.desc}
                        selected={saute === s.id}
                        disabled={isUnavailable}
                        onClick={() => {
                          if (isUnavailable) {
                            toast.error("Refogado indisponível", {
                              description: `${s.id} está temporariamente esgotado.`,
                            });
                            return;
                          }
                          setSaute(s.id);
                        }}
                      />
                      {isUnavailable ? (
                        <span className="absolute -top-1.5 -right-1.5 rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white shadow z-10">
                          Esgotado
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </StepShell>
          ) : null}

          {/* ETAPA 6: FINALIZAÇÃO & NOME OBRIGATÓRIO */}
          {step === 6 ? (
            <StepShell
              title="Finalização e Identificação"
              subtitle="Escolha até 3 opções de finalização e informe obrigatoriamente de quem é este prato."
              badge={`${finishing.length} / 3 selecionadas`}
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {FINISHINGS.map((f) => {
                  const isUnavailable = isItemUnavailable(f.id, unavailableIngredients);
                  const isSelected = finishing.includes(f.id);
                  const isLimitReached = !isSelected && finishing.length >= 3;
                  return (
                    <div key={f.id} className="relative">
                      <OptionCard
                        compact
                        emoji={f.emoji}
                        title={f.id}
                        selected={isSelected}
                        disabled={isUnavailable || isLimitReached}
                        badge={f.badge}
                        onClick={() => {
                          if (isUnavailable) {
                            toast.error("Finalização indisponível", {
                              description: `${f.id} está temporariamente esgotada.`,
                            });
                            return;
                          }
                          if (isSelected) {
                            setFinishing((prev) => prev.filter((x) => x !== f.id));
                          } else {
                            if (finishing.length >= 3) {
                              toast.error("Limite atingido", {
                                description: "Você pode escolher no máximo 3 opções de finalização. Desmarque uma para escolher outra.",
                              });
                              return;
                            }
                            setFinishing((prev) => [...prev, f.id]);
                          }
                        }}
                      />
                      {isUnavailable ? (
                        <span className="absolute -top-1.5 -right-1.5 rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white shadow z-10">
                          Esgotado
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="mt-8 rounded-2xl border border-gold/40 bg-gold/5 p-5">
                <Field label="Para quem é essa massa? (OBRIGATÓRIO)">
                  <Input
                    required
                    value={massaLabel}
                    maxLength={50}
                    placeholder="Ex.: Pedro, Maria, Matheus..."
                    className="border-gold/50 bg-background text-base font-semibold"
                    onChange={(e) => setMassaLabel(e.target.value)}
                  />
                </Field>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  A cozinha identificará a embalagem com este nome (Ex:{" "}
                  <strong>Massa {cartItems.length + 1} — {massaLabel || "Pedro"}</strong>).
                </p>
              </div>
            </StepShell>
          ) : null}

          {/* ETAPA 7: BEBIDAS (OPCIONAL) */}
          {step === 7 ? (
            <StepShell
              title="Bebidas (Opcional)"
              subtitle="Escolha bebidas para acompanhar seu pedido ou clique em Continuar para pular."
              badge={
                beveragesTotal > 0
                  ? `Bebidas: + ${brl(beveragesTotal)}`
                  : "Etapa opcional"
              }
            >
              <div className="space-y-6">
                {BEVERAGE_CATEGORIES.map((cat) => (
                  <div
                    key={cat.id}
                    className="panel overflow-hidden border border-border/80 p-4 transition-all"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="relative h-28 w-full overflow-hidden rounded-xl bg-muted sm:h-24 sm:w-28 shrink-0">
                        <img
                          src={cat.image}
                          alt={cat.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-baseline justify-between">
                          <h3 className="font-display text-lg font-bold text-foreground">
                            {cat.name}
                          </h3>
                          {cat.defaultPrice ? (
                            <span className="font-display text-sm font-bold text-gold">
                              {brl(cat.defaultPrice)}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                          {cat.items.map((item) => {
                            const count = beverageCounts[item.id] || 0;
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
                              <div
                                key={item.id}
                                className={`flex items-center justify-between rounded-xl border p-2.5 transition-colors ${
                                  isUnavailable
                                    ? "border-red-500/30 bg-red-950/20 opacity-60"
                                    : count > 0
                                      ? "border-gold/60 bg-gold/10"
                                      : "border-border/60 bg-secondary/30"
                                }`}
                              >
                                <div>
                                  <p
                                    className={`text-xs font-semibold ${
                                      isUnavailable
                                        ? "line-through text-muted-foreground"
                                        : "text-foreground"
                                    }`}
                                  >
                                    {item.name}
                                  </p>
                                  <p className="text-[11px] text-gold">{brl(item.price)}</p>
                                </div>
                                {isUnavailable ? (
                                  <span className="rounded-full bg-red-600/90 px-2 py-0.5 text-[9px] font-bold text-white shadow">
                                    Esgotado
                                  </span>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    {count > 0 ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => updateBeverageCount(item.id, -1)}
                                          className="flex size-7 items-center justify-center rounded-lg bg-secondary text-foreground hover:bg-gold/20"
                                        >
                                          <Minus className="size-3.5" />
                                        </button>
                                        <span className="w-5 text-center font-display text-sm font-bold text-gold">
                                          {count}
                                        </span>
                                      </>
                                    ) : null}
                                    <button
                                      type="button"
                                      onClick={() => updateBeverageCount(item.id, 1)}
                                      className="flex size-7 items-center justify-center rounded-lg bg-gold text-background font-bold hover:bg-gold/90 transition-transform active:scale-95"
                                    >
                                      <Plus className="size-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </StepShell>
          ) : null}

          {/* ETAPA 8: DOCES (OPCIONAL) */}
          {step === 8 ? (
            <StepShell
              title="Doces e Sobremesas (Opcional)"
              subtitle="Que tal um doce para finalizar? Escolha suas opções ou clique em Continuar."
              badge={
                dessertsTotal > 0 ? `Doces: + ${brl(dessertsTotal)}` : "Etapa opcional"
              }
            >
              <div className="grid gap-4 sm:grid-cols-2">
                {DESSERT_ITEMS.map((item) => {
                  if (item.hasFlavors && item.flavors) {
                    return (
                      <div
                        key={item.id}
                        className="panel sm:col-span-2 overflow-hidden border border-border/80 p-4"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                          {item.image ? (
                            <div className="relative h-28 w-full overflow-hidden rounded-xl bg-muted sm:h-24 sm:w-28 shrink-0">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            </div>
                          ) : null}
                          <div className="flex-1">
                            <div className="flex items-baseline justify-between">
                              <h3 className="font-display text-lg font-bold text-foreground">
                                {item.name}
                              </h3>
                              <span className="font-display text-sm font-bold text-gold">
                                {brl(item.price)}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Escolha as unidades por sabor:
                            </p>

                            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                              {item.flavors.map((flavor) => {
                                const key = `${item.id}_${flavor}`;
                                const count = dessertCounts[key] || 0;
                                const isUnavailable = isItemUnavailable(
                                  [
                                    key,
                                    `${item.name} — ${flavor}`,
                                    `${item.name} - ${flavor}`,
                                    flavor,
                                  ],
                                  unavailableIngredients,
                                );
                                return (
                                  <div
                                    key={flavor}
                                    className={`flex items-center justify-between rounded-xl border p-2.5 transition-colors ${
                                      isUnavailable
                                        ? "border-red-500/30 bg-red-950/20 opacity-60"
                                        : count > 0
                                          ? "border-gold/60 bg-gold/10"
                                          : "border-border/60 bg-secondary/30"
                                    }`}
                                  >
                                    <div>
                                      <p
                                        className={`text-xs font-semibold ${
                                          isUnavailable
                                            ? "line-through text-muted-foreground"
                                            : "text-foreground"
                                        }`}
                                      >
                                        {flavor}
                                      </p>
                                      <p className="text-[11px] text-gold">{brl(item.price)}</p>
                                    </div>
                                    {isUnavailable ? (
                                      <span className="rounded-full bg-red-600/90 px-2 py-0.5 text-[9px] font-bold text-white shadow">
                                        Esgotado
                                      </span>
                                    ) : (
                                      <div className="flex items-center gap-2">
                                        {count > 0 ? (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => updateDessertCount(key, -1)}
                                              className="flex size-7 items-center justify-center rounded-lg bg-secondary text-foreground hover:bg-gold/20"
                                            >
                                              <Minus className="size-3.5" />
                                            </button>
                                            <span className="w-5 text-center font-display text-sm font-bold text-gold">
                                              {count}
                                            </span>
                                          </>
                                        ) : null}
                                        <button
                                          type="button"
                                          onClick={() => updateDessertCount(key, 1)}
                                          className="flex size-7 items-center justify-center rounded-lg bg-gold text-background font-bold hover:bg-gold/90 transition-transform active:scale-95"
                                        >
                                          <Plus className="size-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const count = dessertCounts[item.id] || 0;
                  const isUnavailable = isItemUnavailable(
                    [item.id, item.name],
                    unavailableIngredients,
                  );
                  return (
                    <div
                      key={item.id}
                      className={`panel flex items-center gap-3.5 p-3.5 border transition-all ${
                        isUnavailable
                          ? "border-red-500/30 bg-red-950/20 opacity-60"
                          : count > 0
                            ? "border-gold/60 bg-gold/5"
                            : "border-border/70"
                      }`}
                    >
                      {item.image ? (
                        <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      ) : null}
                      <div className="flex-1">
                        <h4
                          className={`font-display text-sm font-bold ${
                            isUnavailable ? "line-through text-muted-foreground" : "text-foreground"
                          }`}
                        >
                          {item.name}
                        </h4>
                        <p className="text-xs font-semibold text-gold">{brl(item.price)}</p>
                      </div>
                      {isUnavailable ? (
                        <span className="rounded-full bg-red-600/90 px-2 py-0.5 text-[9px] font-bold text-white shadow">
                          Esgotado
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          {count > 0 ? (
                            <>
                              <button
                                type="button"
                                onClick={() => updateDessertCount(item.id, -1)}
                                className="flex size-7 items-center justify-center rounded-lg bg-secondary text-foreground hover:bg-gold/20"
                              >
                                <Minus className="size-3.5" />
                              </button>
                              <span className="w-5 text-center font-display text-sm font-bold text-gold">
                                {count}
                              </span>
                            </>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => updateDessertCount(item.id, 1)}
                            className="flex size-7 items-center justify-center rounded-lg bg-gold text-background font-bold hover:bg-gold/90 transition-transform active:scale-95"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </StepShell>
          ) : null}

          {/* ETAPA 9: SEUS DADOS & FORMA DE PAGAMENTO */}
          {step === 9 ? (
            <StepShell
              title="Seus dados & Forma de pagamento"
              subtitle="Informe onde entregar e como deseja realizar o pagamento no momento do pedido."
            >
              <div className="grid gap-5">
                <div
                  className={
                    customer.orderType === "local" ? "grid gap-4" : "grid gap-4 sm:grid-cols-2"
                  }
                >
                  <Field label="Nome">
                    <Input
                      value={customer.name}
                      maxLength={80}
                      placeholder="Seu nome"
                      onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                    />
                  </Field>
                  {customer.orderType === "local" ? null : (
                    <Field label="Telefone / WhatsApp">
                      <Input
                        value={customer.phone}
                        maxLength={20}
                        inputMode="tel"
                        placeholder="(00) 00000-0000"
                        onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                      />
                    </Field>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <OptionCard
                    title="Retirada"
                    description="Buscar no restaurante"
                    selected={customer.orderType === "retirada"}
                    onClick={() => setCustomer({ ...customer, orderType: "retirada" })}
                  />
                  <OptionCard
                    title="Comer no local"
                    description="Servimos na mesa"
                    selected={customer.orderType === "local"}
                    onClick={() => setCustomer({ ...customer, orderType: "local" })}
                  />
                  <OptionCard
                    title="Entrega"
                    description={`Levamos até você (+ ${brl(DELIVERY_FEE)})`}
                    selected={customer.orderType === "entrega"}
                    onClick={() => setCustomer({ ...customer, orderType: "entrega" })}
                  />
                </div>

                {customer.orderType === "entrega" ? (
                  <div className="animate-rise grid gap-4 sm:grid-cols-2">
                    <Field label="Endereço">
                      <Input
                        value={customer.address}
                        placeholder="Rua, Avenida..."
                        onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                      />
                    </Field>
                    <Field label="Número">
                      <Input
                        value={customer.number}
                        placeholder="Nº"
                        onChange={(e) => setCustomer({ ...customer, number: e.target.value })}
                      />
                    </Field>
                    <Field label="Complemento">
                      <Input
                        value={customer.complement}
                        placeholder="Apto, Bloco..."
                        onChange={(e) => setCustomer({ ...customer, complement: e.target.value })}
                      />
                    </Field>
                    <Field label="Bairro">
                      <Input
                        value={customer.neighborhood}
                        placeholder="Bairro"
                        onChange={(e) => setCustomer({ ...customer, neighborhood: e.target.value })}
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Ponto de Referência">
                        <Input
                          value={customer.reference}
                          placeholder="Próximo a..."
                          onChange={(e) => setCustomer({ ...customer, reference: e.target.value })}
                        />
                      </Field>
                    </div>
                  </div>
                ) : null}

                {/* FORMA DE PAGAMENTO (OBRIGATÓRIO) */}
                <div className="mt-2 space-y-3 rounded-2xl border border-gold/30 bg-gold/5 p-4">
                  <div>
                    <Label className="text-xs font-bold tracking-wider text-gold uppercase">
                      Forma de Pagamento (Obrigatório)
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Informe como irá pagar ao receber ou retirar seu pedido:
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {PAYMENT_METHODS.map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-3 text-center transition-all ${
                          paymentMethod === pm.id
                            ? "border-gold bg-gold/20 text-gold shadow-md"
                            : "border-border/80 bg-secondary/40 text-foreground hover:border-gold/40"
                        }`}
                      >
                        <span className="text-xl">{pm.iconEmoji}</span>
                        <span className="text-xs font-bold">{pm.label}</span>
                        {pm.feeNotice && (
                          <span className="text-[10px] font-semibold text-gold/90">
                            {pm.feeNotice}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <Field label="Observações adicionais (opcional)">
                  <Textarea
                    value={customer.notes}
                    maxLength={400}
                    placeholder="Ex.: Troco para 50, sem cebola, etc."
                    onChange={(e) => setCustomer({ ...customer, notes: e.target.value })}
                  />
                </Field>
              </div>
            </StepShell>
          ) : null}

          {/* ETAPA 10: RESUMO */}
          {step === 10 ? (
            <StepShell title="Resumo do Pedido" subtitle="Confira tudo antes de enviar ao restaurante.">
              <div className="space-y-4">
                {cartItems.map((item, idx) => (
                  <div key={idx} className="panel divide-y divide-border/70 relative">
                    <div className="p-4 bg-gold/5 font-bold text-gold border-b border-border/70 flex justify-between items-center">
                      <span>
                        Massa {idx + 1} — {item.massaLabel} {item.isDailyPasta ? "(Massa do Dia 🍝)" : ""}
                      </span>
                      <span>{brl(item.total)}</span>
                    </div>
                    <SummaryRow label="Tamanho" value={sizeInfo(item.size)?.label ?? "-"} />
                    <SummaryRow label="Massa" value={item.pasta ?? "-"} />
                    <SummaryRow
                      label="Molho"
                      list={item.sauces}
                      extra={item.isMixedSauce && MIXED_SAUCE_PRICE > 0 ? `+ ${brl(MIXED_SAUCE_PRICE)}` : undefined}
                    />
                    <SummaryRow label="Ingredientes" list={item.ingredients} />
                    {item.extraIngredientsFee && item.extraIngredientsFee > 0 ? (
                      <SummaryRow
                        label="Extras (Ingredientes)"
                        value={`${Math.round(item.extraIngredientsFee / 1.0)} extra(s)`}
                        extra={`+ ${brl(item.extraIngredientsFee)}`}
                      />
                    ) : null}
                    {item.shrimp && (
                      <SummaryRow label="Camarão" value="Sim" extra={`+ ${brl(SHRIMP_PRICE)}`} />
                    )}
                    <SummaryRow label="Refogado" value={item.saute ?? "-"} />
                    <SummaryRow label="Finalização" list={item.finishing} />
                  </div>
                ))}

                {isBuildingItem && (
                  <div className="panel divide-y divide-border/70 relative border-gold/50 shadow-gold/10 shadow-lg">
                    <div className="p-4 bg-gold/10 font-bold text-gold border-b border-border/70 flex justify-between items-center">
                      <span>
                        Massa {cartItems.length + 1} — {massaLabel || "Atual"} {isDailyPasta ? "(Massa do Dia 🍝)" : ""}
                      </span>
                      <span>{brl(currentTotal)}</span>
                    </div>
                    <SummaryRow
                      label="Tamanho"
                      value={info?.label ?? "-"}
                      extra={brl(baseSizePrice)}
                    />
                    <SummaryRow label="Massa" value={pasta ?? "-"} />
                    <SummaryRow
                      label="Molho"
                      list={
                        sauceMode === "Misturado"
                          ? [`Misturado (${sauces.join(" + ")})`]
                          : sauces
                      }
                      extra={
                        sauceMode === "Misturado" && MIXED_SAUCE_PRICE > 0
                          ? `+ ${brl(MIXED_SAUCE_PRICE)}`
                          : undefined
                      }
                    />
                    <SummaryRow label="Ingredientes" list={ingredients} />
                    {extraIngredientsFee > 0 ? (
                      <SummaryRow
                        label="Extras (Ingredientes)"
                        value={`${extraIngredientsCount} extra(s)`}
                        extra={`+ ${brl(extraIngredientsFee)}`}
                      />
                    ) : null}
                    {shrimp && (
                      <SummaryRow label="Camarão" value="Sim" extra={`+ ${brl(SHRIMP_PRICE)}`} />
                    )}
                    <SummaryRow label="Refogado" value={saute ?? "-"} />
                    <SummaryRow label="Finalização" list={finishing} />
                  </div>
                )}

                {isBuildingItem ? (
                  <Button variant="outline" className="w-full mt-4" onClick={addToCartAndAddAnother}>
                    <Plus className="mr-2" /> ADICIONAR OUTRA MASSA AO PEDIDO
                  </Button>
                ) : (
                  <Button variant="outline" className="w-full mt-4" onClick={() => setStep(0)}>
                    <Plus className="mr-2" /> MONTAR TAMBÉM UMA MASSA PERSONALIZADA
                  </Button>
                )}

                {/* Resumo de Lasanhas */}
                {lasagnasTotal > 0 && (
                  <div className="panel divide-y divide-border/70 border-gold/40">
                    <div className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-bold tracking-wider text-gold uppercase">
                          🧀 Lasanhas Selecionadas ({LASAGNA_WEIGHT_INFO})
                        </p>
                        <button
                          type="button"
                          onClick={() => setStep(0)}
                          className="text-[11px] font-semibold text-gold underline-offset-4 hover:underline"
                        >
                          Alterar
                        </button>
                      </div>
                      <div className="space-y-1.5 text-sm">
                        {LASAGNA_ITEMS.map((item) => {
                          const count = lasagnaCounts[item.id] || 0;
                          if (count === 0) return null;
                          return (
                            <div key={item.id} className="flex justify-between gap-4">
                              <div>
                                <p className="font-medium">
                                  {count}x {item.name}
                                </p>
                                <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                              </div>
                              <span className="font-semibold shrink-0">{brl(item.price * count)}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Resumo de Bebidas e Doces */}
                {(beveragesTotal > 0 || dessertsTotal > 0) && (
                  <div className="panel divide-y divide-border/70">
                    {beveragesTotal > 0 && (
                      <div className="p-4">
                        <p className="text-xs font-bold tracking-wider text-gold uppercase mb-2">
                          🥤 Bebidas Selecionadas
                        </p>
                        <div className="space-y-1 text-sm">
                          {BEVERAGE_CATEGORIES.flatMap((c) => c.items).map((item) => {
                            const count = beverageCounts[item.id] || 0;
                            if (count === 0) return null;
                            return (
                              <div key={item.id} className="flex justify-between">
                                <span>
                                  {count}x {item.name}
                                </span>
                                <span className="font-semibold">{brl(item.price * count)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {dessertsTotal > 0 && (
                      <div className="p-4">
                        <p className="text-xs font-bold tracking-wider text-gold uppercase mb-2">
                          🍫 Doces Selecionados
                        </p>
                        <div className="space-y-1 text-sm">
                          {DESSERT_ITEMS.map((item) => {
                            if (item.hasFlavors && item.flavors) {
                              return item.flavors.map((f) => {
                                const count = dessertCounts[`${item.id}_${f}`] || 0;
                                if (count === 0) return null;
                                return (
                                  <div key={f} className="flex justify-between">
                                    <span>
                                      {count}x {item.name} ({f})
                                    </span>
                                    <span className="font-semibold">{brl(item.price * count)}</span>
                                  </div>
                                );
                              });
                            }
                            const count = dessertCounts[item.id] || 0;
                            if (count === 0) return null;
                            return (
                              <div key={item.id} className="flex justify-between">
                                <span>
                                  {count}x {item.name}
                                </span>
                                <span className="font-semibold">{brl(item.price * count)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Dados do Cliente e Pagamento */}
                <div className="panel divide-y divide-border/70 mt-6">
                  <div className="p-4 bg-muted/30 font-bold border-b border-border/70">
                    Dados e Entrega
                  </div>
                  <SummaryRow
                    label="Cliente"
                    value={
                      customer.orderType === "local"
                        ? customer.name
                        : `${customer.name} · ${customer.phone}`
                    }
                  />
                  <SummaryRow
                    label="Entrega"
                    value={
                      customer.orderType === "entrega"
                        ? `${customer.address}, ${customer.number} — ${customer.neighborhood}`
                        : customer.orderType === "local"
                          ? "Comer no local"
                          : "Retirada no restaurante"
                    }
                  />
                  <SummaryRow
                    label="Forma de Pagamento"
                    value={
                      PAYMENT_METHODS.find((p) => p.id === paymentMethod)?.label ?? "Não informada"
                    }
                  />
                  {paymentMethod === "cartao_credito" && CREDIT_CARD_FEE > 0 && (
                    <SummaryRow
                      label="Taxa da Maquininha (Crédito)"
                      value="Crédito"
                      extra={brl(CREDIT_CARD_FEE)}
                    />
                  )}
                  {customer.orderType === "entrega" && (
                    <SummaryRow label="Taxa de Entrega" value="Fixo" extra={brl(DELIVERY_FEE)} />
                  )}
                  {customer.notes ? <SummaryRow label="Observações" value={customer.notes} /> : null}
                  <div className="flex items-center justify-between p-5">
                    <span className="font-display text-lg font-bold text-foreground">
                      TOTAL DO PEDIDO
                    </span>
                    <span className="font-display text-3xl font-bold text-gradient-gold">
                      {brl(finalTotal)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Botões de Ação */}
              <div className="mt-6">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    variant="gold"
                    size="xl"
                    className="flex-1"
                    disabled={submitting || (cartItems.length === 0 && !isBuildingItem && lasagnaTotalCount === 0)}
                    onClick={submitOrder}
                  >
                    {submitting ? <Loader2 className="animate-spin" /> : <MessageCircle />}
                    ENVIAR NO WHATSAPP
                  </Button>
                  <Button
                    variant="goldOutline"
                    size="xl"
                    className="flex-1"
                    onClick={() => setStep(0)}
                    disabled={submitting}
                  >
                    EDITAR PEDIDO
                  </Button>
                </div>

                {/* ⚠️ LEMBRETE FIXO APÓS ENVIAR O PEDIDO */}
                <p className="mt-3 text-center text-xs font-semibold text-gold">
                  ⚠️ Aguarde a confirmação do seu pedido pelo WhatsApp.
                </p>
              </div>
            </StepShell>
          ) : null}
        </div>
      </main>

      {/* Barra fixa de navegação inferior */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:px-6">
          <Button
            variant="ghost"
            size="lg"
            onClick={() => {
              if (step === 7 && !size && (lasagnaTotalCount > 0 || cartItems.length > 0)) {
                setStep(0);
                return;
              }
              setStep((s) => Math.max(0, s - 1));
            }}
            disabled={step === 0}
          >
            <ArrowLeft />
            <span className="hidden sm:inline">Voltar</span>
          </Button>
          <div className="flex-1 text-right sm:text-left">
            <p className="text-[11px] text-muted-foreground">Total do Pedido</p>
            <p className="font-display text-xl font-bold text-gold">{brl(finalTotal)}</p>
          </div>
          {step < STEP_LABELS.length - 1 ? (
            <Button variant="gold" size="lg" onClick={next}>
              Continuar <ArrowRight />
            </Button>
          ) : null}
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}

function StepShell({
  title,
  subtitle,
  badge,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
        </div>
        {badge ? (
          <span className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-medium text-gold">
            {badge}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-xs tracking-wide text-muted-foreground uppercase">{label}</Label>
      {children}
    </div>
  );
}

function SummaryRow({
  label,
  value,
  list,
  extra,
}: {
  label: string;
  value?: string;
  list?: string[];
  extra?: string | undefined;
}) {
  return (
    <div className="flex items-start justify-between gap-6 p-5">
      <span className="text-xs tracking-[0.15em] text-muted-foreground uppercase">{label}</span>
      <div className="text-right">
        {value ? <p className="text-sm font-medium text-foreground">{value}</p> : null}
        {list ? (
          list.length ? (
            <ul className="space-y-0.5 text-sm text-foreground">
              {list.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhum</p>
          )
        ) : null}
        {extra ? <p className="text-sm font-semibold text-gold">{extra}</p> : null}
      </div>
    </div>
  );
}
