import { expect, test } from 'bun:test';

const helper = new URL('../plugins/boomkin/skills/boomkin/scripts/swap.mjs', import.meta.url);
const { swapQuote, prepareSwap, TREASURY } = await import(helper.href);
const router = '0x6131b5fae19ea4f9d964eac0408e4408b66337b5';
const executor = '0x8f10b468b06c6fd214b65f87778827f7d113f996';
const input = '0x' + 'a'.repeat(40), output = '0x' + 'b'.repeat(40), wallet = '0x' + 'c'.repeat(40);
const amount = '100000000', estimate = '10000';
const args = (mode = 'partner', min = '1') => ['base', input, output, amount, mode, wallet, min, '50'];
const word = (v: string | number) => BigInt(v).toString(16).padStart(64, '0');
const words = (values: (string | number)[]) => values.map(word).join('');
const vector = (values: (string | number)[]) => word(values.length) + words(values);

function encoded(partner: boolean, patches: Record<string,string|number> = {}) {
  const f = {
    min:9950, flags:partner?0x280:0x200, executor, approval:0, src:input, dst:output,
    wallet, amount, sourceReceiver:executor, sourceAmount:partner?'99900000':amount,
    feeReceiver:TREASURY, feeAmount:10, permitLength:0, ...patches,
  };
  // The opaque executor payload is a one-byte placeholder. Fixtures never execute on a chain.
  const opaque = word(1) + 'ff'.padEnd(64, '0');
  const tails = [vector([f.sourceReceiver]), vector([f.sourceAmount]), vector(partner?[f.feeReceiver]:[]), vector(partner?[f.feeAmount]:[]), word(f.permitLength)];
  let cursor = 11 * 32;
  const offsets = tails.map(tail => { const offset = cursor; cursor += tail.length/2; return offset; });
  const desc = words([f.src, f.dst, ...offsets.slice(0, 4), f.wallet, f.amount, f.min, f.flags, offsets[4]!]) + tails.join('');
  const targetOffset = 5*32, descOffset = targetOffset + opaque.length/2;
  return '0xe21fd0e9' + word(32) + words([f.executor, f.approval, targetOffset, descOffset, descOffset+desc.length/2]) + opaque + desc + word(0);
}

function provider(options: {
  quote?: Record<string, unknown>, build?: Record<string, unknown>, code?: number,
  makeData?: (partner: boolean, bps: number) => string,
} = {}) {
  const requests: {url:URL, body?:Record<string,any>}[] = [];
  const read = async (address:string, init:RequestInit) => {
    const url = new URL(address);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    requests.push({url, body});
    if (body) {
      const partner = body.routeSummary.extraFee.isInBps;
      return {code:options.code ?? 0, data:{routerAddress:router, transactionValue:'0', amountIn:amount,
        amountOut:estimate, data:options.makeData?.(partner,body.slippageTolerance) ?? encoded(partner), ...options.build}};
    }
    const partner = url.searchParams.has('feeReceiver');
    return {code:options.code ?? 0,data:{routerAddress:router,routeSummary:{routerAddress:router,tokenIn:input,tokenOut:output,
      amountIn:amount,amountOut:estimate,timestamp:Math.floor(Date.now()/1000),gasUsd:'0.01',
      extraFee:partner?{feeAmount:'10',feeReceiver:TREASURY,isInBps:true,chargeFeeBy:'currency_in'}:{feeAmount:'',feeReceiver:'',chargeFeeBy:'',isInBps:false},...options.quote}}};
  };
  return {read,requests};
}

test('quotes disclose distinct comparable routes and omit attribution from standard requests', async () => {
  const {read,requests} = provider();
  const quote = await swapQuote(args().slice(0,5),read);
  expect(quote.integratorFee).toEqual({bps:10,token:input,amount:'100000',recipient:TREASURY});
  expect(quote.standardComparison.integratorFee).toEqual({bps:0,token:input,amount:'0',recipient:null});
  expect(requests[0]!.url.searchParams.get('feeReceiver')).toBe(TREASURY);
  expect(requests[0]!.url.searchParams.get('feeAmount')).toBe('10');
  expect([...requests[1]!.url.searchParams.keys()].sort()).toEqual(['amountIn','tokenIn','tokenOut']);
});

