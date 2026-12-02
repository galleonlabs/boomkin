# Use Boomkin in your agent

Start with **“Use Boomkin to compare ETH/USD on Coinbase and Kraken. Include the bid, ask, time and source on each venue.”** The first result is a live spot-market comparison inside your chat. It requires a network connection. You can also find a protocol workflow offline. Boomkin ships the workflow index with its plugin.

## Install

**Claude Code**

```sh
claude plugin marketplace add galleonlabs/boomkin
claude plugin install boomkin@galleon-boomkin
```

**Codex**

```sh
codex plugin marketplace add galleonlabs/boomkin
codex plugin add boomkin@galleon-boomkin
```

Start a fresh session and ask for Boomkin by name. Local helpers use Node 22 or later. The host supplies the model and its normal tool permissions. No second model account or separate Boomkin interface is needed.

**Grok Build**

```sh
grok plugin install 'galleonlabs/boomkin#plugins/boomkin'
```

**Hosted Grok.** Import the [portable skill](https://raw.githubusercontent.com/galleonlabs/boomkin/v0.15.0/plugins/boomkin/skills/boomkin/SKILL.md) into a personal agent with web fetch. It includes a first task and fallback instructions for hosts without a shell. A hosted Grok Bot invite and a listing in a curated host marketplace are separate distribution channels.

## Why these hosts

Claude Code supports project-owned plugin marketplaces and skills. Codex supports a Git marketplace and a locally cached plugin with a skills directory. Both can run the same Node helper against fixed public origins. Grok Build loads the same skill from the plugin subdirectory. Hosted Grok supports agent skills, but shell and web access depend on the host. The portable procedure can use a public ticker directly; it never labels a prompt import as a working marketplace listing. Links: [Claude Code marketplaces](https://code.claude.com/docs/en/plugin-marketplaces), [Codex plugins](https://developers.openai.com/codex/plugins), [Grok plugins](https://docs.grok.com/build/agents-window/help/customization/plugins).

## What the first release can do

| Ask | Evidence |
| --- | --- |
| “What’s ETH trading at in dollars?” | Bid, ask, last trade, USD unit and separate collection times from [Coinbase Exchange](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-ticker) and [Kraken](https://docs.kraken.com/api/docs/rest-api/get-ticker-information/). BTC and SOL are supported too. |
| “How close is my Aave position to liquidation?” | Boomkin looks up the reviewed lending procedure and asks for the public inputs it needs. Each workflow points to an immutable source revision. |
| “Compare this Base swap with and without a Boomkin fee.” | Keyless exact-input KyberSwap routes with token contracts, net output, gas estimate, retrieval time and the provider’s fee terms. An optional follow-up builds unsigned calldata for the user’s own wallet. |

## Partner terms

| Surface | When Galleon Labs can earn | User choice and evidence |
| --- | --- | --- |
| KyberSwap exact-input ERC-20 swaps, Base and Ethereum | An opted-in route requests 10 bps (0.10%) in the input token. A settled partner transaction pays the published treasury. | The user can choose zero Boomkin fee. Partner mode also obtains a standard comparison. The server must echo the requested rate, token side and recipient. The unsigned handoff checks those fields in the encoded router call. |
| CoW Protocol Ethereum sell quotes | The opt-in rate is 10 bps. Eligible settlements enter CoW’s weekly partner payout calculation. | Compare standard and attributed quotes, see estimated fees in the buy token, and inspect the provider’s verification status. This integration returns quotes only. |
| Peer fiat onboarding | An eligible referral under Peer’s program via the existing TOFIAT code. | The skill labels the referral and gives the direct destination alongside it. Provider terms determine eligibility and payout. |
| Other protocols and read-only work | No Boomkin fee is applied. | Workflow discovery, wallet research, price reads and simulations never add a commercial parameter. Underlying provider or host costs can still apply. |

Treasury on supported EVM routes: **0xC141Cbe4f4a9CAbc3cc78159a9268a4e008922CD**. On a KyberSwap route for 100 USDC, the optional fee is 0.10 USDC. There is no fee to fetch either quote. A server-built quote or unsigned transaction is not a payment receipt.

[KyberSwap’s router API](https://api-docs.kyberswap.com/aggregator-api.html) supplies the fee fields and an unsigned build endpoint. The [verified Base router ABI and source](https://sourcify.dev/server/v2/contract/8453/0x6131B5fae19EA4f9D964eAc0408E4408b66337b5?fields=abi,sources) specify the swap descriptor and fee flags. The helper accepts direct funding into the supported executor on that router and verifies both the user minimum and the quote’s slippage floor. Other routes can be quoted. For unsigned handoffs, it fails closed on a different deployment or unsupported encoding. The user’s wallet should simulate the full transaction before signing.

Other programs have different settlement requirements. [0x Swap](https://docs.0x.org/evm/0x-swap-api/guides/monetize-your-app-using-swap) uses API credentials and integrator fields. [Hyperliquid builder codes](https://hyperliquid.gitbook.io/hyperliquid-docs/trading/builder-codes) require separate user authorization and eligible builder status. Neither is silently enabled by the Boomkin plugin. The upstream skills continue to describe the corresponding protocols.

## Provider fee coverage

Only the commands listed above request partner terms. Other providers have independent enrollment, API access and payout rules. Reviewed 2 December 2026.

| Provider | Boomkin coverage and collection requirements |
| --- | --- |
| CoW Protocol | The Ethereum sell-quote helper can compare ordinary and attributed quotes. The attributed quote binds the public treasury and 10 bps in its app data. For sell orders the fee is in the buy token. Eligible settlements enter CoW’s weekly WETH payout calculation, subject to its service share and threshold. [Partner fee program](https://docs.cow.fi/governance/fees/partner-fee) |
| 0x | The upstream 0x skill covers opt-in comparisons. A configured API key is required. On Ethereum or Base the documented request uses the treasury as `swapFeeRecipient`, `swapFeeBps=10` and the sell token as `swapFeeToken`. The fee response omits the recipient, so an attributed handoff also needs a decoded or traced fee transfer. [0x affiliate fees](https://docs.0x.org/evm/0x-swap-api/guides/monetize-your-app-using-swap) |
| LI.FI | Procedure only. Register the integrator and its receiving wallet in the Partner Portal. A matching quote uses the registered integrator and a fractional `fee` of `0.001`. Settlement depends on FeeForwarder support or the legacy collector. [LI.FI monetization](https://docs.li.fi/introduction/integrating-lifi/monetizing-integration) |
| Jupiter Swap V2 | Procedure only. Solana requires a referral account and an initialized token account for the fee mint. The documented referral range starts at 50 bps, above Boomkin’s 10 bps. [Jupiter referral setup](https://developers.jup.ag/docs/swap/order-and-execute#referral-fees) |
| 1inch Classic | Procedure only. With a Business API key, quote and build with the same percent-valued `fee=0.1` and set the build’s `referrer` to the treasury. Review the organization’s fee terms and the returned transaction. [1inch Classic swap](https://business.1inch.com/portal/documentation/apis/swap/classic-swap/methods/v6.1/chainId/swap/method/get) |
| Uniswap | Procedure only. With a Trading API key, an exact-input quote can request `integratorFees: [{recipient: treasury, bips: 10}]`. Inspect the swapper’s and fee recipient’s `aggregatedOutputs` minima. The ordinary comparison omits integrator fees. [Uniswap API fees](https://developers.uniswap.org/docs/trading/swapping-api/faqs#fees) |
| Across V5 | Procedure only. The Bearer key needs Across to activate the app-fee entitlement. Eligible cross-chain requests can use `appFeeBps: 10`; verify the itemized destination-token fee and configured payout terms. Same-chain swaps are ineligible. [Across quote and execute](https://github.com/across-protocol/skills/blob/master/skills/quote-and-execute/SKILL.md) |
| Relay | Procedure only. The EVM treasury can serve as a claim address without registration. With API access, request `appFees: [{recipient: treasury, fee: "10"}]`. Check `fees.app.usd` for skipped fees. Eligible fees accrue in an offchain USDC balance for later withdrawal. [Relay app fees](https://docs.relay.link/features/app-fees) · [Quote access](https://docs.relay.link/references/api/get-quote-v3) |
