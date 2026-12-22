# KitchenMum Hilfezentrum

Unter `/hilfe` stehen Artikelsuche, Support-Chat und der Kontakt zum Team bereit. Die öffentlichen Artikel in `lib/support/articles.ts` bilden die Wissensbasis für beide Funktionen. Bei Änderungen an Anmeldung, Tarifen oder Rezeptfunktionen werden die betroffenen Artikel hier aktualisiert. Pilot und regulärer Checkout werden über dieselben Build-Variablen wie in der App berücksichtigt.

## OpenRouter verbinden

`OPENROUTER_API_KEY` in die lokale `.env.local` oder in die geschützte Runtime-Umgebung des Frontend-Containers setzen und das Frontend neu starten. Die Variable ist serverseitig. Im Frontend-Compose wird sie zur Laufzeit übergeben. Ein Schlüssel gehört weder in eine versionierte Datei noch in den Chat.

`openrouter/free` wählt ausschließlich kostenlose Modelle. Das Projekt verwendet keine kostenpflichtigen Ausweichmodelle. Anfragen verlangen `data_collection: deny` und `zdr: true`. Falls kein kostenloser Anbieter mit diesen Einstellungen verfügbar ist, bei Zeitüberschreitung oder bei einem Kontingentfehler liefert die App lokal gefundene Artikel. Die App reserviert pro Serverprozess höchstens fünf Modellanfragen je Minute und 45 je UTC-Tag. Die tatsächlichen Limits gelten je nach OpenRouter-Konto und Anbieter unabhängig davon.

## Datenfluss

Der Server wertet jede Frage lokal aus. Zu OpenRouter gelangen ausschließlich öffentliche Artikel und dazu passende, vordefinierte Themenbegriffe. Der Dienst liefert Artikel-IDs, die gegen die aktuelle Auswahl geprüft werden. Angezeigt werden die gespeicherten Artikeltexte. Der Endpunkt hat keinen Zugriff auf Kundenkonten, Zahlungsdaten, Rezepte oder frühere Fragen. Der Chat behandelt jede Eingabe einzeln.

Bei der Abnahme mit Schlüssel eine allgemeine Frage stellen und den kostenlosen Aufruf im OpenRouter-Dashboard prüfen. Lokal und live außerdem das Verhalten bei gesperrter Eingabe, fehlendem Anbieter, ungültiger Modellausgabe und fehlendem Treffer prüfen.
