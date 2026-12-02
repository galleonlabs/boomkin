// Node 22+, no installed dependencies. Each external read has a fixed provider origin.
import { readFile } from 'node:fs/promises';
import { existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { swapQuote, prepareSwap } from './swap.mjs';
import { cowQuote } from './cow.mjs';

export async function readJson(url, init = {}) {
  const response = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`${new URL(url).hostname} returned HTTP ${response.status}`);
  return response.json();
}

const decimal = value => typeof value === 'string' && /^\d+(\.\d+)?$/.test(value) && Number(value) > 0 && Number.isFinite(Number(value));

export async function market(symbol, read = readJson) {
  symbol = String(symbol).toUpperCase();
  if (!['BTC', 'ETH', 'SOL'].includes(symbol)) throw new Error('Choose BTC, ETH or SOL for a USD comparison.');
  const coinbase = `https://api.exchange.coinbase.com/products/${symbol}-USD/ticker`;
  const kraken = `https://api.kraken.com/0/public/Ticker?pair=${symbol === 'BTC' ? 'XBT' : symbol}USD`;
  const sources = await Promise.all([coinbase, kraken].map(async (source, index) => {
    try {
      const data = await read(source);
      const observed = new Date().toISOString();
      let bid, ask, last, lastTradeAt;
      if (index === 0) {
        ({ bid, ask, price: last, time: lastTradeAt } = data);
        if (!Number.isFinite(Date.parse(lastTradeAt))) throw new Error('Missing trade timestamp');
      } else {
        if (data.error?.length || !data.result || Object.keys(data.result).length !== 1) throw new Error('Ticker unavailable');
        const ticker = Object.values(data.result)[0];
        [bid, ask, last] = [ticker.b?.[0], ticker.a?.[0], ticker.c?.[0]];
      }
      if (![bid, ask, last].every(decimal) || Number(ask)<Number(bid)) throw new Error('Invalid ticker values');
      return { venue: index === 0 ? 'Coinbase Exchange' : 'Kraken', source, retrievedAt: observed, bid, ask, last, ...(lastTradeAt ? { lastTradeAt } : {}) };
    } catch (err) { return { source, unavailable: err.message }; }
  }));
  if (sources.every(s => s.unavailable)) throw new Error('Both public USD feeds are unavailable. Retry before quoting a price.');
  return { symbol, currency: 'USD', sources, coverage: 'Public spot markets sampled independently. Retrieval time is not the last trade time. Quotes do not include execution costs.' };
}

export async function findWorkflow(words) {
  const workflows = JSON.parse(await readFile(new URL('../workflows.json', import.meta.url), 'utf8'));
  const tokens = words.toLowerCase().match(/[a-z0-9-]+/g) ?? [];
  if (!tokens.length) throw new Error('Name a protocol or task, such as aave-health or wallet funding.');
  const exact = workflows.find(w => w.id === words.toLowerCase().trim());
  if (exact) return exact;
  return workflows.map(w => ({ w, score: tokens.reduce((score, t) => score
    + (w.protocol.toLowerCase().includes(t) ? 4 : 0) + (w.id.includes(t) ? 3 : 0)
    + (w.title.toLowerCase().includes(t) ? 2 : 0) + (w.output.toLowerCase().includes(t) ? 1 : 0), 0) }))
    .filter(x => x.score > 0).sort((a, b) => b.score-a.score).slice(0, 5)
    .map(({ w }) => ({ id: w.id, protocol: w.protocol, task: w.title, required: w.inputs, procedure: w.procedure }));
}

async function run([command, ...args]) {
  if (command === 'market' && args.length === 1) return market(args[0]);
  if (command === 'find') return findWorkflow(args.join(' '));
  if (command === 'cow-quote' && args.length === 6) return cowQuote(args, readJson);
  if (command === 'quote' && args.length === 5) return swapQuote(args, readJson);
  if (command === 'prepare' && args.length === 8) return prepareSwap(args, readJson);
  throw new Error('Use market SYMBOL | find TASK | cow-quote ethereum TOKEN_IN TOKEN_OUT RAW_AMOUNT WALLET standard|partner | quote CHAIN TOKEN_IN TOKEN_OUT RAW_AMOUNT standard|partner | prepare CHAIN TOKEN_IN TOKEN_OUT RAW_AMOUNT standard|partner WALLET MIN_RAW_OUT SLIPPAGE_BPS.');
}

// Node resolves symlinks for import.meta.url by default, while argv keeps the
// spelling supplied by the host (including macOS /var and /private/var).
const entry = process.argv[1];
if (entry && existsSync(entry) && [entry, realpathSync(entry)].some(path => pathToFileURL(path).href === import.meta.url)) {
  try { console.log(JSON.stringify(await run(process.argv.slice(2)), null, 2)); }
  catch (err) { console.error(err.message); process.exitCode = 1; }
}
