import {
  defineConnector,
  addressRegistration,
  type AddressRegistration,
} from "@dev-mainsequence/markets-connectors";

export const hyperliquid = defineConnector<AddressRegistration>({
  id: "hyperliquid",
  name: "Hyperliquid",
  // Managed broker actions are distinct from the optional delegated wallet.
  disabled: [
    "edit",
    "activate",
    "rotate",
    "remove_keys",
    "delete",
    "key_requests",
    "bulk_capture",
    "bulk_remove_keys",
  ],
  accounts: {
    apiWallet: true,
    presentation: {
      environments: { paper: "Testnet", live: "Mainnet" },
      environment: (row) => (row.is_paper ? "Testnet" : "Mainnet"),
      access: (row) =>
        row.credential_source === "none" && row.api_wallet_address
          ? "Public address · API wallet saved"
          : "Public address",
      metrics: (account) => [
        {
          key: "equity",
          label: "Account equity (USD)",
          value: String(account.equity ?? "—"),
          display: account.equity == null ? "—" : String(account.equity),
        },
      ],
      summary: () => [
        { key: "mode", label: "Access", value: "Read-only · public address" },
      ],
      formatTime: (value) =>
        typeof value === "string"
          ? new Date(value).toUTCString()
          : "No snapshot",
    },
    canRecover: (operation) =>
      operation.error?.code === "publication_unresolved",
    details: (account) => (
      <section aria-label="Perpetuals account">
        <p>
          <strong>
            Read-only · {account.is_paper ? "Testnet" : "Mainnet"} perpetuals
          </strong>
        </p>
        <p>
          {account.status ?? "Checking the latest snapshot…"}
          {typeof account.snapshot_time === "string" && (
            <>
              {" "}
              ·{" "}
              <time dateTime={account.snapshot_time}>
                {new Date(account.snapshot_time).toUTCString()}
              </time>
            </>
          )}
        </p>
        <p>
          Sync updates {account.is_paper ? "paper" : "mainnet"} holdings in
          Markets. History shows positions from the last 100 nonempty snapshots.
        </p>
      </section>
    ),
    registration: addressRegistration({
      help: (
        <p>
          Choose the network and enter the public account or subaccount address.
          Anyone can watch it. You can add a named API wallet later. Trading is
          disabled.
        </p>
      ),
      review: (plan) => (
        <>
          {plan.equity != null && (
            <p>Reported equity · {String(plan.equity)} USD</p>
          )}
          <p>
            Registration links the address and writes no holdings. Choose Sync
            holdings after registration to import current positions.
          </p>
        </>
      ),
    }),
  },
});
