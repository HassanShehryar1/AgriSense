"""Sends password reset codes by email (AG-36 / AU-06), using any SMTP account.

Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and SMTP_FROM in .env.
"""
import logging
import os
import smtplib
import ssl
from email.message import EmailMessage

logger = logging.getLogger(__name__)
TIMEOUT_SECONDS = 15


def email_configured() -> bool:
    return bool(os.environ.get("SMTP_HOST", "").strip())


def build_message(to: str, code: str, minutes: int) -> EmailMessage:
    msg = EmailMessage()
    msg["Subject"] = "AgriSense password reset code"
    msg["From"] = os.environ.get("SMTP_FROM", "").strip() or os.environ.get("SMTP_USER", "")
    msg["To"] = to
    msg.set_content(
        f"Your AgriSense password reset code is: {code}\n"
        f"It works once and expires in {minutes} minutes.\n"
        "If you did not ask for this, ignore this email.\n\n"
        f"آپ کا ایگری سینس پاس ورڈ ری سیٹ کوڈ: {code}\n"
        f"یہ کوڈ {minutes} منٹ میں ختم ہو جائے گا۔\n"
        "اگر آپ نے یہ درخواست نہیں کی تو اس ای میل کو نظر انداز کریں۔\n"
    )
    return msg


def send_reset_code(to: str, code: str, minutes: int) -> None:
    """Runs after the response is sent. A failure is logged, never the code itself."""
    try:
        msg = build_message(to, code, minutes)
        host = os.environ["SMTP_HOST"].strip()
        port = int(os.environ.get("SMTP_PORT", "587"))
        context = ssl.create_default_context()
        if port == 465:
            server = smtplib.SMTP_SSL(host, port, timeout=TIMEOUT_SECONDS, context=context)
        else:
            server = smtplib.SMTP(host, port, timeout=TIMEOUT_SECONDS)
        with server:
            if port != 465:
                server.starttls(context=context)
            user = os.environ.get("SMTP_USER", "").strip()
            if user:
                server.login(user, os.environ.get("SMTP_PASSWORD", ""))
            server.send_message(msg)
    except Exception as e:
        logger.error("Password reset email could not be sent (%s)", type(e).__name__)
