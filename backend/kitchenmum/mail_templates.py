from __future__ import annotations

from datetime import datetime
from typing import Any


def _date(value: Any) -> str | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed.strftime("%d.%m.%Y")


def render_mail(
    template_key: str,
    recipient_name: str,
    payload: dict[str, Any],
    account_url: str,
) -> tuple[str, str]:
    if template_key == "contract_receipt":
        return "KitchenMum – Eingangsbestätigung", payload["receipt"]
    if template_key == "contract_review":
        return "KitchenMum – Vertragserklärung prüfen", f"Offener Vorgang: {payload['reference']}"
    name = recipient_name.strip() or "KitchenMum Mitglied"
    period_end = _date(payload.get("period_end"))
    greeting = f"Hallo {name},"
    signature = "Herzliche Grüße\ndeine KitchenMum"

    if template_key == "paid_invoice":
        return (
            f"KitchenMum Plus · Rechnung {payload['number']}",
            f"{greeting}\n\ndeine Zahlung ist eingegangen. Im Anhang findest du deine Rechnung als PDF."
            "\n\nPaul Konstantin Regler · Polymath Productions\nKittenfeldstraße 2a"
            "\n91795 Dollnstein, Deutschland\ninfo@reglerproductions.com",
        )
    if template_key == "subscription_started":
        return (
            "Dein KitchenMum Plus-Abo ist aktiv",
            f"{greeting}\n\ndein KitchenMum Plus-Abo wurde erfolgreich aktiviert. Du kannst deine Abo-Daten jederzeit hier verwalten:\n{account_url}\n\n{signature}",
        )
    if template_key == "subscription_renewed":
        period = f" Die neue Laufzeit endet voraussichtlich am {period_end}." if period_end else ""
        return (
            "Dein KitchenMum Plus-Abo wurde verlängert",
            f"{greeting}\n\ndein KitchenMum Plus-Abo wurde erfolgreich verlängert.{period}\nRechnungen und Zahlungsart findest du in der Abo-Verwaltung:\n{account_url}\n\n{signature}",
        )
    if template_key == "cancellation_scheduled":
        period = f" am {period_end}" if period_end else " zum Ende der laufenden Abrechnungsperiode"
        return (
            "Kündigung deines KitchenMum Plus-Abos bestätigt",
            f"{greeting}\n\ndeine Kündigung ist vorgemerkt. Dein Plus-Zugang bleibt bis{period} aktiv und wird danach nicht automatisch verlängert.\nAbo verwalten:\n{account_url}\n\n{signature}",
        )
    if template_key == "subscription_ended":
        return (
            "Dein KitchenMum Plus-Abo ist beendet",
            f"{greeting}\n\ndein KitchenMum Plus-Abo ist beendet. Dein Konto bleibt im Free-Tarif bestehen. Du kannst deinen Status jederzeit hier ansehen:\n{account_url}\n\n{signature}",
        )
    if template_key == "payment_failed":
        return (
            "Zahlung für KitchenMum Plus prüfen",
            f"{greeting}\n\nStripe konnte eine Zahlung für dein KitchenMum Plus-Abo nicht abschließen. Bitte prüfe deine Zahlungsart in der Abo-Verwaltung:\n{account_url}\n\n{signature}",
        )
    if template_key == "recipe_followup":
        return (
            "Ein kleiner KitchenMum Rezeptgruß",
            f"{greeting}\n\nwie wäre es heute mit einem Blick in deine gespeicherten Lieblingsrezepte? Vielleicht wartet dort schon die nächste schöne Kochidee auf dich.\n\nZu deiner Sammlung:\n{account_url}\n\nDiese freiwilligen Rezept-Follow-ups kannst du jederzeit in deinem KitchenMum-Konto abwählen.\n\n{signature}",
        )
    raise ValueError("Unknown mail template")
