import { FREE_CREDIT_NOTICE, IMPORT_RULES, PLUS_CREDIT_NOTICE } from "@/lib/billing";
import type { LegalSection } from "@/lib/legal/content-types";

const pilotAi = process.env.NEXT_PUBLIC_KITCHENMUM_CLOSED_PILOT === "true"
  && process.env.NEXT_PUBLIC_KITCHENMUM_PILOT_AI_ENABLED === "true";

export const termsSections: LegalSection[] = [
  {
    heading: "Entwurfsstatus",
    blocks: [
      {
        type: "notice",
        title: "Noch kein verbindliches Abo-Angebot",
        text: "KitchenMum ist derzeit ein Prototyp. Die Plus-Preise sind noch kein buchbares Angebot. Checkout und Stripe-Kundenportal sind technisch vorbereitet, aber bis zur vollständigen Anbieter-, Produkt-, Webhook- und Rechtsprüfung gesperrt. Diese Entwurfsfassung begründet keine Zahlungspflicht und muss vor dem Verkaufsstart geprüft werden.",
      },
    ],
  },
  {
    heading: "§ 1 Anbieter und Geltungsbereich",
    blocks: [
      {
        type: "paragraph",
        text: "Diese Bedingungen sind für die spätere Nutzung von KitchenMum vorgesehen. Vertragspartner wäre Paul Konstantin Regler, Kittenfeldstraße 2a, 91795 Dollnstein, Deutschland. Kontakt: info@reglerproductions.com.",
      },
    ],
  },
  {
    heading: "§ 2 Leistungsumfang",
    blocks: [
      {
        type: "paragraph",
        text: "KitchenMum soll Nutzerinnen und Nutzern ermöglichen, eigene Rezepte aus Texten und Screenshots zu erfassen, zu ordnen, zu bearbeiten und für die private Küche abzurufen. Ein späteres Plus-Abo kann zusätzliche Funktionen wie mehr Rezeptplätze, Importassistenz oder Planung enthalten. Der konkrete Umfang wird vor einer Bestellung verbindlich beschrieben.",
      },
      {
        type: "paragraph",
        text: "Eine Erkennungsfunktion kann unvollständige oder fehlerhafte Zutaten, Mengen, Garzeiten und Temperaturen vorschlagen. Sie ersetzt keine Prüfung durch dich. Allergene, sichere Lebensmittelzubereitung und die Eignung für besondere Ernährungs- oder Gesundheitsbedürfnisse musst du selbst überprüfen.",
      },
    ],
  },
  {
    heading: "§ 3 Demo-Konto und Nutzerinhalte",
    blocks: [
      {
        type: "paragraph",
        text: "Konten werden derzeit mit E-Mail-Adresse und Passwort über Firebase Authentication verwaltet. Profil- und Rezeptdaten werden deinem Konto in einer PostgreSQL-Datenbank auf dem KitchenMum-VPS zugeordnet. Im späteren Betrieb bist du für die Richtigkeit deiner Kontaktdaten und die Geheimhaltung deiner Zugangsdaten verantwortlich. Deine Rezepte bleiben deine Inhalte; KitchenMum erhält nur die Rechte, die zur Speicherung, Anzeige, Sicherung und Bearbeitung auf deinen Auftrag hin erforderlich sind. Eine öffentliche Weiterverwendung erfolgt nicht ohne gesonderte Rechtsgrundlage.",
      },
      {
        type: "paragraph",
        text: "Du darfst nur Inhalte speichern, an denen du die erforderlichen Rechte hast. Du kannst Rezepte bearbeiten, exportieren und deine KitchenMum-Daten in den Kontoeinstellungen löschen. Das Löschen der App-Daten löscht derzeit nicht dein Firebase-Anmeldekonto.",
      },
    ],
  },
  {
    heading: "§ 4 KI-Unterstützung",
    blocks: [
      { type: "paragraph", text: FREE_CREDIT_NOTICE },
      { type: "paragraph", text: PLUS_CREDIT_NOTICE },
      { type: "paragraph", text: IMPORT_RULES },
      {
        type: "paragraph",
        text: pilotAi
          ? "Beim KI-Import erhält Microsoft Azure AI Foundry deinen Rezepttext. Lass persönliche Angaben weg und prüfe Zutaten und Garzeiten. Ohne KI entsteht der Entwurf lokal im Browser."
          : "Die vorbereitete KI-Schnittstelle kann Rezepttext an ein konfiguriertes Modell in Microsoft Azure AI Foundry übermitteln und einen bearbeitbaren Entwurf erstellen. Derzeit bleibt sie deaktiviert. Screenshot-Übertragung ist noch nicht implementiert.",
      },
    ],
  },
  {
    heading: "§ 5 Preise und kostenpflichtige Abos",
    blocks: [
      {
        type: "paragraph",
        text: "Ein kostenloses und ein kostenpflichtiges Angebot werden erst verbindlich, wenn Leistungen, Gesamtpreis einschließlich Umsatzsteuer, Abrechnungszeitraum, Laufzeit, Verlängerung, Zahlungsart und Kündigungsbedingungen vor der Bestellung klar angezeigt werden. Das geplante Plus-Einstiegsabo kostet 1,49 € für die ersten 14 Tage. Anschließend verlängert es sich automatisch für 4,99 € je 30 Tage, sofern du es nicht vor Ablauf kündigst. Die Preise enthalten gegebenenfalls anfallende Umsatzsteuer.",
      },
      {
        type: "paragraph",
        text: "Die Stripe-Schnittstelle für Checkout, Webhook und Kundenportal ist technisch vorbereitet, bleibt aber server- und browserseitig deaktiviert. Solange diese Sperren bestehen, werden keine Zahlungen eingezogen und keine kostenpflichtigen Verträge geschlossen. Vor Freigabe werden Anbieter- und Produktkonfiguration, Preisangaben, Bestellbestätigung und der vollständige Bestellablauf geprüft.",
      },
      {
        type: "link",
        href: "https://www.gesetze-im-internet.de/bgb/__312j.html",
        label: "§ 312j BGB",
        text: "Gesetzliche Informationen zum Online-Bestellvorgang:",
      },
    ],
  },
  {
    heading: "§ 6 Laufzeit und Kündigung",
    blocks: [
      {
        type: "paragraph",
        text: "Im Testbetrieb wird kein kostenpflichtiges Abo angeboten. Nach Freigabe kannst du das Plus-Abo bis zum Ende der Einstiegsphase oder des laufenden 30-Tage-Zeitraums kündigen. Plus bleibt bis zum Ende des bereits bezahlten Zeitraums verfügbar. Für eine Kündigung kannst du die Seite „Verträge hier kündigen“ oder unsere Kontaktadresse nutzen.",
      },
      {
        type: "link",
        href: "https://www.gesetze-im-internet.de/bgb/__312k.html",
        label: "§ 312k BGB",
        text: "Gesetzliche Vorgaben zur Kündigungsschaltfläche:",
      },
    ],
  },
  {
    heading: "§ 7 Widerruf",
    blocks: [
      {
        type: "paragraph",
        text: "Verbraucherinnen und Verbraucher erhalten vor dem Abschluss eines kostenpflichtigen Vertrags die jeweils anwendbare Widerrufsbelehrung und das Muster-Widerrufsformular auf einem dauerhaften Datenträger. Derzeit kann kein Abo abgeschlossen werden.",
      },
      {
        type: "link",
        href: "/widerruf",
        label: "Entwurf der Widerrufsbelehrung",
        text: "Zum vorbereiteten Informationstext:",
      },
    ],
  },
  {
    heading: "§ 8 Verfügbarkeit und Änderungen",
    blocks: [
      {
        type: "paragraph",
        text: "Im Produktivbetrieb werden Wartungsarbeiten und wesentliche Änderungen transparent mitgeteilt. Zwingende Rechte bei Mängeln digitaler Produkte und Dienste bleiben unberührt. Für den Prototyp wird keine bestimmte Verfügbarkeit zugesagt.",
      },
    ],
  },
  {
    heading: "§ 9 Haftung und Schlussbestimmungen",
    blocks: [
      {
        type: "paragraph",
        text: "Die gesetzliche Haftung, insbesondere bei Vorsatz, grober Fahrlässigkeit, Verletzung von Leben, Körper oder Gesundheit sowie nach zwingenden Verbraucherschutzvorschriften, bleibt unberührt. Für Verbraucherinnen und Verbraucher gelten die zwingenden Vorschriften ihres gewöhnlichen Aufenthaltsstaats. Diese Entwurfsbedingungen ersetzen keine individuell abgestimmte Vertragsfassung.",
      },
    ],
  },
];

