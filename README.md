# Aleya Multidevice

**WhatsApp Multi-Device Bot**  
Developer: **Rappsxyz**  
Version: **1.0.0**

Aleya is being rebuilt from the supplied modular bot source. Its user-facing identity, menu system, configuration experience, and documentation are being redesigned as a separate product.

## Requirements

- Node.js 22 or newer
- npm
- A WhatsApp account for pairing
- Optional API credentials for features that use external providers

## Setup

1. Install dependencies with `npm install`.
2. Edit `config.js` and set the owner number.
3. Set `session.pairingNumber` to the WhatsApp number to pair, or leave it empty if the startup flow asks for it.
4. Start with `npm start`.

## Configuration

The main configuration is in `config.js`. Keep API keys and session credentials private; never commit real secrets.

## Migration status

The source is being migrated in batches. A file appearing in this repository does not automatically mean its command has passed runtime tests. Features that depend on external APIs may require provider credentials and can break if upstream services change.

## Dependency notices

The WhatsApp transport package retained for this build is the Elaina Baileys fork:
`@rexxhayanasi/elaina-baileys`.

Third-party packages retain their own license and copyright notices. Preserve required upstream notices when redistributing their code.
