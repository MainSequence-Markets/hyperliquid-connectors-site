# Hyperliquid account explorer

The site uses the shared `ConnectorApplication` from
`@dev-mainsequence/markets-connectors` and Command Center SDK 0.5.23.
[The provider adapter](src/hyperliquid.tsx) defines the mainnet address fields,
review text, published status and recovery eligibility. Account lists, detail,
holdings, history, review, sync and recovery use the shared components.

The shared session includes the user, release, mainnet network and perpetuals
market. User changes and sign-out discard pending requests and drafts. The
presentation shows USD equity, public-address access and the mainnet network.
Broker credential actions and paper trading are unavailable.

## Accounts

Open **Accounts** to inspect your bindings. **Register account** is available
when the API operator has approved an address for your Main Sequence identity.
Use its account name and mainnet public address. Never enter private keys.
Review the identifier and reported equity before confirming. The review
shows how many holdings registration will write, which is zero. Select the
account and use **Sync holdings** to publish current positions.

A confirmed zero-row snapshot closes prior holdings. History retains up to
100 nonempty Markets snapshots. Recovery is offered for an unresolved
publication and reuses the saved observation. The connector cannot trade.
The backend supports original perpetuals on mainnet only.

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

The pinned Phase 4 npm tarball in `vendor/` is the tested 0.2.1 companion build, SHA-256
`27bfc603c43613d2e5a98d0e396f06c6bd9a32d01e363e499cabb9de780fc807`.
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
API's allowed origins with the exact site origin and set registration approvals
only on the backend. Deployment and grants are separate operator actions.
