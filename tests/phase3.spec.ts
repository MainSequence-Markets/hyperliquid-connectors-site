import { createServer } from "node:http";
import { test, expect } from "@playwright/test";

const local = "http://127.0.0.1:5574";
const site = "http://127.0.0.1:4574";
const api = "http://127.0.0.1:8517";
const host = "http://127.0.0.1:4575";
const release = "d9bc1875-9d82-4964-83d6-bd5b16aecd9f";
const owner = "19c6a9c2-9a03-4c62-a6e9-ab85058ee781";
const other = "7ace1234-495f-4efd-b4da-e2a23716b338";
const address = "0x" + "ab".repeat(20);

test("the built site has no direct-link identity", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/v1/")) calls.push(r.url());
  });
  await page.goto(site);
  await expect(
    page.getByText(/Open Hyperliquid from Command Center/),
  ).toBeVisible();
  expect(calls).toEqual([]);
});

test("loopback uses server-side identity and rejects foreign origins", async ({
  page,
  request,
}) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/v1/")) {
      calls.push(r.url());
      expect(r.headers().authorization).toBeUndefined();
      expect(r.headers()["x-resource-release-uid"]).toBeUndefined();
    }
  });
  await page.goto(local);
  await expect(
    page.getByRole("button", { name: "Register account" }),
  ).toBeVisible();
  await expect(page.getByText(/could not load/i)).toHaveCount(0);
  expect(calls.every((path) => path.startsWith(local + "/api/v1/"))).toBe(true);
  expect(
    (
      await request.post(local + "/api/v1/accounts", {
        headers: { origin: site },
      })
    ).status(),
  ).toBe(403);
  expect((await request.get(api + "/v1/accounts")).status()).toBe(401);
  await page.getByRole("button", { name: "Register account" }).click();
  await page.getByLabel("Account name", { exact: true }).fill("Paper reader");
  const select = page.getByRole("combobox", { name: "Network" });
  await select.selectOption("testnet");
  await page.getByLabel("Public address", { exact: true }).fill(address);
  await page.getByRole("button", { name: "Review registration" }).click();
  const review = page.getByRole("region", { name: "Registration review" });
  await expect(review).toContainText("Testnet");
  await select.selectOption("mainnet");
  await expect(review).toHaveCount(0);
});

