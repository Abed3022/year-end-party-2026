// Year-End Party photo upload endpoint (Cloudflare Worker + R2 storage).
// Runs on Cloudflare, so it works even when the organizer's laptop is off.
// Photos are saved to the R2 bucket bound as PHOTOS (see wrangler.toml).

const ALLOWED_ORIGIN = "https://abed3022.github.io";
const MAX_FILES = 10;
const MAX_BYTES = 20 * 1024 * 1024; // 20 MB per photo
const ALLOWED_EXT = [".jpg", ".jpeg", ".png", ".heic", ".webp", ".gif"];

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function extOf(name) {
  const i = (name || "").lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== "POST" || url.pathname !== "/upload") {
      return json({ error: "Not found." }, 404);
    }

    let form;
    try {
      form = await request.formData();
    } catch {
      return json({ error: "No photos received." }, 400);
    }

    const files = form.getAll("photos").filter(f => typeof f !== "string");
    if (files.length === 0) return json({ error: "No photos received." }, 400);
    if (files.length > MAX_FILES) {
      return json({ error: `You can upload at most ${MAX_FILES} photos at once.` }, 400);
    }

    // Validate everything first so a bad file doesn't leave a partial upload.
    for (const f of files) {
      if (!ALLOWED_EXT.includes(extOf(f.name))) {
        return json({ error: `'${f.name}' is not a supported image type.` }, 400);
      }
      if (f.size > MAX_BYTES) {
        return json({ error: `'${f.name}' is larger than 20 MB.` }, 413);
      }
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const saved = [];
    for (const f of files) {
      const key = `${stamp}_${crypto.randomUUID().slice(0, 8)}${extOf(f.name)}`;
      await env.PHOTOS.put(key, await f.arrayBuffer(), {
        httpMetadata: { contentType: f.type || "application/octet-stream" },
      });
      saved.push(key);
    }

    return json({ saved });
  },
};
