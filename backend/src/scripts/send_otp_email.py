import smtplib
import sys
import os


def send_email(to_email: str, otp: str, from_email: str, from_password: str) -> None:
    try:
        smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
        smtp_port = int(os.getenv("SMTP_PORT", "587"))

        with smtplib.SMTP(smtp_host, smtp_port) as smtp:
            smtp.starttls()
            smtp.login(from_email, from_password)

            message = f"""From: Clio's Gambit <{from_email}>
To: {to_email}
Subject: Your One-Time Password (OTP)

Your OTP for Clio's Gambit is: {otp}

This code will expire in 10 minutes.
"""
            smtp.sendmail(from_email, to_email, message)
            print("Email sent successfully.")
    except smtplib.SMTPAuthenticationError:
        print(
            "Authentication error: Check your email and app password.",
            file=sys.stderr,
        )
        sys.exit(1)
    except Exception as exc:
        print(f"An error occurred: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: send_otp_email.py <recipient_email> <otp>", file=sys.stderr)
        sys.exit(1)

    recipient_email = sys.argv[1]
    otp_value = sys.argv[2]

    gmail_user = os.getenv("GMAIL_USER")
    gmail_pass = os.getenv("GMAIL_APP_PASS")

    if not gmail_user or not gmail_pass:
        print(
            "Email credentials are not set in environment variables.",
            file=sys.stderr,
        )
        sys.exit(1)

    send_email(recipient_email, otp_value, gmail_user, gmail_pass)

