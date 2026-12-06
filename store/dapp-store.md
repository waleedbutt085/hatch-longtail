# Solana dApp Store listing

Ready to paste once you have a publisher account. This file is not a store submission.

| Field | Value |
| --- | --- |
| Name | Hatch |
| Package | `fun.hatch.app` |
| Version | 1.0.0 |
| Platform | Android |
| Category | Finance / DeFi |
| Short | Brief a Solana token before you touch it. |
| Website | your public repo or a landing page |
| Support contact | your email |

## Description

Hatch is a native Android app for Solana Seeker. It reads CoinGecko — listed Solana markets and, with your own API key on a proxy you run, onchain pool liquidity, mint authority, freeze authority and holder concentration — and turns that into a plain-language brief. Scan a QR or paste a contract, arm a phone alert, connect with Mobile Wallet Adapter, and sign a watch receipt.

Hatch does not execute swaps. It does not custody funds. Signing a receipt or a memo is an explicit wallet approval.

Data provided by CoinGecko. https://www.coingecko.com/en/api

## Permissions to declare

- Internet, to reach the Hatch proxy or CoinGecko’s keyless API.
- Camera, to read a token QR code. No microphone.
- Notifications, for price alerts the user arms.

## Reviewer notes

- Wallet flow: Mobile Wallet Adapter. Devnet by default. Fake Wallet or any MWA wallet.
- The CoinGecko key is not in the binary. Reviewers can run the app on the keyless tier with no key, or point Settings at a proxy.
- Seeker Genesis Token and `.skr` render only when the connected wallet holds them. They are read from mainnet by the official template code.

## Assets already in the repo

- Icon: `assets/images/icon.png`
- Screenshots: `docs/screenshots/`
