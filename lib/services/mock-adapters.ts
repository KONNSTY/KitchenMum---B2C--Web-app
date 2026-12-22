import type {
  AiImportAdapter,
  AuthAdapter,
  BillingAdapter,
} from "@/lib/services/contracts";
import { recipeDraftFromText } from "@/lib/services/text-recipe-import";

export const mockAuth: AuthAdapter = {
  async signIn(email, password) {
    await Promise.resolve();
    if (!email.includes("@") || password.length < 6)
      throw new Error(
        "Bitte gib eine gültige E-Mail und mindestens 6 Zeichen ein.",
      );
    return { email, name: email.split("@")[0].replace(/[._-]/g, " ") };
  },
  async signUp(name, email, password) {
    await Promise.resolve();
    if (name.trim().length < 2 || !email.includes("@") || password.length < 8)
      throw new Error(
        "Bitte prüfe Name, E-Mail und Passwort. Das Passwort braucht mindestens 8 Zeichen.",
      );
    return { name: name.trim(), email };
  },
};

export const mockBilling: BillingAdapter = {
  async createCheckoutSession() {
    await Promise.resolve();
    return { url: "mock://checkout", status: "mock" };
  },
  async createPortalSession() {
    await Promise.resolve();
    return { url: "mock://billing-portal", status: "mock" };
  },
};

export const mockAiImport: AiImportAdapter = {
  async extractRecipe({ text, fileName }) {
    await new Promise((resolve) => setTimeout(resolve, 450));
    const draft = recipeDraftFromText(text, fileName);
    draft.warnings = ["Die KI-Erkennung ist hier als Frontend-Demo simuliert. Bitte fehlende Zeiten und Temperaturen selbst ergänzen."];
    return draft;
  },
};
