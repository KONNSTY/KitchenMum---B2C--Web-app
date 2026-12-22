"use client";

import { useState, type FormEvent } from "react";
import { closedPilot } from "@/lib/api";

export function ContractNotice({ withdrawal = false }: { withdrawal?: boolean }) {
  const [kind, setKind] = useState(withdrawal ? "withdrawal" : "ordinary");
  const [receipt, setReceipt] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/contract-notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(data), kind, end: data.get("end") || null }),
      });
      if (response.status === 422) {
        setError("Bitte prüfe deine Angaben und die E-Mail-Adresse.");
        return;
      }
      if (response.status !== 201) throw new Error();
      setReceipt((await response.json()).receipt);
    } catch {
      setError("Der Eingang konnte nicht bestätigt werden. Bitte prüfe dein Postfach oder sende deine Erklärung direkt an info@reglerproductions.com.");
    } finally {
      setPending(false);
    }
  }

  if (receipt) return (
    <section role="status" className="contract-form" lang="de">
      <h2>Erklärung eingegangen</h2>
      <p>Die Bestätigung ist für den E-Mail-Versand vorgemerkt. Bitte speichere den Beleg.</p>
      <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{receipt}</p>
      <a download="KitchenMum-Beleg.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(receipt)}`}>Beleg speichern</a>
    </section>
  );

  return (
    <section className="contract-form" lang="de">
      <h2>{withdrawal ? "Vertrag widerrufen" : "Verträge hier kündigen"}</h2>
      <p>Du brauchst kein Konto. Alternativ erreichst du uns unter <a href="mailto:info@reglerproductions.com">info@reglerproductions.com</a>.</p>
      {closedPilot ? <p>Im geschlossenen Test gibt es keine kostenpflichtigen Verträge. Das Onlineformular ist derzeit deaktiviert.</p> :
        <form onSubmit={submit}>
          <fieldset disabled={pending}>
            <label className="field">Vor- und Nachname<input name="name" autoComplete="name" required maxLength={120} /></label>
            <label className="field">E-Mail für die Bestätigung<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
            <label className="field">{withdrawal ? "Vertrag oder Vertragsteil" : "Vertrag"}
              <input name="contract" placeholder="z. B. Plus-Abo und Bestellnummer" required maxLength={240} />
            </label>
            {!withdrawal && <>
              <label className="field">Art der Kündigung
                <select value={kind} onChange={event => setKind(event.target.value)}>
                  <option value="ordinary">Ordentlich</option>
                  <option value="extraordinary">Außerordentlich</option>
                </select>
              </label>
              {kind === "extraordinary" && <label className="field">Kündigungsgrund<input name="reason" required maxLength={1000} /></label>}
              <label className="field">Gewünschtes Ende (optional, sonst nächstmöglicher Zeitpunkt)<input name="end" type="date" /></label>
            </>}
            <p>Mit dem Klick übermittelst du deine Erklärung verbindlich. Wir verwenden deine Angaben für die Zuordnung, Bearbeitung und Bestätigung.</p>
            <button className="btn-primary" type="submit">{withdrawal ? "Widerruf bestätigen" : "jetzt kündigen"}</button>
          </fieldset>
          {error && <p role="alert">{error}</p>}
        </form>}
    </section>
  );
}
