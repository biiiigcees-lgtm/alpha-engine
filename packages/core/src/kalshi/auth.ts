import { createSign, createHash } from "crypto";

// ─── KALSHI AUTH (RSA-PSS SIGNING) ──────────────────────────
export function signPssText(privateKey: string, text: string): string {
  const sign = createSign("RSA-SHA256");
  const signature = sign.update(text).sign(privateKey);
  return signature.toString("base64");
}

export function createWsHeaders(
  privateKey: string,
  keyId: string,
  path: string = "/trade-api/ws/v2"
): Record<string, string> {
  const timestamp = Date.now().toString();
  const message = timestamp + "GET" + path;
  const signature = signPssText(privateKey, message);

  return {
    "KALSHI-ACCESS-KEY": keyId,
    "KALSHI-ACCESS-SIGNATURE": signature,
    "KALSHI-ACCESS-TIMESTAMP": timestamp,
  };
}

export function loadPrivateKey(path: string): string {
  const fs = require("fs");
  return fs.readFileSync(path, "utf8");
}

export function loadConfig() {
  return {
    apiKeyId: process.env.KALSHI_API_KEY_ID || "",
    privateKeyPath: process.env.KALSHI_PRIVATE_KEY_PATH || "",
    env: process.env.KALSHI_ENV || "demo",
    tickers: process.env.KALSHI_TICKERS?.split(",") || [],
  };
}
