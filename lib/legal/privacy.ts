import type { LegalSection } from "@/lib/legal/content-types";

const closedPilot = process.env.NEXT_PUBLIC_KITCHENMUM_CLOSED_PILOT === "true";
const publicSignup = process.env.NEXT_PUBLIC_KITCHENMUM_PUBLIC_SIGNUP === "true";
const pilotAi = closedPilot && process.env.NEXT_PUBLIC_KITCHENMUM_PILOT_AI_ENABLED === "true";

export const privacySections: LegalSection[] = [
  {
    heading: "1. Verantwortlicher und Kontakt",
    blocks: [
      {
        type: "paragraph",
        text: "Verantwortlicher für KitchenMum ist Paul Konstantin Regler, Kittenfeldstraße 2a, 91795 Dollnstein, Bayern, Deutschland.",
      },
      {
        type: "paragraph",
        text: "Datenschutzanfragen erreichst du unter info@reglerproductions.com oder telefonisch unter +49 152 16217838.",
      },
    ],
  },
  {
    heading: "2. Konto- und Rezeptdaten",
    blocks: [
      {
        type: "paragraph",
        text: "KitchenMum ermöglicht derzeit E-Mail-/Passwort-Konten über Firebase Authentication. Firebase verarbeitet die zur Kontoerstellung und Anmeldung erforderlichen Kontodaten und Passwörter. Passwörter werden nicht in der KitchenMum-Datenbank gespeichert. Eine Anmeldung ist erst nach Bestätigung der E-Mail-Adresse möglich.",
      },
      {
        type: "list",
        items: [
          "Dein Profilname, Rezepte, Kategorien, Zutaten, Zubereitung, Favoriten, Quellenverweise und Einstellungen werden in PostgreSQL auf dem KitchenMum-VPS gespeichert und anhand deiner Firebase-Konto-ID getrennt.",
          closedPilot
            ? [
                publicSignup ? "" : "Im geschlossenen Test wird deine E-Mail-Adresse mit der Einladungsliste abgeglichen.",
                "Zur Sicherung der Anmeldung versendet der ReglerProductions-Mailserver einen einmaligen Code. Der Prüfeintrag gilt zehn Minuten. Die bestätigte Sitzung wird über ein technisch notwendiges Cookie für bis zu acht Stunden gehalten.",
              ].filter(Boolean).join(" ")
            : "Firestore enthält zusätzlich einen Kontodatensatz mit Name, E-Mail, Einstellungen und Abo-Status.",
          "Deine E-Mail-Adresse und dein Passwort werden für die Authentifizierung von Firebase verarbeitet. Die App erhält nach der Anmeldung ein Firebase-ID-Token; die API prüft es und verwendet die bestätigte Konto-ID zur Datenzuordnung.",
          "Neue Konten beginnen mit dem Status „free“. Die Stripe-Schnittstelle ist vorbereitet. Im Test ist keine kostenpflichtige Buchung möglich.",
          "Deine Cookie-Auswahl wird unter „kitchenmum-consent-v1“ gespeichert. In der Vorschau werden dadurch keine Statistik- oder Marketingdienste geladen.",
          closedPilot
            ? "Ohne KI verarbeitet KitchenMum den Text im Browser. Beim Speichern sendet die App den bearbeiteten Entwurf an KitchenMum zur Speicherung im Konto."
            : "Beim Textimport verarbeitet die KitchenMum-API den eingegebenen Rezepttext. Die Azure-AI-Schnittstelle bleibt ohne Modellkonfiguration deaktiviert.",
        ],
      },
      {
        type: "paragraph",
        text: closedPilot
          ? "Über die Kontoeinstellungen kannst du dein Anmeldekonto, Profil, deine Rezepte und Einstellungen löschen. Für die Kontoverwaltung kannst du dich auch an info@reglerproductions.com wenden."
          : "Die Datenlöschfunktion in der App entfernt Profil-, Rezept-, Einstellungs- und Abo-Metadaten. Das Firebase-Anmeldekonto kann separat gelöscht werden.",
      },
    ],
  },
  {
    heading: "3. Hosting, Serverprotokolle und Fotos",
    blocks: [
      {
        type: "paragraph",
        text: "Die PostgreSQL-Datenbank und Python-API laufen auf einem eigenen VPS. Der Dienst ist technisch erreichbar, aber noch nicht als öffentlich freigegebener KitchenMum-Produktivbetrieb abgenommen. VPS-Anbieter, Serverstandort, Zugriffs- und Protokollierungsdetails sowie konkrete Löschfristen müssen vor einem öffentlichen Launch ergänzt werden. Lokale Datenbanksicherungen werden auf demselben VPS aufbewahrt; ein verschlüsseltes Offsite-Backup ist noch einzurichten.",
      },
      {
        type: "paragraph",
        text: "Die Vorschau nutzt Beispielbilder von Unsplash über die Next.js-Bildoptimierung. Der Browser ruft dafür die KitchenMum-Webadresse auf; der App-Server kann das jeweilige Bild bei images.unsplash.com abrufen. Es ist kein eigener Nutzerfoto-Upload an Unsplash angeschlossen.",
      },
    ],
  },
  {
    heading: "4. Eingesetzte und geplante Anbieter",
    blocks: [
      {
        type: "notice",
        title: "Firebase und der eigene VPS sind verbunden",
        text: "Firebase Authentication verarbeitet Kontoanmeldungen. Die KitchenMum-API und PostgreSQL auf dem eigenen VPS speichern Kontoprofil und Rezeptdaten. Details zum VPS-Anbieter und Serverstandort müssen vor öffentlichem Betrieb ergänzt werden.",
      },
      {
        type: "list",
        items: [
          "Google Firebase Authentication: Verwaltung von E-Mail-/Passwort-Konten, E-Mail-Bestätigung, Anmeldung und Passwort-Reset. Die konkrete Auth-Datenregion und die vertraglich nötigen Datenschutzinformationen sind vor öffentlichem Betrieb zu ergänzen.",
          "ReglerProductions-Mailserver bei ALL-INKL: Zustellung von Bestätigungslinks, Passwort-Reset-Links und E-Mail-Anmeldecodes an deine Konto-E-Mail-Adresse.",
          "Eigener VPS: Betrieb der KitchenMum-API und PostgreSQL für Profil-, Rezept-, Einstellungs- und Abo-Metadaten. Anbieter, Standort und Auftragsverarbeitungsdetails sind noch zu dokumentieren.",
          "Stripe: vorgesehener Zahlungsanbieter für das Plus-Abo. Checkout, signierte Webhooks und Kundenportal sind im Code vorbereitet, aber deaktiviert. Nach Freigabe erhält Stripe für Checkout und Abrechnung insbesondere Kontakt-, Zahlungs- und Transaktionsdaten; KitchenMum speichert Stripe-Kennungen und den Abo-/Zahlungsstatus, nicht vollständige Kartendaten. Maßgebliche Stripe-Gesellschaft, Rollen und Vertragsunterlagen werden vor dem ersten Verkauf ergänzt.",
          pilotAi
            ? "Microsoft Azure AI Foundry: Wenn du den KI-Import auswählst, leitet das KitchenMum-Backend den eingefügten Rezepttext an Mistral Large 4 in Foundry weiter. Die KI erstellt daraus einen bearbeitbaren Entwurf. Beim Bereitstellungstyp Global Standard kann Azure den Text regionsübergreifend verarbeiten."
            : "Microsoft Azure AI Foundry: vorgesehener Anbieter für die optionale Erkennung von Rezepttext. Die Schnittstelle bleibt ohne Modellkonfiguration deaktiviert.",
          "OpenRouter und Google AI Studio: Wenn der optionale Fotoimport verfügbar ist und du ihn startest, prüft KitchenMum die Datei technisch und erstellt ein Bild ohne eingebettete Metadaten. OpenRouter leitet dieses Bild an Google AI Studio zur Inhaltsprüfung und nach Freigabe zur Rezepterkennung weiter. KitchenMum speichert die Bilddatei nicht im Rezept oder im Konto. Lade ausschließlich Fotos ohne erkennbare Personen oder persönliche Angaben hoch.",
        ],
      },
      {
        type: "paragraph",
        text: "Werden diese Anbieter aktiviert, werden Zwecke, Rechtsgrundlagen, Datenkategorien, Empfänger, Speicherfristen und gegebenenfalls Drittlandgarantien vorab konkretisiert. Auftragsverarbeitungsverträge nach Art. 28 DSGVO und erforderliche Garantien für Drittlandtransfers werden vor Beginn der Verarbeitung geprüft.",
      },
    ],
  },
  {
    heading: "5. Zwecke und Rechtsgrundlagen",
    blocks: [
      {
        type: "paragraph",
        text: "Kontodaten werden verarbeitet, um dein Konto einzurichten und abzusichern. Rezept- und Profildaten werden gespeichert, um die von dir angeforderte Synchronisierung und Kontoverwaltung bereitzustellen. Soweit die Verarbeitung für die vereinbarte Nutzung einschließlich eines von dir angeforderten KI-Imports erforderlich ist, beruht sie auf Art. 6 Abs. 1 Buchst. b DSGVO. Ohne E-Mail-Adresse ist eine Anmeldung nicht möglich. Der KI-Import ist freiwillig. Zur Begrenzung missbräuchlicher Anfragen speichern wir pseudonymisierte Zähler auf Grundlage unseres berechtigten Interesses am Schutz der Konten und des Dienstes (Art. 6 Abs. 1 Buchst. f DSGVO). Du kannst dieser Verarbeitung aus Gründen deiner besonderen Situation widersprechen.",
      },
      {
        type: "paragraph",
        text: "Optionale Analyse- oder Marketingverarbeitung findet derzeit nicht statt. Sollte sie später eingeführt werden, wird sie erst nach deiner Einwilligung aktiviert, soweit diese erforderlich ist; eine Einwilligung kannst du dann jederzeit mit Wirkung für die Zukunft widerrufen.",
      },
      {
        type: "link",
        href: "https://www.gesetze-im-internet.de/ttdsg/__25.html",
        label: "§ 25 TDDDG",
        text: "Gesetzestext:",
      },
      {
        type: "link",
        href: "https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu",
        label: "Datenschutz-Grundverordnung (DSGVO)",
        text: "Europäischer Gesetzestext:",
      },
    ],
  },
  {
    heading: "6. Empfänger und Drittlandübermittlungen",
    blocks: [
      {
        type: "paragraph",
        text: "Firebase (Google) verarbeitet die Authentifizierungsdaten. Profil- und Rezeptdaten werden auf dem KitchenMum-VPS gespeichert. Die konkreten Hosting- und Firebase-Regionen sowie etwaige Drittlandübermittlungen werden anhand der Kontoeinstellungen und Verträge dokumentiert.",
      },
    ],
  },
  {
    heading: "7. Speicherdauer und Löschung",
    blocks: [
      {
        type: "paragraph",
        text: "Bei Widerruf oder Kündigung verarbeiten wir deinen Namen, deine Bestätigungsadresse, Vertragsangaben, Eingangszeit und gegebenenfalls Kündigungsgrund und Wunschtermin. Wir speichern die Erklärung getrennt vom Konto und versenden eine Bestätigung über unseren Maildienst. Das dient der Vertragsabwicklung und der Erfüllung gesetzlicher Pflichten (Art. 6 Abs. 1 Buchst. b und c DSGVO). Bitte übermittle keine unnötigen sensiblen Angaben. Die Unterlagen sind nach Abschluss des Vorgangs zu löschen, sobald gesetzliche Aufbewahrungsfristen und erforderliche Nachweiszwecke entfallen.",
      },
      {
        type: "paragraph",
        text: "Deine Profildaten und Rezepte werden bis zur Löschung über die Kontoeinstellungen oder auf Anfrage gespeichert. Lokale Backups werden bis zu 14 Tage aufbewahrt. Konkrete Aufbewahrungsfristen für Serverprotokolle sowie Sicherungen nach einer Datenlöschung müssen vor öffentlichem Produktivbetrieb dokumentiert werden.",
      },
    ],
  },
  {
    heading: "8. Deine Datenschutzrechte",
    blocks: [
      {
        type: "list",
        items: [
          "Auskunft über deine verarbeiteten personenbezogenen Daten sowie eine Kopie der Daten zu verlangen.",
          "Berichtigung unrichtiger oder Vervollständigung unvollständiger Daten zu verlangen.",
          "Löschung oder Einschränkung der Verarbeitung zu verlangen, soweit die gesetzlichen Voraussetzungen vorliegen.",
          "Datenübertragbarkeit zu verlangen, soweit die Voraussetzungen erfüllt sind.",
          "Aus Gründen deiner besonderen Situation gegen Verarbeitungen auf Grundlage berechtigter Interessen Widerspruch einzulegen.",
          "Eine erteilte Einwilligung jederzeit für die Zukunft zu widerrufen.",
          "Dich bei einer Datenschutzaufsichtsbehörde zu beschweren.",
        ],
      },
      {
        type: "paragraph",
        text: "Für eine Anfrage genügt eine Nachricht an info@reglerproductions.com. Die zuständige Aufsichtsbehörde richtet sich nach Unternehmenssitz und Verarbeitung; für private Stellen in Bayern ist regelmäßig das Bayerische Landesamt für Datenschutzaufsicht zuständig. Bitte prüfe die Zuständigkeit im konkreten Fall.",
      },
      {
        type: "link",
        href: "https://www.lda.bayern.de/",
        label: "Bayerisches Landesamt für Datenschutzaufsicht",
        text: "Informationen der Behörde:",
      },
    ],
  },
  {
    heading: "9. Automatisierte Entscheidungen und Profiling",
    blocks: [
      {
        type: "paragraph",
        text: "Es findet in dieser Vorschau keine ausschließlich automatisierte Entscheidung mit rechtlicher oder ähnlich erheblicher Wirkung und kein Profiling statt. Beim KI-Import erhältst du einen bearbeitbaren Entwurf. Prüfe insbesondere Zutaten, Allergene und Garzeiten selbst.",
      },
    ],
  },
];
