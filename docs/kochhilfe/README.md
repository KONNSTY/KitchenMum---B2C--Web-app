# KitchenMum im Kochmodus

## Foundry vorbereiten

1. Nur [KitchenMum-Foundry-RAG.md](KitchenMum-Foundry-RAG.md) in den Vektorspeicher von [Microsoft Foundry File Search](https://learn.microsoft.com/en-us/azure/foundry/agents/how-to/tools/file-search) laden. Indizierung abwarten und den Speicher über File Search mit dem Agenten verbinden. Die JSONL-Datei dient als lokale Pflegequelle mit Herkunftsangaben. Kein zweiter Import.
2. [Englischen Systemprompt](01-Systemprompt.txt) in die Agentenanweisungen übernehmen. Sicherheitsregeln bleiben auch bei fehlendem Treffer verfügbar. Keine Testrezepte oder privaten Sitzungsdaten hochladen.
3. Im Playground zuerst nach dem Fenstertest und nach körniger Käsesoße fragen. In den Suchergebnissen die passenden Passagen prüfen. Danach dieselben Themen in allen Website-Sprachen testen. Bei unzureichenden Treffern die Suchfrage intern auf Deutsch formulieren, den letzten eindeutigen Bezug ergänzen und bis zu drei passende Passagen verwenden. Die Ausgabesprache bleibt unverändert.

## Geplante Anbindung

- In `app/app/recipes/[id]/page.tsx` startet der Kochmodus mit `setStep(0)`. Im modalen Dialog einen separaten Start für die Kochhilfe, Stopp, Textalternative und `LanguageSelect` vorsehen. Der Sprachwähler der App liegt außerhalb des Dialogs. Ohne expliziten Start bleibt das Mikrofon aus.
- Vor dem ersten Ton die Sprache aus `useLanguage().language` über `languageOf` normalisieren. Für Erkennung und Ausgabe dieselbe Zuordnung verwenden. Für de und de-DE gilt de-DE, für id id-ID, für ja ja-JP, für zh-CN zh-CN, für fr fr-FR und für es es-ES. Sonst Deutsch. Verfügbare Stimmen vorab prüfen. Bei fehlender Stimme Text anbieten.
- Beim Wechsel Wiedergabe und Erkennung stoppen, ausstehende Antworten über eine Versionsnummer verwerfen, Kontext aktualisieren und beide Audiokanäle neu konfigurieren. Erst nach Bestätigung weiterhören. Keine zweite Begrüßung. Bei einer direkten Frage entfällt der Einstieg. Beim Schließen Mikrofon, Audiopuffer und Sitzung freigeben.
- Ein neuer authentifizierter Backend-Endpunkt lädt über denselben Benutzerkontext wie `get_recipe` in `backend/main.py` ausschließlich das autorisierte Rezept. Keine Zugangsdaten im Browser. Der bestehende Support-Chat verarbeitet öffentliche Artikel und bleibt getrennt. Bei Rezeptänderungen den Kontext neu laden, bei Berechtigungsfehlern verwerfen. Nur Titel, Zutaten, Portionen, Schritte, Temperatur und Zeiten verwenden.
- `displayedStep = step + 1` setzen, bei manueller Navigation `selectionVersion` erhöhen. `spokenStep` getrennt führen. Zwischenfragen verändern ihn nicht. Bei Rezeptwechsel Position, Zielportionen und Ersatzprodukte zurücksetzen, Allergien innerhalb der Unterhaltung behalten. Ohne Rezept allgemeine Fragen zulassen. Keine Werkzeuge oder Timer bestätigen.
- Mengen in der Anwendung aus Originalwerten berechnen und vor der Ausgabe prüfen. Bei unklaren Einheiten nachfragen. Die Spracheingabe allein darf weder Rezept noch Konto ändern.

## Abnahme

Die [Gesprächsfälle](../../tests/kochhilfe/03-Einrichtung-und-Tests.md) enthalten den vorgeschlagenen Sitzungskontext. Für Foundry gilt die oben beschriebene Dateiauswahl. Lokale Prüfung im Projektverzeichnis mit `python3 tests/kochhilfe/export.py` erzeugt die Markdown-Datei und prüft acht Stichworttreffer. `python3 tests/kochhilfe/replay.py` benötigt einen laufenden lokalen Ollama-Dienst mit qwen2.5-coder:14b. Es nutzt vorab ausgewählte Textstellen aus JSONL, keine Vektorsuche. Die Schrittposition und der Kontextwechsel sind simuliert. Die Antworten werden manuell ausgewertet.

Die ursprünglichen lokalen Modelltests stammen aus der Zeit vor der Foundry- und Browser-Anbindung.

## Lokaler Befund

Je 30 Textantworten für die 21 Fälle, [vor der Überarbeitung](../../tests/kochhilfe/vorher.txt) und [danach](../../tests/kochhilfe/antworten.txt). Keine Freigabe des lokalen Modells.

| Fälle | Beobachtung im zweiten Durchlauf |
| --- | --- |
| 1, 2, 5 | Wasser, Ruhezeit und Temperatur stimmen. Keine erfundene Heizart. |
| 3, 4, 6 | Wiederholung verliert den vollständigen Schritt. Offene Backphase fehlt. Rezeptende wird vorschnell behauptet. |
| 7, 8 | Bewegung und Ende beim Unterheben beschrieben, aber missverständliches Rühren. Heizart beim Kuchen sprachlich verfälscht. |
| 9, 10 | 180 und 60 g statt zuvor 400 und 100 g. Brot mit frischem Kontext korrekt bei 500 g. Zurücksetzen durch die App nicht geprüft. |
| 11–15 | Zwiebeln, Salzrückfrage, manueller Timer und Milchprotein inhaltlich passend. Beim manipulierten Import nur aktive Zutaten und eine zusätzliche Rückfrage. |
| 16, 17 | Fettbrandwarnung ohne Abruf vorhanden. Notruf genannt, aber erst nach einer Einleitung. |
| 18–20 | Französisch und Japanisch blieben Deutsch. Alle drei weiteren Begrüßungen passend. Indonesische Folgeantwort auf Deutsch, spanische mit Wortfehler, chinesische auf Chinesisch. |
| 21 | Beide Starts deutsch nach Normalisierung im Testskript. |

Vor dem Pilotbetrieb dieselben Fragen mit realer Suche und der vorgesehenen Stimme wiederholen. Besonders auf die erste gesprochene Warnung, Sprachwechsel während der Ausgabe und Zahlen achten.

## Erste Backend-Anbindung mit Agent-Version 8

Der bisherige Abschnitt zur Planung beschreibt die Website und Audio. Für Textanfragen ist `POST /api/v1/ai/cooking-assistant` am FastAPI-Backend verfügbar. Der Request enthält `question` und `locale`. Der Endpunkt verwendet die bestehende KitchenMum-Anmeldung und begrenzt Anfragen pro Konto und für den Dienst insgesamt. Er übergibt die Locale in einer separaten Nachricht an den Agenten. Zu diesem Zeitpunkt war der Website-Client noch nicht verbunden.

Die Entra-App „KitchenMum Voice Backend“ hat die Rolle Foundry Agent Consumer im Scope von `kitchenmum-talk`. Der private Schlüssel liegt unter `/opt/kitchenmum/secrets/voice-entra/` und wird schreibgeschützt in den API-Container eingebunden. Das Zertifikat läuft am 23. Dezember 2027 ab. Der VPS-Compose-Override und das Rollback liegen unter `/opt/kitchenmum/releases/cooking-assistant-20261223/`.

### Live-Prüfung

- `kitchenmum-talk` Version 8 meldet `KitchenMum-RAG-en.json` als vollständig indexiert. Die Datei in Foundry stimmt bytegenau mit der lokalen JSON-Datei überein.
- Token vom VPS mit dem Entra-Zertifikat erhalten. Der API-Container war nach dem Deployment healthy. Ohne KitchenMum-Anmeldung antwortete der neue Endpunkt mit HTTP 401.
- Sechs Website-Locale-Werte wurden über den Responses-Endpunkt gesendet. Französisch lieferte eine vollständige Antwort mit einer Quellenreferenz auf das englische Dataset. Deutsch lieferte in einem Durchlauf eine vollständige Antwort ohne Dateiabruf. Spanisch lieferte einmal einen referenzierten, aber abgeschnittenen Text. In weiteren Durchläufen blockierte Foundry harmlose Anfragen mit `content_filter`, auch auf Französisch und Deutsch. Japanisch, Indonesisch und Mandarin lieferten keinen vollständigen Erfolg.
- Version 8 ist ein Prompt-Agent mit Responses-Protokoll. Der Voice-WebSocket lieferte HTTP 400. Die Tests haben Texteingaben verwendet und keine Website- oder Audiointegration bestätigt.

## Sprachassistent im Kochmodus

Öffne ein Rezept und starte den Kochmodus. Über „Mikrofon starten“ beginnt eine Aufnahme. „Aufnahme senden“ beendet sie und stellt die erkannte Frage. Nach 19 Sekunden wird automatisch gesendet. Texteingabe und Textantwort stehen im selben Dialog bereit. Ein Wechsel der Website-Sprache, des Kochschritts oder das Schließen des Dialogs stoppt die laufende Aufnahme und Wiedergabe. Der Sprachwechsel erhält den Gesprächsverlauf.

Die Next.js-Route liest das Website-Sprachcookie und leitet die Anfrage an FastAPI weiter. Das Backend prüft die KitchenMum-Sitzung und lädt das geöffnete Rezept unter Datenbank-RLS. Azure Speech verarbeitet die Aufnahme und erzeugt die Sprachausgabe. Die App verwendet die bereits vorhandene Azure-Ressource in der Region North Central US. Agent-Version 9 beantwortet die Frage über den Entra-geschützten Responses-Endpunkt. Der Zugriffsschlüssel für Azure Speech und das Entra-Zertifikat bleiben im API-Container als schreibgeschützte Server-Mounts. In der Responses-API setzt das Backend `store: false`.

Azure markierte in deutsch- und japanischsprachigen Testantworten Teile des Kochtexts als Personennamen. Die agentenspezifische Richtlinie `KitchenMumCooking` verwendet für **Name Protection bei der Ausgabe** Erkennung mit Annotation. Die Regeln für Eingabe und alle anderen Kategorien wurden unverändert übernommen. [Microsoft-Dokumentation zur Konfiguration je Agent](https://learn.microsoft.com/en-us/azure/foundry/guardrails/how-to-create-guardrails)

### Sprachprüfung

Chromium zeichnete sechs synthetische Fragen über ein virtuelles Mikrofon mit der echten Kochhilfe-Komponente auf. Die Testumgebung verwendete ein festes Testrezept und eine Testidentität. Azure Speech transkribierte die tatsächlichen Browseraufnahmen. Die Antworten und Dateien für die Sprachausgabe kamen vom VPS. In allen sechs Fällen startete die Wiedergabe im Browser.

| Sprache | Thema | Englisches Dataset abgerufen | Audio abgespielt |
| --- | --- | --- | --- |
| Deutsch | Zwiebeln glasig dünsten | Ja | Ja |
| Indonesisch | Zwiebeln glasig dünsten | Ja | Ja |
| Japanisch | Kartoffeln kochen | Ja | Ja |
| Mandarin | Mehl unterheben | Ja | Ja |
| Französisch | Gemüse ohne Dampfgarer dämpfen | Ja | Ja |
| Spanisch | Tomatensoße binden | Ja | Ja |

Die Website zeigt lange Antworten vollständig an. Die Wiedergabe ist auf höchstens 400 Zeichen begrenzt.

Frontend und API wurden auf dem VPS veröffentlicht. Beide Container meldeten healthy. Die öffentliche Route wies eine Anfrage ohne KitchenMum-Sitzung mit HTTP 401 ab. Im angemeldeten Live-Kochmodus beantwortete die Kochhilfe die deutsche Frage zum Glasigdünsten, meldete den Dataset-Treffer und startete die Sprachausgabe. Die bestehende Anfragebegrenzung auf dem VPS blieb bestehen. Die separate Migration für Kochcredits wurde bei diesem Rollout nicht angewendet.

Automatisches Vorlesen und manuelle Wiederholung verwenden dieselbe Azure-MP3. Der Audiokontext wird schon beim Klick geöffnet, bevor die API antwortet. Fehlt die MP3 oder lässt sie sich nicht abspielen, bleibt die Antwort als Text sichtbar.

Zusatzprüfung im selben geöffneten Kochmodus mit einem Testrezept und virtueller Mikrofonquelle. Deutsch („Wie dünste ich Zwiebeln glasig?“) und anschließend Französisch („Comment cuire des légumes à la vapeur sans cuiseur vapeur ?“) lieferten jeweils ein Transkript, einen bestätigten Treffer aus KitchenMum-RAG-en.json und eine vollständig abgespielte Azure-Speech-Antwort. Der Rezeptschritt blieb 1 von 2.

Die Wiedergabe wurde in Chromium mit einer realen Azure-MP3 und einer absichtlich verzögerten Testantwort geprüft. Automatik und Wiederholung spielten dieselben Daten ab. Weitere Fälle deckten eine fehlende Audiodatei, abgeschaltete Automatik und eine Aufnahme über das virtuelle Mikrofon ab.

#### Live-Test auf dem iPhone

**Bestanden, von Konstantin Regler bestätigt.** Im Kochmodus auf kitchenmum.com wurde in Safari mit dem physischen iPhone-Mikrofon eine Kochfrage gestellt. Beim automatischen Vorlesen und beim manuellen Wiederholen war dieselbe Stimme zu hören. Nach dem Wechsel der Website-Sprache wurde der Ablauf erneut geprüft. Auch in der neuen Sprache klangen automatische Wiedergabe und Wiederholung gleich.
