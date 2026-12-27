# Security

Pi extensions execute trusted code with the host's privileges. Review the source and pin a verified commit. The runtime reads its bundled policy. It does not invoke a shell, contact external services, collect telemetry or save user state. Pi itself still sends model requests and can persist prompt history.

Security fixes target the current development branch and latest supported release. Report vulnerabilities privately using GitHub's **Report a vulnerability** option when enabled. If unavailable, request a private reporting channel in an issue without describing the vulnerability. Never publish credentials, private transcripts or sensitive reproduction data.
