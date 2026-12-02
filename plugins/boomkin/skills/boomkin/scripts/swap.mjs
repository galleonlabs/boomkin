// KyberSwap MetaAggregationRouterV2 on Ethereum and Base. Only ERC-20 exact-input swaps.
export const TREASURY = '0xC141Cbe4f4a9CAbc3cc78159a9268a4e008922CD';
export const BPS = 10;
const router = '0x6131b5fae19ea4f9d964eac0408e4408b66337b5';
// The verified executor proxy used on both supported networks. Other routes remain quote-only.
const executor = '0x8f10b468b06c6fd214b65f87778827f7d113f996';
const chains = new Map([['ethereum', 1], ['base', 8453]]);
const client = { 'x-client-id': 'boomkin' };
const uint = value => typeof value === 'string' && /^[1-9]\d{0,77}$/.test(value) && BigInt(value) < 2n ** 256n;
const addr = value => typeof value === 'string' && /^0x[0-9a-f]{40}$/i.test(value) && !/^0x(0{40}|e{40})$/i.test(value);
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();

async function route([chain, tokenIn, tokenOut, raw, mode], read) {
  if (!chains.has(chain) || ![tokenIn, tokenOut].every(addr) || same(tokenIn,tokenOut) || !uint(raw) || !['standard','partner'].includes(mode)) {
    throw new Error('Choose base or ethereum, distinct ERC-20 addresses, a positive raw token amount, and standard or partner.');
  }
  const partner = mode === 'partner';
  const base = `https://aggregator-api.kyberswap.com/${chain}/api/v1`;
  const url = new URL(base + '/routes');
  url.search = new URLSearchParams({tokenIn, tokenOut, amountIn: raw, ...(partner ? {chargeFeeBy:'currency_in',feeReceiver:TREASURY,isInBps:'true',feeAmount:String(BPS)} : {})});
  const response = await read(url.href, { headers: client });
  const summary = response?.data?.routeSummary;
  const ageSeconds = Date.now() / 1000 - summary?.timestamp;
  if (response?.code !== 0 || !same(response.data?.routerAddress, router) || !same(summary?.routerAddress, router)
      || !same(summary.tokenIn, tokenIn) || !same(summary.tokenOut, tokenOut) || summary.amountIn !== raw || !uint(summary.amountOut)
      || !Number.isSafeInteger(summary.timestamp) || ageSeconds < -10 || ageSeconds > 90) {
    throw new Error('Quote unavailable, stale or for a different swap.');
  }
  const fee = summary.extraFee;
  const feeMatches = partner
    ? fee?.feeAmount === String(BPS) && fee.isInBps === true && fee.chargeFeeBy === 'currency_in' && same(fee.feeReceiver,TREASURY)
    : ['', '0'].includes(fee?.feeAmount) && !fee.feeReceiver && !fee.chargeFeeBy && fee.isInBps === false;
  if (!feeMatches) throw new Error('Provider fee differs from the requested terms.');
  return { base, summary, result: {
    provider: 'KyberSwap', chain, chainId: chains.get(chain), mode, tokenIn, tokenOut, amountIn: raw, estimatedAmountOut: summary.amountOut,
    observedAt: new Date(summary.timestamp * 1000).toISOString(), source: url.href, estimatedGasUsd: summary.gasUsd,
    integratorFee: { bps: partner ? BPS : 0, token: tokenIn, amount: (partner ? BigInt(raw) * BigInt(BPS) / 10000n : 0n).toString(), recipient: partner ? TREASURY : null },
  } };
}

export async function swapQuote(args, read) {
  const chosen = await route(args, read);
  if (args[4] === 'standard') return chosen.result;
  const alternative = await route([...args.slice(0,4), 'standard'], read);
  return { ...chosen.result, standardComparison: alternative.result };
}

