import { useMemo } from "react";
import type { StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import {
  ConnectorApplication,
  connectorSessionKey,
  requestWithStartupRetry,
  createDelegatedTransport,
  type ApiTransport,
} from "@dev-mainsequence/markets-connectors";
import { hyperliquid } from "./hyperliquid";

export type Session =
  | { user: string }
  | { user: string; bridge: StaticSiteIframeClient; release: string };

const loopback: ApiTransport = {
  async request(path, init) {
    const response = await requestWithStartupRetry(
      () =>
        fetch("/api" + path, {
          ...init,
          credentials: "omit",
          redirect: "error",
        }),
      init,
    );
    if (!response.ok) throw new Error("Local API unavailable");
    return response.json();
  },
};

export default function Explorer({ session }: { session: Session }) {
  const transport = useMemo(
    () =>
      "bridge" in session
        ? createDelegatedTransport(session.bridge, session.release)
        : loopback,
    [session],
  );
  const sessionKey = connectorSessionKey({
    provider: "hyperliquid",
    market: "perpetuals",
    network: "mainnet",
    release: "release" in session ? session.release : "loopback",
    user: session.user,
  });
  return (
    <ConnectorApplication
      connector={hyperliquid}
      sessionKey={sessionKey}
      transport={transport}
    />
  );
}
