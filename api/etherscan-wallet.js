
const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY;

const CHAIN_CONFIG = {
    polygon: {
        chainId: '137',
        native: 'POL',
        nativePaprikaId: 'pol-polygon-ecosystem-token'
    },
    arbitrum: {
        chainId: '42161',
        native: 'ETH',
        nativePaprikaId: 'eth-ethereum'
    },
    optimism: {
        chainId: '10',
        native: 'ETH',
        nativePaprikaId: 'eth-ethereum'
    },
    base: {
        chainId: '8453',
        native: 'ETH',
        nativePaprikaId: 'eth-ethereum'
    },
    avalanche: {
        chainId: '43114',
        native: 'AVAX',
        nativePaprikaId: 'avax-avalanche'
    }
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isEvmAddress(address) {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
}

async function etherscanRequest(params) {
    const url = new URL('https://api.etherscan.io/v2/api');

    Object.entries(params).forEach(([key, value]) => {
        url.searchParams.set(key, String(value));
    });

    url.searchParams.set('apikey', ETHERSCAN_API_KEY);

    const response = await fetch(url.toString());

    if (!response.ok) {
        throw new Error(`Etherscan HTTP error: ${response.status}`);
    }

    const data = await response.json();

    if (data.status === '0' && data.message !== 'No transactions found') {
        throw new Error(data.result || data.message || 'Etherscan API error');
    }

    return data;
}

async function fetchCoinPaprikaPrice(id) {
    try {
        const response = await fetch(`https://api.coinpaprika.com/v1/tickers/${id}`);

        if (!response.ok) return { rate: 0, diff: 0 };

        const data = await response.json();

        return {
            rate: Number(data?.quotes?.USD?.price || 0),
            diff: Number(data?.quotes?.USD?.percent_change_24h || 0)
        };
    } catch {
        return { rate: 0, diff: 0 };
    }
}

export async function fetchContractPrices(chainKey,tokens) {
    if (!tokens.length) return {};
    const chain = chainKey === 'avalanche' ? 'avax' : chainKey;
    const keys = tokens.map(t => chain + ':' + t.address.toLowerCase());
    try {
        const response = await fetch('https://coins.llama.fi/prices/current/' + keys.join(','), {signal:AbortSignal.timeout(10000)});
        if (!response.ok) return {};
        const data = await response.json();
        const prices = {};
        for (const key of keys) {
            const quote = data.coins?.[key];
            if (quote && Number.isFinite(quote.price) && quote.price > 0 &&
                Number(quote.confidence) >= 0.9 && Math.abs(Date.now()/1000 - Number(quote.timestamp)) < 86400) {
                prices[key.split(':')[1]] = {rate:quote.price,diff:null};
            }
        }
        return prices;
    } catch { return {}; }
}

function normalizeTokenTransfers(transfers) {
    const map = {};

    transfers.forEach((tx) => {
        const contract = String(tx.contractAddress || '').toLowerCase();

        if (!contract || !contract.startsWith('0x')) return;

        if (!map[contract]) {
            map[contract] = {
                address: tx.contractAddress,
                symbol: tx.tokenSymbol || 'UNKNOWN',
                name: tx.tokenName || tx.tokenSymbol || 'Unknown Token',
                decimals: Number(tx.tokenDecimal ?? 18)
            };
        }
    });

    return Object.values(map);
}

function normalizeOperations(transfers) {
    return transfers.slice(0, 30).map((tx) => ({
        timestamp: Number(tx.timeStamp || 0),
        transactionHash: tx.hash,
        from: tx.from,
        to: tx.to,
        type: 'transfer',
        value: tx.value,
        tokenInfo: {
            symbol: tx.tokenSymbol || 'TOKEN',
            name: tx.tokenName || tx.tokenSymbol || 'Token',
            decimals: Number(tx.tokenDecimal ?? 18)
        }
    }));
}

export default async function handler(req, res) {
    try {
        if (!ETHERSCAN_API_KEY) {
            return res.status(500).json({
                error: 'Missing ETHERSCAN_API_KEY environment variable.'
            });
        }

        const chainKey = String(req.query.chain || '').toLowerCase();
        const address = String(req.query.address || '').trim();

        const chain = CHAIN_CONFIG[chainKey];

        if (!chain) {
            return res.status(400).json({
                error: 'Unsupported chain.'
            });
        }

        if (!isEvmAddress(address)) {
            return res.status(400).json({
                error: 'Invalid EVM address.'
            });
        }

        const [nativeBalanceData, tokenTransfersData, normalTxData, nativePrice] = await Promise.all([
            etherscanRequest({
                chainid: chain.chainId,
                module: 'account',
                action: 'balance',
                address,
                tag: 'latest'
            }),
            etherscanRequest({
                chainid: chain.chainId,
                module: 'account',
                action: 'tokentx',
                address,
                page: 1,
                offset: 1000,
                sort: 'desc'
            }).catch(() => ({ result: [] })),
            etherscanRequest({
                chainid: chain.chainId,
                module: 'account',
                action: 'txlist',
                address,
                page: 1,
                offset: 30,
                sort: 'desc'
            }).catch(() => ({ result: [] })),
            fetchCoinPaprikaPrice(chain.nativePaprikaId)
        ]);

        const nativeRaw = nativeBalanceData.result || '0';
        const nativeBalance = Number(nativeRaw) / 1e18;

        const tokenTransfers = Array.isArray(tokenTransfersData.result)
            ? tokenTransfersData.result
            : [];

        const discoveredTokens = normalizeTokenTransfers(tokenTransfers).slice(0, 35);

        const tokenPrices = await fetchContractPrices(chainKey, discoveredTokens);
        const tokens = [];

        for (const token of discoveredTokens) {
            try {
                const balanceData = await etherscanRequest({
                    chainid: chain.chainId,
                    module: 'account',
                    action: 'tokenbalance',
                    contractaddress: token.address,
                    address,
                    tag: 'latest'
                });

                const rawBalance = balanceData.result || '0';

                if (rawBalance === '0') {
                    await sleep(120);
                    continue;
                }

                const priceData = tokenPrices[token.address.toLowerCase()] || null;

                tokens.push({
                    rawBalance,
                    tokenInfo: {
                        address: token.address,
                        symbol: token.symbol,
                        name: token.name,
                        decimals: token.decimals,
                        price: priceData
                    }
                });

                await sleep(120);
            } catch {
                await sleep(120);
            }
        }

        const operations = normalizeOperations(tokenTransfers);

        return res.status(200).json({
            provider: 'etherscan-v2',
            chain: chainKey,
            chainId: chain.chainId,
            countTxs: Array.isArray(normalTxData.result) ? normalTxData.result.length : 0,
            ETH: {
                balance: nativeBalance,
                price: nativePrice
            },
            tokens,
            operations
        });
    } catch (error) {
        return res.status(500).json({
            error: error.message || 'Wallet proxy error.'
        });
    }
}
