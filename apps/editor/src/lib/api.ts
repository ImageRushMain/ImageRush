export interface BalanceResponse {
  success: boolean;
  balance: number;
  isPremium: boolean;
}

export interface DeductResponse {
  success: boolean;
  remainingBalance?: number;
  error?: {
    code: string;
    message: string;
  };
}

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8787/api/v1";

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const tokenParam = params.get("token") || params.get("jwt");
  if (tokenParam) {
    localStorage.setItem("imagerush_token", tokenParam);
    return tokenParam;
  }
  return localStorage.getItem("imagerush_token") || 
         localStorage.getItem("sb-access-token") || 
         localStorage.getItem("token");
}

async function generateMockJwt(): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    sub: "458787a2-1e9a-412f-9273-097d4cfbda48",
    tenantId: "71e19487-17eb-44c1-924c-097d4cfbda48",
    role: "user",
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60
  };

  const textEncoder = new TextEncoder();
  const headerB64 = btoa(JSON.stringify(header))
    .replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const payloadB64 = btoa(JSON.stringify(payload))
    .replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  
  const tokenData = `${headerB64}.${payloadB64}`;
  const secret = "dev-jwt-secret-change-me";
  
  const key = await window.crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  
  const signatureBuffer = await window.crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(tokenData)
  );
  
  const signatureArray = Array.from(new Uint8Array(signatureBuffer));
  const signatureB64 = btoa(String.fromCharCode(...signatureArray))
    .replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  
  return `${tokenData}.${signatureB64}`;
}

export async function fetchBalance(): Promise<BalanceResponse> {
  let token = getAuthToken();
  if (!token && import.meta.env.DEV) {
    token = await generateMockJwt();
    localStorage.setItem("imagerush_token", token);
  }
  const res = await fetch(`${API_BASE}/credits/balance`, {
    headers: {
      Authorization: token ? `Bearer ${token}` : ""
    }
  });
  if (!res.ok) throw new Error("HTTP error " + res.status);
  return await res.json();
}

export async function deductCredits(amount: number, description: string): Promise<DeductResponse> {
  let token = getAuthToken();
  if (!token && import.meta.env.DEV) {
    token = await generateMockJwt();
    localStorage.setItem("imagerush_token", token);
  }
  const res = await fetch(`${API_BASE}/credits/deduct`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token ? `Bearer ${token}` : ""
    },
    body: JSON.stringify({ amount, actionDescription: description })
  });
  
  if (res.status === 402) {
    return {
      success: false,
      error: {
        code: "INSUFFICIENT_CREDITS",
        message: "Insufficient rendering credits balance"
      }
    };
  }
  
  if (!res.ok) throw new Error("HTTP error " + res.status);
  const data = await res.json();
  return data;
}