export const withdrawalSections: LegalSection[] = [
  {
    heading: "Entwurfsstatus",
    blocks: [
      {
        type: "notice",
        title: "Vor Verkaufsstart vervollständigen",
        text: "Die Abo-Art und der Leistungsbeginn sind noch nicht festgelegt. Dieser Text ist deshalb eine vorbereitete Musterfassung. Für digitale Inhalte oder digitale Dienstleistungen können zusätzliche Erklärungen und Bestätigungen erforderlich sein; ein Widerrufsrecht erlischt nicht pauschal durch die Nutzung.",
      },
    ],
  },
  {
    heading: "Widerrufsbelehrung (Musterentwurf)",
    blocks: [
      {
        type: "paragraph",
        text: "Verbraucherinnen und Verbraucher haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen einen im Fernabsatz geschlossenen Vertrag zu widerrufen. Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsschlusses. Um das Widerrufsrecht auszuüben, musst du uns (Paul Konstantin Regler, Polymath Productions, Kittenfeldstraße 2a, 91795 Dollnstein, Deutschland, info@reglerproductions.com, Telefon +49 152 16217838) mittels einer eindeutigen Erklärung über deinen Entschluss informieren. Du kannst dafür das unten stehende Musterformular verwenden; es ist nicht vorgeschrieben.",
      },
      {
        type: "paragraph",
        text: "Zur Wahrung der Widerrufsfrist reicht es aus, dass du die Mitteilung vor Ablauf der Frist absendest. Nach einem wirksamen Widerruf erstatten wir deine Zahlungen unverzüglich, spätestens binnen 14 Tagen nach Eingang deines Widerrufs. Wir verwenden dasselbe Zahlungsmittel, sofern wir mit dir nicht ausdrücklich etwas anderes vereinbart haben. Für die Rückzahlung fallen keine Gebühren an. Bei einem digitalen Dienst kann Wertersatz nur verlangt werden, wenn die gesetzlichen Voraussetzungen erfüllt sind. Ein etwaiger vorzeitiger Beginn oder ein Erlöschen des Widerrufsrechts setzt die jeweils erforderlichen ausdrücklichen Erklärungen und Bestätigungen voraus.",
      },
    ],
  },
  {
    heading: "Muster-Widerrufsformular",
    blocks: [
      {
        type: "notice",
        title: "An",
        text: "Paul Konstantin Regler · Polymath Productions · Kittenfeldstraße 2a · 91795 Dollnstein · info@reglerproductions.com",
        tone: "plain",
      },
      {
        type: "paragraph",
        text: "Hiermit widerrufe ich den von mir abgeschlossenen Vertrag über die Nutzung des folgenden kostenpflichtigen KitchenMum-Abos: ______________________________",
      },
      {
        type: "paragraph",
        text: "Bestellt am: ____________________ · Name: ____________________ · Anschrift: ____________________ · Datum: ____________________ · Unterschrift (nur bei Mitteilung auf Papier): ____________________",
      },
    ],
  },
  {
    heading: "Online kündigen",
    blocks: [
      {
        type: "paragraph",
        text: "Ein Widerruf und eine Kündigung haben unterschiedliche Folgen. Möchtest du ein laufendes Abo beenden, nutze „Verträge hier kündigen“.",
      },
    ],
  },
];
