# Security policy

Please do not post secrets, personal data or working exploit payloads in public issues.

Use this repository’s **Security → Report a vulnerability** option when available. If private reporting is not enabled, contact the repository owner through their GitHub profile to arrange a private channel; do not disclose the vulnerability publicly while arranging contact. The owner must enable private reporting and define a monitored security contact before a broader launch.

Reports should identify the affected route/version, impact and minimal reproduction using synthetic data. Do not scan or flood upstream suppliers, access another person's data, or test destructive requests against production.

## Operational checklist

- Enforce shared edge/firewall rate limits for public proxy routes, with appropriate allowances for score polling and image requests. In-memory counters are not a distributed protection.
- Enable dashboard/GitHub 2FA, dependency alerts and uptime/error monitoring.
- Review hosting log retention and privacy notices; verify production headers separately.
- Keep `.env` files and private audits out of Git. Ignoring a file does not remove previous commits; rotate any previously exposed secret.
- Deploy from the lockfile, review install scripts, and test a preview before promotion. Roll back using Vercel deployment history if necessary.

This is a public, credential-free read-only cricket application. Wildcard CORS on its public backend does not grant authenticated access. No accounts, database writes, payments, uploads, AI inference or webhooks are implemented. Reassess security before adding any of these.
