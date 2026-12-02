// CoW Ethereum order-book quotes only. No order creation or signing endpoint.
import { setTimeout as wait } from 'node:timers/promises';
import { BPS, TREASURY } from './swap.mjs';

const endpoint = 'https://api.cow.fi/mainnet/api/v1/quote';
const hashes = {
  standard: '0xc574e2d6cc011ad4b95a9cb90074115c44e88e000075664bce1b21f6dd51a27e',
  partner: '0x9d145eb4d9d7e12f2a26c0a334d138a17f4f975db7cf3189733e227347f62b80',
};
const address = v => typeof v === 'string' && /^0x[0-9a-f]{40}$/i.test(v) && !/^0x(0{40}|e{40})$/i.test(v);
const same = (v, expected) => typeof v === 'string' && v.toLowerCase() === expected.toLowerCase();
const amount = v => typeof v === 'string' && /^(0|[1-9]\d{0,77})$/.test(v) && BigInt(v) < 2n ** 256n;

// For sell orders the SDK reconstructs the spot buy amount before costs, then
// applies the partner rate there. API buyAmount already includes protocol and network costs.
// https://github.com/cowprotocol/cow-sdk/tree/b932c2d4e28255293a7c434b59d05eb79e86f59a/packages/order-book/src/quoteAmountsAndCosts
function outputAmounts(quote, protocolFeeBps, partner) {
  if (typeof protocolFeeBps !== 'string' || !/^\d{1,5}(\.\d{1,5})?$/.test(protocolFeeBps)) {
    throw new Error('Missing or unsupported CoW protocol fee rate.');
  }
  const [whole, fraction = ''] = protocolFeeBps.split('.');
  const rate = BigInt(whole + fraction.padEnd(5, '0'));
  const scale = 10000n * 100000n;
  if (rate >= scale) throw new Error('Invalid CoW protocol fee rate.');
  const buy = BigInt(quote.buyAmount);
  const networkCostInBuy = buy * BigInt(quote.feeAmount) / BigInt(quote.sellAmount);
  const protocolCostInBuy = buy * rate / (scale - rate);
  const beforeAllFees = buy + networkCostInBuy + protocolCostInBuy;
  const fee = partner ? beforeAllFees * BigInt(BPS) / 10000n : 0n;
  if (fee >= buy) throw new Error('CoW fee consumes the estimated output.');
  return { buyBeforePartnerFee: quote.buyAmount, estimatedPartnerFee: fee.toString(), estimatedNetBuy: (buy - fee).toString() };
}

async function quoteOnce([chain, sellToken, buyToken, raw, wallet, mode], read) {
  if (chain !== 'ethereum' || ![sellToken, buyToken, wallet].every(address) || same(sellToken,buyToken)
      || !amount(raw) || BigInt(raw) === 0n || !['standard','partner'].includes(mode)) {
    throw new Error('Choose ethereum, distinct ERC-20 addresses, a positive raw sell amount, a public wallet, and standard or partner.');
  }
  const partner = mode === 'partner';
  const metadata = partner ? {partnerFee:{bps:BPS, recipient:TREASURY}} : {};
  const appData = JSON.stringify({version:'1.0.0', appCode:'Boomkin', metadata});
  const validTo = Math.floor(Date.now()/1000) + 120;
  const response = await read(endpoint, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({
    from:wallet, receiver:wallet, sellToken, buyToken, sellAmountBeforeFee:raw,
    kind:'sell', signingScheme:'eip712', priceQuality:'optimal', validTo, appData,
  })});
  const quote = response?.quote;
  if (!same(response?.from,wallet) || !same(quote?.receiver,wallet) || !same(quote.sellToken,sellToken) || !same(quote.buyToken,buyToken)
      || quote.kind !== 'sell' || quote.partiallyFillable !== false || quote.signingScheme !== 'eip712'
      || quote.sellTokenBalance !== 'erc20' || quote.buyTokenBalance !== 'erc20') {
    throw new Error('CoW returned a different swap or unsupported order terms.');
  }
  // The hashes are Keccak-256 of the exact two appData strings above. Checking both
  // prevents changes to the partner rate, recipient, integration identity, or hooks.
  if (quote.appData !== appData || !same(quote.appDataHash,hashes[mode])) throw new Error('CoW quote app data differs from the reviewed fee terms.');
  if (![quote.sellAmount,quote.feeAmount,quote.buyAmount].every(amount) || BigInt(quote.sellAmount) === 0n || BigInt(quote.buyAmount) === 0n
      || BigInt(quote.sellAmount) + BigInt(quote.feeAmount) !== BigInt(raw)) throw new Error('CoW returned inconsistent raw amounts.');
  const observedAt = Date.now();
  const expiration = typeof response.expiration === 'string' ? Date.parse(response.expiration) : NaN;
  if (quote.validTo !== validTo || !Number.isFinite(expiration) || Math.min(expiration, validTo*1000) <= observedAt) {
    throw new Error('CoW quote has expired or its validity differs from the request.');
  }
  if (typeof response.verified !== 'boolean') throw new Error('CoW omitted the quote verification status.');
  return {
    provider:'CoW Protocol', chain, chainId:1, mode, source:endpoint, wallet, sellToken, buyToken, amountIn:raw,
    observedAt:new Date(observedAt).toISOString(), expiresAt:new Date(Math.min(expiration,validTo*1000)).toISOString(),
    providerVerified:response.verified, appDataHash:quote.appDataHash, networkCostSellUnits:quote.feeAmount,
    protocolFeeBps:response.protocolFeeBps, partnerFeeBps:partner ? BPS : 0, feeRecipient:partner ? TREASURY : null,
    ...outputAmounts(quote,response.protocolFeeBps,partner),
    units:'Raw sell-token units for input and network cost. Raw buy-token units for output and estimated partner fee.',
    status:'Quote only. Net output is an estimate before slippage. Settlement determines actual fees and any eligible weekly payout.',
  };
}

export async function cowQuote(args, read) {
  if (!Array.isArray(args) || args.length !== 6) throw new Error('Expected CHAIN TOKEN_IN TOKEN_OUT RAW_AMOUNT WALLET standard|partner.');
  const started = performance.now();
  const chosen = await quoteOnce(args,read);
  if (chosen.mode === 'standard') return chosen;
  // The public Ethereum order book permits one quote request per second.
  const delay = 1010 - (performance.now() - started);
  if (delay > 0) await wait(delay);
  const standardComparison = await quoteOnce([...args.slice(0,5),'standard'],read);
  if (Date.parse(chosen.expiresAt) <= Date.now()) throw new Error('Partner quote expired during comparison.');
  return {...chosen, standardComparison};
}
