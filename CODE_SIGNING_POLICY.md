# Code Signing Policy

**Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).**

This policy describes how official release binaries of **HukumApa** (an open-source, offline-first Indonesian law and Constitutional Court decision reader licensed under GPL-3.0) are built, verified, and signed.

## 1. Status

Official Windows release binaries are intended to be signed using the SignPath Foundation open-source code signing certificate. *(Note: SignPath Foundation application is currently pending; releases prior to approval remain unsigned for Windows SmartScreen while retaining Tauri updater cryptographic verification.)*

## 2. Scope of Signed Artifacts

Signing is strictly restricted to official production Windows release installers built from tagged releases on `main`:

- **Signed artifacts:** Windows 64-bit NSIS installers (`HukumApa_*_x64-setup.exe`).
- **Excluded artifacts:** Pull request builds, debug builds, unofficial forks, local developer builds, and non-Windows artifacts (such as macOS `.dmg` / `.app` bundles and `.hukumapa` data archives) are never submitted to SignPath.

## 3. Build & Release Pipeline

1. **Public Open-Source Code:** Every release is built exclusively from the public repository [`bulabul14/HukumApa-Pack`](https://github.com/bulabul14/HukumApa-Pack) under the [GPL-3.0](aplikasi/LICENSE) license. No proprietary components are included.
2. **Automated CI/CD Only:** Release binaries are compiled exclusively on GitHub-hosted runners via [`.github/workflows/release.yml`](.github/workflows/release.yml). Binaries built on local machines are never signed.
3. **Origin & Provenance Verification:** SignPath independently verifies via GitHub that submitted artifacts originate from the official GitHub Actions release workflow on `bulabul14/HukumApa-Pack`.
4. **Hardware Security Module (HSM):** The Windows code signing private key is managed exclusively by SignPath on an HSM; project maintainers never have direct access to the certificate private key.
5. **Updater Signature Integrity:** When both SignPath code signing and Tauri auto-updater signing (`TAURI_SIGNING_PRIVATE_KEY`) are active, the Windows installer is signed by SignPath first, and the Tauri updater signature (`.sig`) is generated from the SignPath-signed binary so end-user integrity verification matches byte-for-byte.

## 4. Team Roles & Responsibilities

All maintainers with write, release, or signing-approval privileges enforce Multi-Factor Authentication (MFA) on both GitHub and SignPath:

- **Committers & Reviewers:** `@bulabul14`, `@ibnuasyi` — author and review source changes, run automated CI tests (`cargo test`), and tag releases.
- **Approvers:** `@bulabul14`, `@ibnuasyi` — manually verify build provenance and approve release signing requests on SignPath. Unattended or automated signing approval is disabled.

## 5. Privacy Policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

Specifically:

- **Offline-first by design:** All installed regulations, Constitutional Court decisions, full-text search indexes, reading history, bookmarks, highlights, and user notes are stored strictly locally on the user's computer (`perpustakaan.sqlite`) and are never transmitted anywhere.
- **No telemetry or analytics:** HukumApa collects zero usage analytics, crash telemetry, or tracking identifiers.
- **Explicit network actions only:** Network connections occur only when the user opens the package manager to fetch/update regulation packages (`paket/katalog.json` and SHA-256 verified `.json.gz` files), clicks to check/install an application update, clicks an external official PDF link (`peraturan.bpk.go.id`, `jdih.setneg.go.id`, `mkri.id`), or opens a pre-filled GitHub issue form in their browser.
- **Local MCP mode (`hukumapa --mcp`):** Operates strictly read-only over local `stdin`/`stdout` with no network ports opened.

## 6. Verifying Official Signatures

Once SignPath Foundation signing is active, users can verify any official Windows installer:

1. Right-click the downloaded `.exe` installer and open **Properties**.
2. Open the **Digital Signatures** tab and confirm **SignPath Foundation** is listed as the signer.
3. Or verify from PowerShell:

```powershell
Get-AuthenticodeSignature .\HukumApa_0.4.9_x64-setup.exe
```