test("trusted iframe registers, reads, syncs a short and a flat account, and discards access on user change", async ({
  page,
}) => {
  const errors: string[] = [];
  const writes: string[] = [];
  const calls: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("response", (r) => {
    if (r.url().startsWith(api) && r.status() >= 400)
      errors.push(r.status() + " " + r.url());
  });
  page.on("request", (r) => {
    if (!r.url().startsWith(api) || r.method() === "OPTIONS") return;
    expect(r.headers()["x-resource-release-uid"]).toBe(release);
    calls.push(r.url());
    if (r.method() === "POST") {
      writes.push(new URL(r.url()).pathname);
      if (r.url().endsWith("/sync") || r.url().endsWith("/remove-keys"))
        expect(r.postData()).toBeNull();
      else if (r.url().endsWith("/enroll-api-wallet")) {
        expect(Object.keys(r.postDataJSON()).sort()).toEqual([
          "address",
          "api_wallet_address",
          "api_wallet_private_key",
          "network",
        ]);
      } else
        expect(r.postDataJSON()).toEqual({
          address,
          network: "mainnet",
          account_name: "Ether reader",
        });
    }
  });
  // Only the parent document is synthetic. The child, SDK and API use real HTTP.
  const parent = createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(`
    <iframe title="Hyperliquid" width="1260" height="850"></iframe>
    <script>
      const frame = document.querySelector("iframe");
      let user = "${owner}";
      const send = (type, payload) => frame.contentWindow.postMessage({
        channel:"mainsequence.hyperliquid",version:1,type,payload
      },"${site}");
      window.initialize = (uid, mode="light") => {
        user=uid;
        send("initialize", {theme:mode,themeId:mode==="light"?"quartz-light":"main-sequence-space",
          locale:"en",user:uid?{id:uid,uid,user_uid:uid}:null});
      };
      window.addEventListener("message", e=>{
        if(e.origin!=="${site}" || e.source!==frame.contentWindow) return;
        const { type,payload }=e.data;
        if(type==="ready") window.initialize(user);
        if(type==="fastapi-credential-request" && payload.resourceReleaseUid==="${release}")
          send("fastapi-credential-response", {requestId:payload.requestId,resourceReleaseUid:"${release}",
            rpcUrl:"${api}", token:user==="${owner}"?"site-owner":"site-viewer",
            expiresAt:new Date(Date.now()+300000).toISOString()});
      });
      frame.src="${site}";
    </script>`);
  });
  await new Promise<void>((ready, reject) => {
    parent.once("error", reject);
    parent.listen(4575, "127.0.0.1", ready);
  });
  try {
    await page.goto(host);
    const frame = page.frameLocator("iframe");
    const button = (name: string) =>
      frame.getByRole("button", { name, exact: true });
    await button("Register account").click({ timeout: 8000 });
    await frame
      .getByLabel("Account name", { exact: true })
      .fill("Ether reader");
    await expect(frame.locator('input[type="password"]')).toHaveCount(0);
    await expect(frame.getByRole("combobox", { name: "Network" })).toHaveValue(
      "mainnet",
    );
    await frame.getByLabel("Public address", { exact: true }).fill("bad");
    await button("Review registration").click();
    await expect(frame.getByText(/40 hexadecimal digits/)).toBeVisible();
    expect(writes).toEqual([]);
    await frame.getByLabel("Public address", { exact: true }).fill(address);
    await button("Review registration").click();
    await expect(frame.getByText(/Reported equity/)).toBeVisible();
    expect(writes).toEqual(["/v1/accounts/registration/preflight"]);
    await button("Register account").click();
    await expect(frame.getByText("Registered Ether reader.")).toBeVisible();
    const reader = frame.getByRole("row").filter({ hasText: "Ether reader" });
    await expect(reader).toContainText("Mainnet");
    await expect(reader).toContainText("Public address");
    await expect(reader.getByRole("button", { name: "Actions" })).toHaveCount(
      0,
    );
    await frame.getByText("Ether reader", { exact: true }).first().click();
    await expect(frame.getByText("No confirmed snapshot")).toBeVisible();
    await expect(
      frame.getByText("Account equity (USD)", { exact: true }),
    ).toBeVisible();
    await expect(frame.getByText("Buying power", { exact: true })).toHaveCount(
      0,
    );
    await button("Sync holdings").click();
    await expect(frame.getByText(/Snapshot saved.*1 rows?/)).toBeVisible();
    await expect(frame.getByText("Short", { exact: true })).toBeVisible();
    await expect(frame.getByText("0.032", { exact: true })).toBeVisible();
    const browserState = await frame
      .locator("body")
      .evaluate((el) =>
        JSON.stringify([
          el.textContent,
          window.location.href,
          { ...localStorage },
          { ...sessionStorage },
        ]),
      );
    expect(browserState).not.toContain("site-owner");
    await button("Add API wallet").click();
    const simulated = "1".padStart(64, "0");
    await frame
      .getByLabel("API wallet address", { exact: true })
      .fill("0x7e5f4552091a69125d5dfcb7b8c2659029395bdf");
    await frame
      .getByLabel("API wallet private key", { exact: true })
      .fill(simulated);
    await button("Save API wallet").click();
    await expect(button("Replace API wallet")).toBeVisible();
    await expect(frame.locator('input[type="password"]')).toHaveCount(0);
    expect(
      await frame
        .locator("body")
        .evaluate((el) =>
          JSON.stringify([
            el.textContent,
            location.href,
            { ...localStorage },
            { ...sessionStorage },
          ]),
        ),
    ).not.toContain(simulated);
    await button("Remove API wallet").click();
    await frame.getByLabel("Type REMOVE to confirm").fill("REMOVE");
    await button("Confirm removal").click();
    await expect(button("Add API wallet")).toBeVisible();
    await button("Sync holdings").click();
    await expect(frame.getByText(/Snapshot saved.*0 rows/)).toBeVisible();
    await expect(frame.getByText(/^Flat/)).toBeVisible();
    await expect(frame.getByText("Short", { exact: true })).toHaveCount(0);
    await button("View holdings history").click();
    await expect(frame.getByText("Short", { exact: true })).toBeVisible();
    await button("Back to accounts").click();
    await expect(
      frame.getByText("Ether reader", { exact: true }).first(),
    ).toBeVisible();
    const initialize = (user: string | null, mode = "dark") =>
      page.evaluate(
        ([uid, theme]) => (window as any).initialize(uid, theme),
        [user, mode],
      );
    const background = () =>
      frame
        .locator("body")
        .evaluate((el) => getComputedStyle(el).backgroundColor);
    const light = await background();
    await initialize(owner);
    await expect.poll(background).not.toBe(light);
    await button("Register account").click();
    await frame.getByLabel("Public address", { exact: true }).fill(address);
    const viewerPage = page.waitForResponse(
      (r) =>
        r.url().startsWith(api + "/v1/accounts?") &&
        r.request().method() === "GET",
    );
    await initialize(other);
    await expect(
      frame.getByLabel("Public address", { exact: true }),
    ).toHaveCount(0);
    expect((await (await viewerPage).json()).items).toEqual([]);
    await expect(button("Register account")).toBeVisible();
    await expect(frame.getByText("Ether reader", { exact: true })).toHaveCount(
      0,
    );
    expect(
      calls.some((path) => path.endsWith("/holdings/latest/discovery")),
    ).toBe(true);
    await expect(
      frame.getByRole("heading", { name: "Hyperliquid account registrations" }),
    ).toBeVisible();
    await initialize(null);
    await expect(frame.getByText(/Sign in to Command Center/)).toBeVisible();
    expect(writes.slice(0, 2)).toEqual([
      "/v1/accounts/registration/preflight",
      "/v1/accounts",
    ]);
    expect(writes).toHaveLength(6);
    expect(writes[2]).toMatch(/\/actions\/sync$/);
    expect(writes[3]).toMatch(/enroll-api-wallet$/);
    expect(writes[4]).toMatch(/remove-keys$/);
    expect(writes[5]).toBe(writes[2]);
    expect(errors).toEqual([]);
  } finally {
    parent.close();
  }
});

test("an untrusted parent cannot enable delegation", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith(api)) calls.push(r.url());
  });
  await page.goto(site);
  await page.evaluate((src) => {
    const frame = document.createElement("iframe");
    frame.src = src;
    document.body.appendChild(frame);
  }, site);
  const child = page.frameLocator("iframe");
  await expect(child.getByText("Connecting to Command Center…")).toBeVisible();
  await page.evaluate(
    ({ origin, uid }) => {
      document.querySelector("iframe")!.contentWindow!.postMessage(
        {
          channel: "mainsequence.hyperliquid",
          version: 1,
          type: "initialize",
          payload: {
            theme: "light",
            themeId: "quartz-light",
            user: { id: uid, uid, user_uid: uid },
          },
        },
        origin,
      );
    },
    { origin: site, uid: owner },
  );
  // The trusted handshake must time out even after the invalid initialization.
  await expect(
    child.getByText(/Open Hyperliquid from Command Center/),
  ).toBeVisible({ timeout: 18000 });
  expect(calls).toEqual([]);
});
