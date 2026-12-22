# KitchenMum · Testprotokoll vom 22. Dezember 2026

**Lauf `km-test-7fcdbf8c`** · Lokaler Integrationstest mit echtem SMTP-Versand. Die Stripe-Sandbox ist noch nicht verifiziert. Keine Live-Abbuchung, kein Deployment und keine Änderung am Pilotbetrieb.

## Aufbau

Als isolierte Umgebung dienten eine lokale PostgreSQL-Instanz mit den KitchenMum-Rollen und Migrationen bis 014 sowie der Firestore-Emulator im Projekt `demo-kitchenmum`. Die FastAPI-Routen liefen über TestClient mit einem vorgegebenen Testnutzer. Wegen eines nicht geladenen iCloud-Platzhalters für main.py wurde die lokale Testkopie aus dem vorherigen Build verwendet. Das Frontend, der Next.js-Proxy und die echte Firebase-Anmeldung waren nicht Teil dieses Laufs.

Der Stripe-Client lieferte simulierte SDK-Antworten. Der Test signierte Ereignisse mit einem lokalen Testgeheimnis und schickte sie durch die Signaturprüfung des Backends. Der Test gab die Folgeperioden und das Vertragsende vor. Die Zahlungsabwicklung bei Stripe und das Ausbleiben einer dritten Abbuchung sind daher offen.

| Schritt | Beobachtung |
| --- | --- |
| Checkout per Backend | HTTP 200 mit simulierter Checkout-Sitzung |
| Erstzahlung | API und Firestore aktiv vom 22.12.2026 bis 21.01.2027 |
| Erneute Zustellung derselben Zahlung | Genau ein Auftrag für die erste Rechnung |
| Verlängerung | Beide Systeme aktiv bis 20.02.2027, zweiter Rechnungsauftrag |
| Zweimal kündigen und anschließend Webhook | Beide Anfragen HTTP 200, ein simulierter Stripe-Änderungsaufruf, eine Kündigungsbestätigung, Zugang bis zum Periodenende |
| Vertragsende | API und Firestore melden cancelled |

## Mailversand

Der echte SMTP-Server nahm drei Testmails an info@reglerproductions.com an. Der Betreff enthält jeweils `[TEST km-test-7fcdbf8c]`. TEST-1 und TEST-2 enthielten jeweils ein einseitiges, lokal erzeugtes und als Simulation markiertes PDF. Die dritte Nachricht bestätigte die Testkündigung. Die übrigen drei Statusmails wurden lokal abgefangen. Der Eingang im Zielpostfach ist unbestätigt. Die PDFs sind keine steuerlichen Belege.

## Noch ausstehend

Nach [Sandbox-Einrichtung](billing-sandbox.md) den tatsächlichen Checkout mit einer Testzahlung, Stripe-signierte Webhooks, originale Stripe-PDFs, den Posteingang und die Verlängerung per Testuhr prüfen. Anschließend in der App kündigen und nach Ablauf der zweiten Periode verifizieren, dass Stripe keine dritte Abbuchung erzeugt.
