# Security Policy

## Supported Versions

Security fixes are provided for the latest release of **HukumApa** built from the `main` branch of [`bulabul14/HukumApa-Pack`](https://github.com/bulabul14/HukumApa-Pack).

## Reporting a Vulnerability

If you discover a security vulnerability in HukumApa (for example in package verification, PDF rendering, updater signature checks, or the local `--mcp` stdio server):

1. **Do not** disclose the issue publicly in a GitHub Issue before it is assessed.
2. Report it privately using GitHub **Security Advisories** (*Security -> Advisories -> Report a vulnerability*) on [`bulabul14/HukumApa-Pack`](https://github.com/bulabul14/HukumApa-Pack/security/advisories).
3. Include steps to reproduce, affected version, and potential impact. Maintainers aim to acknowledge reports within 7 days.

## Integrity & Supply-Chain Safeguards

- **Package integrity:** Every regulation and Constitutional Court decision package (`.json.gz`) is verified against its SHA-256 checksum in `paket/katalog.json` before installation.
- **Updater verification:** Application auto-updates require a valid cryptographic signature matching the embedded public key in `aplikasi/src-tauri/tauri.conf.json`.
- **Official domain allowlist:** External PDF links opened from the reader are restricted to verified official Indonesian government and court domains.
- **Code signing:** See [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md) for our Windows code signing policy and privacy commitments.
