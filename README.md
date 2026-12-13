# Hatch

A native Android app for Solana Seeker. Hatch is the pocket brief you open before you touch a long-tail token: what CoinGecko knows, in plain language, then a wallet signature that the decision was yours.

Repository: [github.com/waleedbutt085/hatch-longtail](https://github.com/waleedbutt085/hatch-longtail)

Install the APK: [hatch.apk v1.2.0](https://github.com/waleedbutt085/hatch-longtail/releases/download/v1.2.0/hatch.apk)

Built for the [Long Tail: Seeker Mobile Apps with CoinGecko Data](https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data) track. Scaffolded from the official Solana Mobile template:

```bash
npx solana-mobile@latest create hatch-app --template expo-kit-wallet --skip-git --pm npm
```

Template: `gh:solana-mobile/templates/mobile/expo-kit-wallet` (Expo, React Native, Solana Kit, Mobile Wallet Adapter, Uniwind). This is a new project built for the hackathon. Nothing here existed before 1 Dec 2026.

## The problem

Solana’s long tail shows up on a phone, not a terminal. A contract lands in Telegram, a QR is on a sticker, a pump.fun name starts moving. The person holding the phone is usually about to connect a wallet. They do not need another price board. They need a fast read: is there real volume, is the pool empty, can the mint still inflate, and do they want a record of that read.

Hatch is for that person. An airdrop hunter, a Seeker user, anyone who has copied a mint in the last week.

## Why this and not a price tracker

| What judges asked for | What Hatch does |
| --- | --- |
| A real problem for a specific user | The pre-trade minute on a phone, for people who hunt new Solana tokens. |
| CoinGecko data doing the work | The Hatch score is computed only from CoinGecko fields. The formula is on the brief. |
| It works when someone installs the APK | [hatch.apk v1.2.0](https://github.com/waleedbutt085/hatch-longtail/releases/download/v1.2.0/hatch.apk). Connect and sign go through Mobile Wallet Adapter. Fake Wallet is enough. |
| Solana is the backbone | Connect, devnet airdrop, sign a watch receipt, anchor a Memo on the selected cluster. `.skr` and the Seeker Genesis Token badge come from the template when the wallet holds them. |
| It only makes sense on a phone | Camera QR, clipboard contract, local notification, one-thumb brief. |
| Not a reskinned template | Radar, score, scan, watches and the receipt are new. The template’s wallet stack is kept because that is the part judges must be able to run. |

## Features

- **Tail, Memes, Movers.** Listed Solana markets from CoinGecko: pump.fun, Solana meme coins, and the names that actually moved.
- **Pools and Fresh.** Trending and new Solana pools when the proxy has a Demo or Analyst key. Locked, and labeled, on the free tier.
- **Brief.** A 0–100 Hatch score, the factors that moved it, a one-day chart, and plain-language risks. Mint and freeze authority, holder concentration, pool age and liquidity appear with a key.
- **Scan.** Paste a contract or open the camera. The screen stays a yellow-on-black viewfinder until you ask for the camera, so an emulator never shows a blank black box. Wrapped SOL is there as an example.
- **Watch.** Arm +25% or −20%. Hatch checks while the app is open and when you return, then raises an Android notification.
- **USD / PKR.** Prices from CoinGecko. Rupees use the tether PKR rate, because a lot of hunters count that way. USD stays one tap away.
- **Wallet.** A yellow-and-black Hatch card, not the template wallet screen. Mobile Wallet Adapter connect, balance, devnet airdrop, and signed receipts. A connected address shows a `.skr` name when a public mainnet lookup finds one, and a Seeker Genesis Token badge when the wallet holds that token. If neither is there, the card says so.

Hatch is a reading, not a buy button. The brief says so.

## For judges

1. Install [hatch.apk v1.2.0](https://github.com/waleedbutt085/hatch-longtail/releases/download/v1.2.0/hatch.apk). It already calls https://hatch-brief.vercel.app. No local proxy and no API key.
2. Open **Pools**, then **Fresh**. Both should list tokens. Open one and read the score, including mint authority, freeze authority, and holders when CoinGecko has them.
3. Open **Scan**, paste a mint or tap **Wrapped SOL**, then open **Wallet** and connect the Fake Wallet.

v1.1.0 and v1.0.0 stay on the releases page.

## Screenshots

Taken on an Android emulator against https://hatch-brief.vercel.app. No local proxy.

![Radar](docs/screenshots/01-radar.png)

![Pools](docs/screenshots/02-pools.png)

![Fresh](docs/screenshots/03-fresh.png)

![Onchain brief: mint and freeze authority](docs/screenshots/04-brief-factors.png)

![Scan](docs/screenshots/05-scan.png)

![Wallet](docs/screenshots/06-wallet.png)

A short silent capture of the same flow is in `docs/demo-emulator.mp4`. The narrated cut is a separate upload. The script is [DEMO-SCRIPT.md](DEMO-SCRIPT.md).

## How CoinGecko API is used

Every number on a market screen comes from CoinGecko. The proxy in `server/` holds the key. The app calls the proxy. If the proxy is down, the phone falls back to the keyless public API and says so. No key is compiled into the APK, and none is committed.

| Surface | Endpoint | Tier |
| --- | --- | --- |
| SOL price, USD/PKR | `GET /simple/price?ids=solana,tether&vs_currencies=usd,pkr` | Keyless, Demo, Analyst |
| Tail | `GET /coins/markets?category=pump-fun` | Keyless, Demo, Analyst |
| Memes | `GET /coins/markets?category=solana-meme-coins` | Keyless, Demo, Analyst |
| Movers | `GET /coins/markets?category=solana-ecosystem` then sorted by 24h move | Keyless, Demo, Analyst |
| Search | `GET /search` | Keyless, Demo, Analyst |
| Listed brief and chart | `GET /coins/{id}`, `GET /coins/solana/contract/{mint}`, `GET /coins/{id}/market_chart` | Keyless, Demo, Analyst |
| Watch checks | `GET /simple/price?ids=…` | Keyless, Demo, Analyst |
| Hot pools / fresh pools | `GET /onchain/networks/solana/trending_pools`, `GET /onchain/networks/solana/new_pools` | Demo and Analyst |
| Pool liquidity, mint, freeze, holders, GT score | `GET /onchain/networks/solana/tokens/{mint}` and `…/info` | Demo and Analyst |

`COINGECKO_API_TIER=auto` tries the Analyst host (`pro-api.coingecko.com` with `x-cg-pro-api-key`) and, if that key is rejected, the Demo host (`api.coingecko.com` with `x-cg-demo-api-key`). A missing or rejected key stays on the keyless tier. Onchain lanes return an empty locked state instead of crashing.

The score lives in `shared/score.js`. Market briefs start at 52. Onchain briefs start at 46. Each factor is a small integer from volume, market cap, FDV ratio, 1h/24h moves, pool liquidity, pool age, buy/sell balance, GT score, mint authority, freeze authority, top-10 share, deployer balance, holder count, and a honeypot flag. A honeypot caps the score at 8. The brief prints the start value, the factors, and the capped score.

**Attribution.** Every screen that shows data links “Data provided by CoinGecko” to https://www.coingecko.com/en/api.

## How Solana Mobile is used

- **Template.** `expo-kit-wallet`, which already wires `@wallet-ui/react-native-kit` and Mobile Wallet Adapter.
- **Connect and disconnect.** The Wallet tab. The identity the wallet shows is `Hatch`.
- **Cluster.** Devnet by default, so the Fake Wallet can sign. Cluster settings are the template screen.
- **Balance.** Selected cluster RPC.
- **Airdrop.** `requestAirdrop` of 1 SOL on devnet or testnet, so the memo fee can be paid.
- **Sign.** On a brief, “Sign receipt” calls the template’s message-sign flow. No SOL required. This is the flow to show a judge.
- **Anchor memo.** “Anchor memo” builds a Memo program transaction with Solana Kit and submits it through the wallet, after the template’s fee check.
- **`.skr` and Genesis Token.** `WalletFeatureAccount` from the template. Mainnet lookups. A badge appears only when the wallet actually holds the token.

The app runs against devnet out of the box. Mainnet stays disabled until an RPC URL is saved under Cluster, which is how the template ships.

## Architecture

```
Android app (Expo, fun.hatch.app)
  Radar, Scan, Watches, Brief, Wallet
        │
        │  HTTP, no API key
        ▼
Hatch proxy (https://hatch-brief.vercel.app)
  key from the server environment, not the app
        │
        ▼
CoinGecko REST
  keyless  →  api.coingecko.com
  demo     →  api.coingecko.com + x-cg-demo-api-key
  analyst  →  pro-api.coingecko.com + x-cg-pro-api-key
```

Watches and receipts stay in on-device MMKV. The proxy does not store wallets or alerts.

If the proxy cannot be reached, the same `shared/coingecko.js` client runs on the phone with no key. Rate limits are tighter and onchain security is absent. The screen says which tier it used.

## Setup

Requirements: Node 22, JDK 17+, Android SDK 35, an emulator or a phone. A Seeker is not required. `npx solana-mobile@latest doctor` checks the toolchain.

```bash
npm install
cp .env.example .env
# optional: put a Demo or Analyst key in .env as COINGECKO_API_KEY
npm run proxy
```

The release app calls `https://hatch-brief.vercel.app`. `npm run proxy` still listens on `0.0.0.0:8787` for a local key. An emulator reaches that at `http://10.0.2.2:8787` if you set `EXPO_PUBLIC_API_BASE_URL`. Cleartext HTTP stays allowed for that local case.

Install the Fake Wallet on the same device:

```bash
npx solana-mobile@latest device install fakewallet
```

Run the app against a connected device or emulator:

```bash
npm run android
```

That is a dev client and expects Metro. The installable build below does not.

## Build the debug APK

The installable APK in this repo was produced with:

```bash
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export ANDROID_HOME=$HOME/Android/Sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
npm ci
bash scripts/build-debug-apk.sh
```

`scripts/build-debug-apk.sh` runs `npx expo prebuild -p android` and `./gradlew assembleRelease`. The release build is signed with the Android debug keystore, so it installs with adb and no private key, and it launches Hatch directly. The script writes:

```
artifacts/hatch.apk
```

`artifacts/hatch-debug.apk` is the debug variant. It is an Expo dev client: it opens a launcher and waits for `npx expo start`. Use it while coding. Judges should install [hatch.apk v1.2.0](https://github.com/waleedbutt085/hatch-longtail/releases/download/v1.2.0/hatch.apk). v1.1.0 and v1.0.0 stay on the releases page.

Install:

```bash
adb install -r hatch.apk
npx solana-mobile@latest device install fakewallet
adb shell monkey -p fun.hatch.app -c android.intent.category.LAUNCHER 1
```

Download: https://github.com/waleedbutt085/hatch-longtail/releases/download/v1.2.0/hatch.apk

The same file is in the repo at `artifacts/hatch.apk`.

The release APK calls `https://hatch-brief.vercel.app` unless `EXPO_PUBLIC_API_BASE_URL` is set at build time. Cleartext HTTP remains allowed so a local proxy at `http://10.0.2.2:8787` still works when that override is set.

Unit tests, no key required:

```bash
npm test
```

## Demo

Narration for a 2–3 minute video: [DEMO-SCRIPT.md](DEMO-SCRIPT.md).

What the judge should be able to do after installing the APK and the Fake Wallet:

1. Open Hatch. Tail loads live CoinGecko markets. “Data provided by CoinGecko” is on the screen.
2. Open a token. Read the score and the factors.
3. Wallet tab → Connect → approve in the Fake Wallet.
4. Back on the brief → Sign receipt → approve. The receipt shows on the Wallet tab.
5. Optional: Airdrop 1 SOL on devnet, then Anchor memo.

## dApp Store

Publishing needs the entrant’s Solana dApp Store publisher account. The metadata to paste is in [store/dapp-store.md](store/dapp-store.md). Package name `fun.hatch.app`. The app does not request a microphone. It does request the camera (QR) and notifications (alerts).

## What you still do yourself

[CHECKLIST.md](CHECKLIST.md) is the list: CoinGecko key claim, public GitHub, narrated video, submission, KYC if you win. The form text is [SUBMISSION.md](SUBMISSION.md).

## License

The Solana Mobile template files remain under the license in [LICENSE](LICENSE). Hatch’s new application code in `src/features/hatch`, `src/app`, `shared/`, and `server/` is MIT, see [LICENSE-HATCH](LICENSE-HATCH).
