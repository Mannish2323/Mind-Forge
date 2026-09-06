# MindForge Security Policy

MindForge is under active development. This document defines the security requirements for the project and explains how to report a suspected vulnerability. It does not claim that every listed control is already deployed or independently audited.

## Security contact

Report suspected security issues privately to [yamplelabs@gmail.com](mailto:yamplelabs@gmail.com).

Use a subject such as `MindForge Security: brief description`. If possible, include:

- The affected page, API, application version, or component
- Clear reproduction steps
- The potential impact
- Non-sensitive supporting evidence
- A safe way to contact you for follow-up

Do not include passwords, access tokens, private keys, payment credentials, or unnecessary personal data in the initial report.

Please do not publish an unaddressed vulnerability before the project maintainers have had a reasonable opportunity to investigate it. Receipt and remediation are handled on a best-effort basis; this document does not promise a response or resolution time.

## Supported versions

MindForge does not yet identify a supported production release in this document. Before launch, this section must be updated with the maintained release or branch policy.

## Responsible testing

Security research must avoid:

- Accessing, changing, or deleting another person's data
- Disrupting the service or degrading availability
- Social engineering, phishing, or physical intrusion
- Uploading malware or executing destructive tests
- Using credentials or data obtained from unrelated sources
- Continuing after sufficient evidence of a vulnerability has been collected

No authorization is granted to test third-party services. Their own terms and reporting policies apply.

## Production security requirements

Before a production launch, the implementation must be reviewed against these requirements:

- Least-privilege access
- Authentication and authorization on protected operations
- Ownership checks for user-controlled records
- Input validation and safe error handling
- HTTPS/TLS for data in transit
- Secure secret storage and rotation procedures
- Database Row Level Security where applicable
- Rate limits and abuse prevention for sensitive or costly endpoints
- Server-side purchase and entitlement verification
- Verified webhook signatures and replay protection
- Minimal, access-controlled logging
- Account deletion and data-retention procedures
- Dependency, backup, recovery, and incident-response processes

Controls should be described as implemented only after they have been verified in the relevant environment.

## Secrets and environment variables

The following must never be committed to the repository or exposed in client-side code:

- Supabase service-role credentials
- AI provider API keys
- Payment-provider secret keys
- Database passwords
- JWT signing secrets
- OAuth client secrets
- Private certificates and signing keys
- Google service-account private keys

Local secrets should be stored in an ignored environment file such as:

```text
.env.local
```

The repository's `.env.example` must contain placeholders only. Variables prefixed with `NEXT_PUBLIC_` are delivered to client code and must never contain privileged credentials.

## API and database requirements

Protected API routes must:

1. Authenticate the caller.
2. Authorize the requested action.
3. Validate the request.
4. Verify record ownership or administrative permission.
5. Apply appropriate usage and rate limits.
6. Return errors that do not expose secrets or internal details.

User-owned database records must be protected by tested authorization rules. If Supabase is used in production, Row Level Security policies must be enabled and tested for both allowed and denied access. Administrative credentials must remain server-only.

Migration `001` is a prototype baseline and its broad `FOR ALL` policies are not a
production security boundary. The locked replacement in
[`002_cross_platform_foundation.sql`](supabase/migrations/002_cross_platform_foundation.sql)
revokes client mutations, uses explicit read policies/column grants, and restricts
ledger/domain functions to `service_role`. Apply it only with the compatible v1 server
and run [`002_foundation_contract.sql`](supabase/tests/002_foundation_contract.sql).

## AI feature requirements

AI endpoints must authenticate and authorize requests, enforce entitlement and usage limits where applicable, validate input, and avoid sending unnecessary personal data to providers. The production privacy notice must identify the actual AI data flow, provider role, retention behavior, and whether prompts, conversations, voice, or audio are stored.

## Payment requirements

Premium access must never be granted solely because a client reports a successful purchase. The server must verify the transaction with the applicable payment platform, validate webhook authenticity, prevent duplicate processing, and update subscription and entitlement records idempotently.

## Logging and privacy

Logs must not contain passwords, tokens, full payment-card data, or unnecessary AI, voice, or personal content. Access to security logs must be restricted, and retention must match the final privacy and incident-response policies.

## Pre-release checklist

- [ ] Supported versions are documented
- [ ] HTTPS is enforced
- [ ] Secrets are stored securely and excluded from the repository
- [ ] Service-role and signing keys are server-only
- [ ] Authentication, authorization, and ownership checks are tested
- [ ] Row Level Security policies are enabled and tested where applicable
- [ ] Admin routes and actions require additional authorization
- [ ] Rate limits and abuse controls are configured
- [ ] Payment verification and webhook handling are tested
- [ ] Dependency and secret scanning are configured
- [ ] Backups and restoration are tested
- [ ] Logging and monitoring exclude sensitive content
- [ ] Account deletion and retention behavior are tested
- [ ] Privacy Policy and Data Safety disclosures match production behavior
- [ ] Third-party services and SDKs are inventoried

## Contact

Security reports: [yamplelabs@gmail.com](mailto:yamplelabs@gmail.com)
