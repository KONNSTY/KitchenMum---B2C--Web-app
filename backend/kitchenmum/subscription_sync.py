"""Run separately with the billing worker DB role and Firebase Admin ADC."""
import logging
import os
import time

import firebase_admin
import psycopg
from firebase_admin import firestore
from psycopg.rows import dict_row


def sync_one(connection, db):
    with connection.transaction():
        row = connection.execute(
            "SELECT * FROM app.subscription_sync WHERE available_at <= now() "
            "ORDER BY available_at LIMIT 1 FOR UPDATE SKIP LOCKED"
        ).fetchone()
        if not row:
            return False
        uid = row["user_id"]
        try:
            if "/" in uid:
                raise ValueError("Invalid account ID")
            # update never recreates a deleted account or changes profile fields.
            db.collection("accounts").document(uid).update(
                {"subscription": row["snapshot"]}, timeout=8, retry=None
            )
        except Exception as exc:
            logging.error("Account sync failed: %s", type(exc).__name__)
            connection.execute(
                "UPDATE app.subscription_sync SET available_at=now()+interval '1 minute' WHERE user_id=%s",
                (uid,),
            )
        else:
            connection.execute("DELETE FROM app.subscription_sync WHERE user_id=%s", (uid,))
        return True


if __name__ == "__main__" and os.getenv("BILLING_FIRESTORE_ENABLED") == "true":
    firebase_admin.initialize_app(options={"projectId": os.environ["FIREBASE_PROJECT_ID"]})
    db = firestore.client()
    while True:
        try:
            with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True, row_factory=dict_row) as conn:
                while True:
                    if not sync_one(conn, db):
                        time.sleep(2)
        except psycopg.Error:
            logging.error("Billing sync database unavailable")
            time.sleep(10)
