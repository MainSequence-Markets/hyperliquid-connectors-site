import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { request as upstream } from "node:http";

// Dev server only. Never expose the local bearer in the Vite environment or forward browser identity.
function loopback(): Plugin {
  return {
    name: "hyperliquid-loopback",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();
        const fail = (status: number) => {
          if (!res.headersSent) res.writeHead(status);
          res.end();
        };
        if (
          req.headers.host !== "127.0.0.1:5574" ||
          req.socket.remoteAddress !== "127.0.0.1" ||
          (req.headers.origin &&
            req.headers.origin !== "http://127.0.0.1:5574") ||
          (req.method === "POST" && !req.headers.origin) ||
          (req.headers["sec-fetch-site"] &&
            req.headers["sec-fetch-site"] !== "same-origin") ||
          !["GET", "POST"].includes(req.method ?? "") ||
          !/^\/api\/v1\/(accounts|operations|project-state)(?:\/[a-zA-Z0-9_-]+)*(?:\?.*)?$/.test(
            req.url,
          )
        ) {
          return fail(403);
        }
        const token = process.env.HYPERLIQUID_LOCAL_API_TOKEN;
        if (!token) return fail(503);
        const api = upstream(
          {
            host: "127.0.0.1",
            port: 8517,
            method: req.method,
            path: req.url.slice(4),
            timeout: 60000,
            headers: {
              authorization: "Bearer " + token,
              "content-type": "application/json",
            },
          },
          (response) => {
            res.writeHead(response.statusCode ?? 502, {
              "content-type": "application/json",
              "cache-control": "no-store",
            });
            response.pipe(res);
          },
        );
        api.on("timeout", () => api.destroy());
        api.on("error", () => fail(502));
        res.on("close", () => api.destroy());
        req.pipe(api);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), loopback()],
  server: { host: "127.0.0.1", port: 5574, strictPort: true, cors: false },
});
