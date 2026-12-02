const { defaultSupabaseConfig } = require("../js/config.js");

function healthRequest(config = defaultSupabaseConfig) {
  const url = new URL(config.url);
  if (url.origin !== config.url || !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url.origin) ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey)) {
    throw new Error("Expected a Supabase project origin and public publishable key");
  }
  return { url: new URL("/auth/v1/health", url), options: {
    method: "GET", headers: { apikey: config.publishableKey }, redirect: "error",
  } };
}

async function keepalive(config = defaultSupabaseConfig, request = fetch) {
  const { url, options } = healthRequest(config);
  try {
    const response = await request(url, { ...options, signal: AbortSignal.timeout(10000) });
    await response.body?.cancel();
    if (!response.ok) throw new Error("HTTP " + response.status);
    console.log("GET " + url + " — HTTP " + response.status);
  } catch (error) {
    throw new Error("GET " + url + " failed: " + (error.cause?.code || error.name) + " (" + error.message + ")");
  }
}

if (require.main === module) keepalive().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { healthRequest, keepalive };
