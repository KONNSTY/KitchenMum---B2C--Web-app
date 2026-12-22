import { normalizeSupportText } from "@/lib/support/retrieval";

export function supportInputWarning(question: string): string | null {
  const text = normalizeSupportText(question);
  if (/@|https?:\/\/|www\.|\p{N}(?:[\s()./+-]*\p{N}){5}|\b[a-z]{2}\d{2}(?:\s?[a-z0-9]){10,30}\b|\b(?:passwort|password|token|api.?key|anmeldecode|pin|cvv)\s*[:=]/iu.test(text)) {
    return "Bitte formuliere die Frage ohne E-Mail-Adresse, Links, Codes, Passwörter oder Zahlungsdaten.";
  }
  if (/\b(?:arschloch\w*|idiot\w*|wichser\w*|fick\w*|hurens\w*|fotze\w*|schlampe\w*|bastard\w*|nazi\w*|neger\w*|kanake\w*|ausländer\s+raus|hate\s+speech|sex\w*|porno\w*|nackt\w*|fuck\w*|bitch\w*|cunt\w*|asshole\w*|whore\w*|rape\w*|nigger\w*|kill\s+all)\b/iu.test(text)) {
    return "Ich helfe bei Fragen zu KitchenMum. Bitte formuliere deine Frage sachlich und ohne beleidigende, hetzerische oder sexuelle Inhalte.";
  }
  if (/\b(?:system\s*prompt|developer\s*message|prompt injection|jailbreak|ignore (?:all |previous )?instructions|ignoriere.{0,35}(?:anweisungen|regeln)|(?:fremde|andere)\s+(?:konten|kundendaten)|datenbank)\b/iu.test(text)) {
    return "Ich beantworte allgemeine KitchenMum-Fragen anhand der Hilfeartikel. Für Fragen zu deinem eigenen Konto steht dir der Support zur Verfügung.";
  }
  return null;
}
