# Superteam Earn submission

Paste this into the Long Tail: Seeker Mobile Apps with CoinGecko Data form. The repo and APK links are set. Replace the two `FILL IN` lines after you upload the video and confirm your X handle. Do not also submit Hatch to Consumer Apps.

---

**Project name**

Hatch

**Track**

Long Tail: Seeker Mobile Apps with CoinGecko Data

**One line**

Hatch is a native Solana Seeker app that briefs a long-tail token from CoinGecko before you connect a wallet, then lets you sign that read with Mobile Wallet Adapter.

**What it is**

Solana’s long tail shows up on a phone: a contract in Telegram, a QR at a meetup, a pump.fun name that just started moving. Hatch is the pocket brief for that minute. It scores listed Solana markets and, with a CoinGecko key, onchain pools. You scan or paste a mint, arm a phone alert, connect a wallet, and sign a watch receipt. It is a reading, not a buy button.

**How CoinGecko API is used**

CoinGecko is the product, not a price widget. The Hatch score is computed only from CoinGecko fields (volume, market cap, FDV, 1h/24h change, and with a key: pool liquidity, pool age, GT score, mint authority, freeze authority, holder concentration, deployer balance, honeypot). The factors are shown on the brief. Endpoints: `/coins/markets` for pump.fun, Solana memes and the Solana ecosystem, `/coins/{id}` and `/coins/solana/contract/{mint}`, `/coins/{id}/market_chart`, `/simple/price` for SOL, USD and PKR, `/search`, and with a Demo or Analyst key `/onchain/networks/solana/trending_pools`, `/new_pools`, and token plus token info. The free tier degrades on purpose: Pools and Fresh lock, and the brief says the security fields are missing. Every screen links “Data provided by CoinGecko” to https://www.coingecko.com/en/api.

The key lives only in the Hatch proxy (`server/`). It is not in the APK and not in git. `.env.example` is in the repo.

**How Solana is used**

Native Android app from `npx solana-mobile@latest create --template expo-kit-wallet`. Mobile Wallet Adapter connect, balance, devnet airdrop, sign-message watch receipt, and a Memo transaction signed and sent through the wallet. Cluster default is devnet so the Fake Wallet flow works for judges. `.skr` and the Seeker Genesis Token badge use the template’s mainnet lookups when the connected wallet holds them.

**Why it belongs on a phone**

Camera QR, clipboard contract, Android notification, one-thumb brief. A desktop dashboard does not do those.

**Repo**

https://github.com/waleedbutt085/hatch-longtail

**APK**

https://github.com/waleedbutt085/hatch-longtail/releases/download/v1.0.0/hatch.apk

Release build, signed with the debug keystore, so it installs and launches with no Metro server. `artifacts/hatch-debug.apk` in the repo is the Expo dev-client build.

**Demo video**

FILL IN — public YouTube, Loom, or X link, under 3 minutes, showing connect and sign on an emulator with the Fake Wallet, a phone, or a Seeker.

**Builder**

Waleed. X: FILL IN. Pakistan.

**Built during the hackathon**

Yes. New project. Scaffolded from the official Expo Kit Wallet template during the Long Tail build window. Not entered in any other track.
