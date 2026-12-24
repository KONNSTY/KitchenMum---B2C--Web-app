export type Subscription = {
  plan: "free" | "plus_monthly" | "plus_yearly";
  status: "free" | "trialing" | "active" | "past_due" | "cancelled" | "expired";
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

export const FREE_SUBSCRIPTION: Subscription = {
  plan: "free",
  status: "free",
  currentPeriodStart: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
};

export function subscriptionLabel(subscription: Subscription | null) {
  if (!subscription || subscription.plan === "free") return "Free";
  return subscription.plan === "plus_yearly" ? "Plus jährlich" : "Plus · 30 Tage";
}

export const PLUS_OFFER = "paid_intro_14d_799";
export const PLUS_INTRO_PRICE = "1,49 €";
export const PLUS_RENEWAL_PRICE = "7,99 €";
export const PLUS_RENEWAL_NOTICE = "Nach den ersten 14 Tagen verlängert sich das Abo automatisch für 7,99 € je 30 Tage, wenn du es nicht vor Ablauf kündigst.";
export const FREE_CREDIT_NOTICE = "Einmalig 3 kostenlose KI-Importe pro Konto.";
export const PLUS_CREDIT_NOTICE = "30 KI-Importe in den ersten 14 Tagen, danach 150 je 30 Tage. Kein Übertrag.";
export const IMPORT_RULES = "Maximal 70 KI-Importe pro Woche. Das Wochenlimit beginnt montags um 00:00 UTC neu. Nur erfolgreiche KI-Entwürfe zählen. Automatische Wiederholungen sind kostenlos.";
export type ImportBalance = {
  plan: "free" | "intro" | "plus";
  limit: number;
  remaining: number;
  weeklyRemaining: number;
  available: number;
  periodEnd: string | null;
  weeklyReset: string;
  photoImportEnabled?: boolean;
};
