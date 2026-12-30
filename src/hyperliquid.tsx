import { Field, Input } from "@dev-mainsequence/command-center-sdk/controls";
import {
  defineConnector,
  type AddressRegistration,
} from "@dev-mainsequence/markets-connectors";

type Draft = Pick<AddressRegistration, "account_name" | "address">;

export const hyperliquid = defineConnector<Draft>({
  id: "hyperliquid",
  name: "Hyperliquid",
  // Enrollment is by public address only, even when the API adds broker capabilities.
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
    presentation: {
      environments: false,
      environment: () => "Mainnet",
      access: () => "Public address",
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
          <strong>Read-only · Mainnet perpetuals</strong>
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
          Sync updates holdings in Markets. History shows positions from the
          last 100 nonempty snapshots.
        </p>
      </section>
    ),
    registration: {
      matchesReview: (_, summary) =>
        !summary.is_paper && summary.would_write_holdings === 0,
      environmentLabel: () => "Mainnet",
      initial: () => ({ account_name: "", address: "" }),
      Fields({ value, onChange, disabled }) {
        return (
          <>
            <p>
              Use your approved Hyperliquid mainnet account address. This reader
              cannot trade. Never enter an API wallet key or recovery phrase.
            </p>
            <Field label="Account name">
              <Input
                required
                maxLength={100}
                value={value.account_name}
                disabled={disabled}
                onChange={(e) =>
                  onChange({ ...value, account_name: e.target.value })
                }
              />
            </Field>
            <Field label="Public address">
              <Input
                required
                spellCheck={false}
                autoComplete="off"
                placeholder="0x…"
                value={value.address}
                disabled={disabled}
                onChange={(e) =>
                  onChange({ ...value, address: e.target.value })
                }
              />
            </Field>
          </>
        );
      },
      validate({ account_name, address }) {
        if (!account_name.trim()) return "Enter an account name.";
        if (
          !/^0x[0-9a-fA-F]{40}$/.test(address.trim()) ||
          /^0x0{40}$/.test(address.trim())
        )
          return "Enter a public account address starting with 0x followed by 40 hexadecimal digits.";
      },
      request: ({ account_name, address }): AddressRegistration => ({
        account_name: account_name.trim(),
        address: address.trim().toLowerCase(),
        network: "mainnet",
      }),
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
    },
  },
});
