"""Public consumer declarations. Receipt never changes a subscription automatically."""
from datetime import date, datetime, timezone
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

from kitchenmum.core import get_pool
from kitchenmum.mail import enforce_rate_limit
from kitchenmum.pilot import PILOT_ENABLED

router = APIRouter(prefix="/api/v1", tags=["contracts"])


class ContractNotice(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    kind: Literal["withdrawal", "ordinary", "extraordinary"]
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    contract: str = Field(min_length=1, max_length=240)
    end: date | None = None
    reason: str = Field(default="", max_length=1000)

    @model_validator(mode="after")
    def validate_declaration(self):
        if self.kind == "extraordinary" and not self.reason:
            raise ValueError("Kündigungsgrund fehlt")
        if self.kind != "extraordinary" and self.reason:
            raise ValueError("Unerwarteter Kündigungsgrund")
        if self.kind == "withdrawal" and self.end:
            raise ValueError("Unerwarteter Kündigungstermin")
        if any(not value.isprintable() for value in (self.name, self.contract, self.reason)):
            raise ValueError("Ungültige Steuerzeichen")
        return self

    def declaration(self) -> str:
        if self.kind == "withdrawal":
            return f"Hiermit widerrufe ich den folgenden Vertrag oder Vertragsteil: {self.contract}"
        mode = "außerordentlich" if self.kind == "extraordinary" else "ordentlich"
        end = self.end.strftime("%d.%m.%Y") if self.end else "nächstmöglichen Zeitpunkt"
        reason = f"\nGrund: {self.reason}" if self.reason else ""
        return f"Hiermit kündige ich {mode} zum {end}.\nVertrag: {self.contract}{reason}"


@router.post("/contract-notices", status_code=201)
def submit_notice(body: ContractNotice):
    if PILOT_ENABLED:
        raise HTTPException(503, "Im geschlossenen Pilot werden keine Abos angeboten.")
    enforce_rate_limit(f"notice:{body.email.casefold()}", limit=10, window_seconds=3600)
    enforce_rate_limit("notice:total", limit=300, window_seconds=3600)
    reference = uuid4()
    received = datetime.now(timezone.utc)
    receipt = (
        f"KitchenMum · Eingangsbestätigung {reference}\n"
        f"Eingegangen über die Bestätigungsschaltfläche am {received:%d.%m.%Y um %H:%M:%S} UTC\n"
        f"Name: {body.name}\nE-Mail: {body.email}\n{body.declaration()}\n\n"
        "Wir bestätigen den Eingang. Die Zuordnung und Bearbeitung erfolgen gesondert."
    )
    with get_pool().connection() as connection:
        connection.execute(
            "SELECT app.record_contract_notice(%s,%s,%s,%s,%s)",
            (reference, received, body.kind, body.email, receipt),
        )
    return {"receipt": receipt}
