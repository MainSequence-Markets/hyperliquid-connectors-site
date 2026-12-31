import { lazy, Suspense, useEffect, useState } from "react";
import { createStaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import { resolveCommandCenterLocale } from "@dev-mainsequence/command-center-sdk/localization";
import {
  applyThemePresetToRoot,
  mainSequenceSpaceTheme,
  quartzLightTheme,
  resolveCommandCenterThemeById,
} from "@dev-mainsequence/command-center-sdk/theme";
import { connectorEmbedSettings } from "@dev-mainsequence/markets-connectors";
import type { Session } from "./Explorer";

const Explorer = lazy(() => import("./Explorer"));
const unavailable =
  "Open Hyperliquid from Command Center to connect to your accounts.";

export default function App() {
  const [session, setSession] = useState<Session>();
  const [message, setMessage] = useState("Connecting to Command Center…");

  useEffect(() => {
    if (import.meta.env.DEV && window.parent === window) {
      // Only a top-level local Vite page can use this server-side developer proxy.
      setSession({ user: "developer" });
      return;
    }
    const settings = connectorEmbedSettings({
      release: import.meta.env.VITE_HYPERLIQUID_API_RELEASE_UID,
      hostOrigin: import.meta.env.VITE_COMMAND_CENTER_ORIGIN,
      hostOrigins: import.meta.env.VITE_COMMAND_CENTER_ORIGINS,
    });
    if (window.parent === window || !settings) {
      setMessage(unavailable);
      return;
    }

    const { release, hostOrigins } = settings;
    let currentUser: string | null = null;
    const timeout = window.setTimeout(() => setMessage(unavailable), 15000);
    try {
      const bridge = createStaticSiteIframeClient({
        channel: "mainsequence.hyperliquid",
        hostOrigins,
        parentWindow: window.parent,
        fastApiRetryPolicy: false,
        onContext(context) {
          window.clearTimeout(timeout);
          const root = document.documentElement;
          const theme =
            resolveCommandCenterThemeById(context.themeId) ??
            (context.themeMode === "dark"
              ? mainSequenceSpaceTheme
              : quartzLightTheme);
          applyThemePresetToRoot(root, { theme });
          root.lang = resolveCommandCenterLocale(context.locale, ["en"]);
          root.dir = "ltr";
          if (!context.userUid) {
            currentUser = null;
            bridge.clearFastApiCredentials();
            setSession(undefined);
            setMessage("Sign in to Command Center to view accounts.");
          } else if (currentUser !== context.userUid) {
            if (currentUser) bridge.clearFastApiCredentials();
            currentUser = context.userUid;
            // Host context resets the UI. Only the authenticated API determines the actor.
            setSession({ user: currentUser, bridge, release });
          }
        },
      });
      const receive = (event: MessageEvent) => {
        bridge.handleMessage(event);
      };
      window.addEventListener("message", receive);
      bridge.announceReady();
      return () => {
        window.clearTimeout(timeout);
        window.removeEventListener("message", receive);
        bridge.dispose();
      };
    } catch {
      window.clearTimeout(timeout);
      setMessage(unavailable);
    }
  }, []);

  if (!session)
    return (
      <main className="connection" role="status">
        {message}
      </main>
    );
  return (
    <Suspense
      fallback={
        <main className="connection" role="status">
          Loading accounts…
        </main>
      }
    >
      <Explorer session={session} />
    </Suspense>
  );
}
