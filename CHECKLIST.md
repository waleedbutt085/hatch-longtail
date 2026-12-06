# What Waleed still has to do

The app, the proxy, the debug APK, the screenshots, the silent emulator capture, the tests, and the form text are in this repo. These items need your accounts, and a leaked key or a private repo will get the entry thrown out.

Deadlines, Asia/Karachi:

- **CoinGecko Analyst key:** 13 Dec 2026, 4:59 AM PKT. That is 12 Dec 2026, 23:59 UTC. After this the complimentary key is gone.
- **Submit the project:** 16 Dec 2026, 4:59 AM PKT. That is 15 Dec 2026, 23:59 UTC.

## Accounts and the key

1. Join the hackathon on Superteam Earn and open the [Seeker track](https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data). Confirm you are eligible under Superteam’s terms and CoinGecko’s regional rules.
2. Claim the complimentary Analyst key from the access form linked on that page, before the key deadline. Use the email you can still read on 22 Dec.
3. Copy `.env.example` to `.env`. Put the key in `COINGECKO_API_KEY`. Leave `COINGECKO_API_TIER=auto`. Do not commit `.env`. Do not paste the key into the app, the README, or a screenshot.
4. Restart `npm run proxy`. Settings → Test proxy in the app should say the tier is analyst and that onchain briefs are unlocked. Open Pools and confirm tokens appear.

## Make the repo public, under your GitHub

5. This working copy is a private Origin draft, not your public submission repo. Create a public GitHub repo you own, push this project to it, and use that URL on the form.
6. Before the push, run `git status` and confirm `.env` is not included. Search the tree for the key string once.
7. Optional but clearer for judges: a GitHub release whose asset is `artifacts/hatch-debug.apk`, and link that release from the README.

## The video

8. Install the APK and the Fake Wallet on an emulator or a phone. `npx solana-mobile@latest device install fakewallet`.
9. Record up to 3 minutes using [DEMO-SCRIPT.md](DEMO-SCRIPT.md). The recording must show connect and sign, not just prices. Upload it public on YouTube, Loom, or X. A private link is a missed entry.
10. `docs/demo-emulator.mp4` is a silent capture you can cut from. Your narrated upload is the one that counts.

## Submit once, on this track only

11. Paste [SUBMISSION.md](SUBMISSION.md) into the Earn form. Fill in the GitHub URL, the video URL, and your X handle.
12. Do not also enter Hatch in Consumer Apps. One project, one track.
13. Post progress on X and tag `@solanamobile`, `@coingecko_api`, and `@superteam`. The listing asks for this. It is not a substitute for the form.

## If you place

14. USDC and Seeker devices are paid or shipped by Solana Mobile after KYC. Plan prizes are applied to your own CoinGecko account. They are not cash. Devices ship only where Seeker shipping exists.
15. Winners are announced by 22 Dec 2026.

## Optional, for the bonus

16. dApp Store publishing needs your publisher account. The blurb, package name, and permissions are in [store/dapp-store.md](store/dapp-store.md). Submitting there is bonus, not a requirement to enter.

## Do not

- Commit or ship the API key. A leaked key takes the entry out.
- Wrap a website and call it the app. This build is the Expo native template. Keep it that way.
- Claim the memo landed if the devnet airdrop failed. The signed message is enough, and the script says to be honest about the faucet.
