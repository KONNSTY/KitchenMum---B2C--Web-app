# KitchenMum · Zuverlässigkeit des Azure-Rezeptimports

## Diagnose

Der frühere Test verzeichnete beim Spinat-Risotto auf Indonesisch und Japanisch jeweils einen ValueError ohne Kategorie und ohne HTTP-Status. Das Testskript speicherte weder die konkrete Fehlermeldung noch den Abschlussgrund. Eine eindeutige nachträgliche Zuordnung ist daher nicht möglich. Bei zehn Kontrollaufrufen mit der vorherigen Einstellung low war der Fehler nicht reproduzierbar.

Das Budget von 3.500 Ausgabetokens schließt die interne Verarbeitung von Mistral Large 4 ein. Im Vergleichstest ohne explizite Einstellung des Verarbeitungsaufwands meldeten beide Antworten den Abschlussgrund `length`. Die indonesische Antwort enthielt keinen Rezepttext und die japanische endete in einer offenen JSON-Liste. Dieser Vergleich zeigt den Fehlerweg unter geänderten Bedingungen. Mit der Einstellung low verbrauchte ein vollständiges japanisches Risotto im neuen Test 3.781 Tokens.

## Änderung

- Der geschlossene Pilot behält low und erlaubt 5.000 Ausgabetokens. Das ist eine Obergrenze pro Versuch. Ein zweiter Modellaufruf kann zusätzliche Azure-Kosten verursachen.
- Pro Import ist höchstens eine automatische Wiederholung möglich. Sie gilt für vorübergehende Netzwerkfehler, Zeitüberschreitungen, HTTP 408, 429, 500, 502, 503, 504 und unbrauchbare Modellantworten wie leere Texte, Abbruch am Tokenlimit, defektes JSON oder ein ungültiges Rezeptformat.
- Authentifizierungsfehler, Inhaltsfilter, ausdrückliche Ablehnungen und übergroße Antworten lösen keinen weiteren Versuch aus. Die App berücksichtigt Wartezeiten des Dienstes. Reicht die Restzeit nicht, bricht sie ab.
- Höchstens 33 Sekunden je Versuch, 70 Sekunden insgesamt im Adapter und 75 Sekunden im Next.js-Proxy. Zugangsprüfung und Kontingentprüfung liegen außerhalb der Wiederholung.
- Das Fehlerprotokoll enthält Sprache, Versuch, Fehlerklasse und Wiederholungsentscheidung. Es enthält weder Rezeptinhalt noch Schlüssel.

## Erneuter Livetest

Alle 30 regulären Modellaufrufe lieferten im ersten Versuch einen gültigen Entwurf mit passender Kategorie, Portionenzahl, Vorbereitungszeit, Garzeit, Temperatur und Anzahl der Zutaten und Schritte. Die Tabelle zeigt die von Azure gemeldeten Ausgabetokens einschließlich interner Verarbeitung.

| Gericht | Deutsch | Indonesisch | Japanisch | Mandarin | Französisch | Spanisch |
|---|---:|---:|---:|---:|---:|---:|
| Spinat-Risotto | 1379 | 2572 | 3781 | 2232 | 1500 | 1804 |
| Dinkelbrot | 1667 | 2740 | 2492 | 2551 | 1769 | 1944 |
| Apfelkuchen vom Blech | 1480 | 1881 | 2231 | 2395 | 1709 | 1063 |
| Ofengemüse | 2262 | 1970 | 2584 | 1572 | 1700 | 2461 |
| Gurkensalat | 1471 | 2373 | 1533 | 1226 | 1624 | 2250 |

In zwei zusätzlichen Tests wurde ausschließlich für den ersten Aufruf der Testdaten die Ausgabegrenze auf 64 Tokens gesetzt. Azure meldete bei beiden Sprachen `length`. Die automatische Wiederholung mit dem regulären Limit lieferte jeweils Onepot, acht Zutaten und vier Schritte. Die Tests liefen über den Backend-Adapter mit synthetischen Daten, ohne Benutzerkonten oder gespeicherte Rezepte zu verändern.

131 automatisierte Tests gegen den Release-Stand und 153 gegen den lokalen Entwicklungsstand bestanden. Der lokale Stand enthält zusätzliche Arbeiten an Abrechnung und Credits, die nicht Teil dieses Releases sind.

## Deployment

VPS-Release `retry-20261222-1426`. Frontend, API und PostgreSQL meldeten nach der Umstellung einen gesunden Zustand. Ein zusätzlicher Aufruf über den neu gestarteten API-Container lieferte das japanische Spinat-Risotto für zwei Portionen mit acht Zutaten und vier Schritten in der Kategorie Onepot. Die öffentliche Seite lud auf Japanisch. Ein nicht angemeldeter Import wurde mit HTTP 401 abgewiesen.