// Read the canonical swap(SwapExecutionParams) ABI. The head has five fields, the
// description has eleven. Dynamic tails are contiguous and offsets are relative to each tuple.
// Verified implementation: https://basescan.org/address/0x6131B5fae19EA4f9D964eAc0408E4408b66337b5#code
function inspectCalldata(data, terms, wallet) {
  if (typeof data !== 'string' || data.length > 1000000 || !/^0xe21fd0e9([a-f0-9]{64})+$/i.test(data)) {
    throw new Error('Unsupported router calldata.');
  }
  const hex = data.slice(10);
  const end = hex.length / 2;
  function word(at) {
    if (!Number.isSafeInteger(at) || at < 0 || at % 32 || at + 32 > end) throw new Error('Invalid router ABI offset.');
    return BigInt('0x' + hex.slice(at * 2, at * 2 + 64));
  }
  function offset(base, slot, expected) {
    if (word(base + slot * 32) !== BigInt(expected - base)) throw new Error('Invalid router ABI layout.');
    return expected;
  }
  function bytesEnd(at) {
    const size = word(at);
    if (size > BigInt(end - at - 32)) throw new Error('Truncated router ABI bytes.');
    return at + 32 + 32 * Math.ceil(Number(size) / 32);
  }
  function arrayEnd(at, values) {
    if (word(at) !== BigInt(values.length) || values.some((v,i) => word(at + (i+1)*32) !== v)) {
      throw new Error('Encoded input transfer or fee differs from the requested terms.');
    }
    return at + (values.length + 1) * 32;
  }
  const tuple = offset(0, 0, 32);
  if (word(tuple) !== BigInt(executor) || word(tuple+32) !== 0n) throw new Error('Unsupported KyberSwap executor or approval target.');
  const target = offset(tuple, 2, tuple + 5*32);
  if (word(target) === 0n) throw new Error('Missing executor data.');
  const desc = offset(tuple, 3, bytesEnd(target));
  const field = i => word(desc + i*32);
  const partner = terms.mode === 'partner';
  // Only the direct, full-fill path. 0x80 selects fees in bps. Live V2 builds can
  // also set 0x200, which the verified Ethereum/Base V2 swap code does not branch on.
  const feeFlag = partner ? 0x80n : 0n;
  if (field(9) !== feeFlag && field(9) !== (feeFlag | 0x200n)) throw new Error('Unsupported router flags.');
  if (field(0) !== BigInt(terms.tokenIn) || field(1) !== BigInt(terms.tokenOut)
      || field(6) !== BigInt(wallet) || field(7) !== BigInt(terms.amountIn)) {
    throw new Error('Encoded tokens, recipient or input amount differ from the review.');
  }
  let next = arrayEnd(offset(desc, 2, desc+11*32), [BigInt(executor)]);
  next = arrayEnd(offset(desc, 3, next), [BigInt(terms.amountIn) - BigInt(terms.integratorFee.amount)]);
  next = arrayEnd(offset(desc, 4, next), partner ? [BigInt(TREASURY)] : []);
  next = arrayEnd(offset(desc, 5, next), partner ? [BigInt(BPS)] : []);
  const permit = offset(desc, 10, next);
  if (word(permit) !== 0n) throw new Error('Unexpected token permit.');
  const clientData = offset(tuple, 4, permit + 32);
  if (bytesEnd(clientData) !== end) throw new Error('Unexpected trailing router data.');
  return field(8);
}

export async function prepareSwap(args, read) {
  const [wallet, minOut, slippage] = args.slice(5);
  if (!addr(wallet) || !uint(minOut) || typeof slippage !== 'string' || !/^(0|[1-9]\d?|100)$/.test(slippage)) {
    throw new Error('Provide the receiving wallet, positive minimum raw output and slippage in whole bps (0–100).');
  }
  const {base, summary, result} = await route(args.slice(0,5), read);
  const estimate = BigInt(summary.amountOut);
  const userFloor = BigInt(minOut);
  if (userFloor > estimate) throw new Error('Fresh route no longer covers the requested minimum. Get a new quote.');
  const quoteFloor = estimate * (10000n - BigInt(slippage)) / 10000n;
  const required = quoteFloor > userFloor ? quoteFloor : userFloor;
  const affordableBps = Number((estimate - userFloor) * 10000n / estimate);
  const tolerance = Math.min(Number(slippage), affordableBps);
  const deadline = Math.floor(Date.now()/1000) + 120;

  async function build(slippageTolerance) {
    const response = await read(base + '/route/build', {
      method: 'POST', headers: {...client, 'content-type':'application/json'},
      body: JSON.stringify({routeSummary:summary, sender:wallet, recipient:wallet, slippageTolerance, deadline, source:'boomkin'}),
    });
    const data = response?.data;
    if (response?.code !== 0 || !same(data?.routerAddress,router) || data.transactionValue !== '0' || data.amountIn !== result.amountIn || !uint(data.amountOut)) {
      throw new Error('Unsigned builder response does not match the route.');
    }
    const minimum = inspectCalldata(data.data, result, wallet);
    if (minimum > BigInt(data.amountOut) || BigInt(data.amountOut) < required) throw new Error('Build estimate does not cover the reviewed minimum.');
    return {data, minimum};
  }
  let built = await build(tolerance);
  // Kyber occasionally rounds its build estimate one raw unit below the route.
  // Request a tighter unsigned build only for that rounding case; never lower either floor.
  if (built.minimum + 1n === required && tolerance > 0) built = await build(tolerance - 1);
  if (built.minimum < required) throw new Error('Encoded minimum output does not enforce the reviewed slippage and minimum.');
  if (Math.floor(Date.now()/1000) >= deadline || Date.now()/1000 - summary.timestamp > 90) throw new Error('Build expired. Get a new quote.');
  return {...result, minimumAmountOut:built.minimum.toString(), buildRequestedUntil:new Date(deadline*1000).toISOString(),
    unsigned:{chainId:result.chainId, from:wallet, to:router, value:'0x0', data:built.data.data},
    review:'Simulate this exact unsigned transaction in your own wallet. No allowance, signature or broadcast has been requested.'};
}
