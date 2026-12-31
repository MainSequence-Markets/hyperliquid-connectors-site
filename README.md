# Hyperliquid account explorer

The site uses the shared `ConnectorApplication` from
`@dev-mainsequence/markets-connectors` and Command Center SDK 0.5.23.
The shared address registration and optional API wallet components support
mainnet and testnet. Switching users discards pending requests and drafts.

## Accounts

Open **Accounts** and select **Register account**. Enter a name, network and
public account or subaccount address. Review and confirm the account, then use
**Sync holdings**. No prior approval or exchange key is needed. Separate users
can watch the same wallet without sharing history or credentials. Testnet
accounts are paper accounts. Production currently maps ETH perpetuals.

In account details, **Add API wallet** accepts only a named API wallet already
authorized on the selected network. Use its delegated address and private key.
Never enter a master key or seed phrase. Trading stays disabled. **Remove API
wallet** deletes the stored credential and leaves monitoring active. Revoke
exchange authorization separately on Hyperliquid.

A confirmed zero-row snapshot closes prior holdings. History retains up to
100 nonempty Markets snapshots. Recovery is offered for an unresolved
publication and reuses the saved observation. The connector cannot trade.


## Run the checks

Use Node 24, Python 3.13 and the matching Hyperliquid connector checkout.
From the backend root, create a virtual environment and install dependencies.

```sh
uv venv --python 3.13
uv pip install -r requirements.txt pytest
.venv/bin/python -m pytest -q
```

From this site root, set the path to the backend and run the checks.

```sh
export HYPERLIQUID_BACKEND_DIR=/path/to/hyperliquid-connectors
npm ci --ignore-scripts
npm run check
npm run build
npx playwright install chromium
npm run test:e2e
```

The runner starts an isolated Hyperliquid FastAPI server on 8517, Vite on
5574, the built site on 4574 and a separate test host on 4575. Chromium
exercises the SDK handshake, release delegation, account workflow and user
changes. It uses synthetic identity lookup, Info and Markets responses with
a temporary SQLite ledger. No live platform session or wallet is needed.

The pinned npm tarball in `vendor/` is the tested 0.3.0 companion build, SHA-256
`e79306a2bc3b9bc1c5716c43963eb81051063b19943f81062d422aab09dcd2ee`.
The lockfile records its integrity. Replace it with a registry version after
publication. Keep the SDK and React as peer dependencies of the companion.

## Runtime

For a single developer running an authorized local API on 127.0.0.1:8517,
the Vite **dev server only** can forward `/api/v1/` calls from
`http://127.0.0.1:5574`. Start that server with
`HYPERLIQUID_LOCAL_API_TOKEN="$(mainsequence auth token)" npm run dev`.
The token stays in the server process. Use a disposable backend for testing.
Keep both servers on loopback.

For a hosted build, bind `VITE_HYPERLIQUID_API_RELEASE_UID` to the
`hyperliquid` FastAPI resource in the Hyperliquid connector repository.
Command Center supplies `VITE_COMMAND_CENTER_ORIGINS` and the fallback
`VITE_COMMAND_CENTER_ORIGIN`. The client uses channel
`mainsequence.hyperliquid` and requests delegated access only after a trusted
initialization. A direct link cannot use developer credentials. Configure the
API's allowed origins with the exact site origin. Deployment and grants are separate operator actions.
