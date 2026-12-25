# FINAB account recovery mail

The login screen exposes `/admin/forgot-password`; reset requests send one-time, 30-minute links to the email already registered on the account. Owners can also send a reset link from the Users section of the dashboard. The token is stored only as a SHA-256 hash, is single-use, and a successful reset revokes the account's existing sessions.

The owner-created account form remains available in the dashboard. New account passwords must be 12–128 characters.

## Production mail settings

The FINAB domain's MX records currently point to Hostinger. Configure the following variables in the private runtime environment (not Git, logs, or chat):

```dotenv
FINAB_SMTP_HOST=smtp.hostinger.com
FINAB_SMTP_PORT=465
FINAB_SMTP_SECURE=true
FINAB_SMTP_USER=contact@finablasolution.cloud
FINAB_SMTP_PASSWORD=<set privately in the server environment>
FINAB_SMTP_FROM=contact@finablasolution.cloud
FINAB_PUBLIC_ORIGIN=https://finablasolution.cloud
```

The mailbox must exist and allow SMTP sending. The application fails closed when `FINAB_SMTP_PASSWORD` is absent; no reset token is exposed in the browser response or server logs. After updating the private environment, recreate the FINAB service and verify delivery to a controlled mailbox before relying on recovery.