test('returns verified standard and partner builds and preserves the public wallet and zero native value', async () => {
  for (const mode of ['standard','partner']) {
    const p = provider();
    const result = await prepareSwap(args(mode),p.read);
    expect(result.minimumAmountOut).toBe('9950');
    expect(result.unsigned).toEqual({chainId:8453,from:wallet,to:router,value:'0x0',data:encoded(mode === 'partner')});
    expect(p.requests[1]!.body).toMatchObject({sender:wallet,recipient:wallet,slippageTolerance:50});
  }
});

test('takes the stricter of both floors and only retries rounding with a tighter unsigned build', async () => {
  const p = provider({makeData:(partner,bps) => encoded(partner,{min:bps === 10 ? 9989 : 9991})});
  const result = await prepareSwap(args('partner','9990'),p.read);
  expect(p.requests.slice(1).map(r => r.body?.slippageTolerance)).toEqual([10,9]);
  expect(result.minimumAmountOut).toBe('9991');
  const low = provider({makeData:p => encoded(p,{min:9948})});
  await expect(prepareSwap(args(),low.read)).rejects.toThrow(/minimum/);
  expect(low.requests.length).toBe(2);
  const stillLow = provider({makeData:p => encoded(p,{min:9949})});
  await expect(prepareSwap(args(),stillLow.read)).rejects.toThrow(/minimum/);
  expect(stillLow.requests.length).toBe(3);
  await expect(prepareSwap(args('partner','10001'),provider().read)).rejects.toThrow(/minimum/);
});

test('rejects a different router, fee, source transfer, output recipient, flags, or permit', async () => {
  const patches: Record<string,string|number>[] = [
    {executor:wallet},{approval:wallet},{src:output},{dst:input},{amount:1},{wallet:executor},
    {sourceReceiver:wallet},{sourceAmount:1},{feeReceiver:wallet},{feeAmount:11},
    {flags:0x281},{flags:0x2c0},{flags:0x380},{flags:0x2a0},{permitLength:1},
  ];
  for (const patch of patches) {
    const p=provider({makeData:partner=>encoded(partner,patch)});
    await expect(prepareSwap(args(),p.read)).rejects.toThrow();
  }
  for (const build of [{routerAddress:wallet},{amountIn:'2'},{transactionValue:'1'},{amountOut:'9949'}, {data: '0x1234'}]) {
    await expect(prepareSwap(args(),provider({build}).read)).rejects.toThrow();
  }
  await expect(prepareSwap(args('standard'),provider({makeData:() => encoded(true)}).read)).rejects.toThrow();
});

test('refuses incomplete ABI data and failed builds even after the quote matched', async () => {
  const valid = encoded(true);
  for (const data of [valid.slice(0,-64), valid + word(0), '0xe21fd0e9' + word(1) + valid.slice(74)]) {
    await expect(prepareSwap(args(),provider({build:{data}}).read)).rejects.toThrow();
  }
  const p = provider();
  await expect(prepareSwap(args(), async (address:string, init:RequestInit) =>
    init.method === 'POST' ? {code:421, data:null} : p.read(address,init))).rejects.toThrow(/builder/);
});

test('rejects stale, malformed, unexpectedly attributed, or failed provider responses', async () => {
  const malformed = [{timestamp:1},{timestamp:String(Math.floor(Date.now()/1000))},{tokenOut:input},{amountIn:'2'},
    {amountOut:'0'},{routerAddress:wallet},{extraFee:{feeAmount:'10',feeReceiver:wallet,isInBps:true,chargeFeeBy:'currency_in'}}];
  for (const quote of malformed) await expect(swapQuote(args().slice(0,5),provider({quote}).read)).rejects.toThrow();
  await expect(swapQuote(args('standard').slice(0,5),provider({quote:{extraFee:{feeAmount:'0',feeReceiver:wallet,isInBps:true}}}).read)).rejects.toThrow();
  await expect(prepareSwap(args(),provider({code:422}).read)).rejects.toThrow();
  await expect(prepareSwap(args(),async()=>null)).rejects.toThrow();
  await expect(prepareSwap(args(),async()=>{throw new Error('provider timeout');})).rejects.toThrow('provider timeout');
  const p = provider();
  for (const [index,value] of [[0,'unknown'],[1,output],[1,'0x'+'e'.repeat(40)],[3,'-1'],[4,'auto'],[5,'0x0'],[6,'0'],[7,'101']] as const) {
    const invalid = args();
    invalid[index] = value;
    await expect(prepareSwap(invalid,p.read)).rejects.toThrow();
  }
  expect(p.requests.length).toBe(0);
});
