import { expect, test } from 'bun:test';

const plugin = new URL('../plugins/boomkin/skills/boomkin/scripts/cow.mjs',import.meta.url);
const { cowQuote } = await import(plugin.href);
const wallet = '0x' + '1'.repeat(40), sell = '0x' + '2'.repeat(40), buy = '0x' + '3'.repeat(40);
const args = (mode = 'partner') => ['ethereum',sell,buy,'1000000',wallet,mode];
const hashes = {
  standard:'0xc574e2d6cc011ad4b95a9cb90074115c44e88e000075664bce1b21f6dd51a27e',
  partner:'0x9d145eb4d9d7e12f2a26c0a334d138a17f4f975db7cf3189733e227347f62b80',
};

function provider(quoteOverride: Record<string,unknown> = {}, responseOverride: Record<string,unknown> = {}) {
  const calls: {url:string, body:Record<string,any>}[] = [];
  return {calls, read:async (url:string, request:RequestInit) => {
    expect(url).toBe('https://api.cow.fi/mainnet/api/v1/quote');
    expect(request.method).toBe('POST');
    const body = JSON.parse(String(request.body));
    const data = JSON.parse(body.appData);
    calls.push({url,body});
    return {from:wallet, protocolFeeBps:'100', verified:false, expiration:new Date(Date.now()+90000).toISOString(),
      quote:{receiver:wallet,sellToken:sell,buyToken:buy,kind:'sell',validTo:body.validTo,
        signingScheme:'eip712',partiallyFillable:false,sellTokenBalance:'erc20',buyTokenBalance:'erc20',
        sellAmount:'990000',feeAmount:'10000',buyAmount:'990000',appData:body.appData,
        appDataHash:data.metadata.partnerFee ? hashes.partner : hashes.standard, ...quoteOverride}, ...responseOverride};
  }};
}

test('CoW sell quotes compare estimates after partner fees without counting protocol or network costs twice', async () => {
  const p=provider();
  const r=await cowQuote(args(),p.read);
  expect(r.buyBeforePartnerFee).toBe('990000');
  // Spot buy amount before all fees is 990000 + 10000 network + 10000 protocol.
  expect(r.estimatedPartnerFee).toBe('1010');
  expect(r.estimatedNetBuy).toBe('988990');
  expect(r.standardComparison.estimatedNetBuy).toBe('990000');
  expect(r.standardComparison.feeRecipient).toBeNull();
  expect(r.providerVerified).toBe(false);
  expect(r.feeRecipient).toBe('0xC141Cbe4f4a9CAbc3cc78159a9268a4e008922CD');
  expect(p.calls.length).toBe(2);
  for (const {body} of p.calls) expect(body).toMatchObject({from:wallet,receiver:wallet,priceQuality:'optimal',sellAmountBeforeFee:'1000000',kind:'sell'});
  expect(JSON.parse(p.calls[1]!.body.appData).metadata).toEqual({});
  const s=provider();
  await cowQuote(args('standard'),s.read);
  expect(s.calls.length).toBe(1);
});

test('CoW rejects mismatched identities, fee metadata, amounts, validity and missing fee evidence', async () => {
  const quotes = [{receiver:sell},{sellToken:buy},{buyToken:sell},{partiallyFillable:true},{kind:'buy'},
    {sellAmount:'0'},{buyAmount:'-1'},{feeAmount:'9999'},{validTo:1},{appDataHash:hashes.standard},
    {appData:JSON.stringify({metadata:{partnerFee:{bps:10,recipient:wallet}}})}];
  for (const quote of quotes) await expect(cowQuote(args(),provider(quote).read)).rejects.toThrow();
  for (const outer of [{from:sell},{expiration:'1970-01-01T00:00:00Z'},{expiration:'invalid'},{protocolFeeBps:undefined},{protocolFeeBps:'10000'},{verified:null}]) {
    await expect(cowQuote(args(),provider({},outer).read)).rejects.toThrow();
  }
});

test('CoW validates supported inputs before the first request and propagates failed quote access', async () => {
  const p=provider();
  for (const [i,value] of [[0,'base'],[1,buy],[2,'0x'+'e'.repeat(40)],[3,'0'],[4,'0x0'],[5,'suggested']] as const) {
    const bad=args();bad[i]=value;
    await expect(cowQuote(bad,p.read)).rejects.toThrow();
  }
  expect(p.calls.length).toBe(0);
  await expect(cowQuote(args(),async()=>{throw Error('HTTP 403');})).rejects.toThrow('HTTP 403');
});
