/**
 * Medios de BarberKing (fotos de barberos).
 * Usa Cloudflare R2 si existe el binding MEDIA; si no, guarda el binario
 * en la tabla media de D1 (fuera de settings) y lo sirve por /media/...
 */

const DATA_URL_RE = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=\s]+)$/i;

export function base64ToBytes(b64) {
  const clean = String(b64 || "").replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function extFor(contentType) {
  if (contentType === "image/png") return "png";
  if (contentType === "image/jpeg") return "jpg";
  return "webp";
}

export async function saveBarberImage(env, barberId, dataUrl) {
  const match = DATA_URL_RE.exec(String(dataUrl || "").trim());
  if (!match) throw new Error("Formato de imagen no válido (usa WebP, JPG o PNG)");
  const contentType = match[1].toLowerCase();
  const base64 = match[2].replace(/\s+/g, "");
  const bytes = base64ToBytes(base64);
  if (!bytes.length || bytes.length > 420 * 1024) {
    throw new Error("La imagen es demasiado grande (máximo ~400 KB)");
  }
  const version = String(Date.now());
  const mediaKey = `barber:${barberId}`;

  // R2 opcional (recomendado en producción si el bucket está configurado).
  if (env.MEDIA && typeof env.MEDIA.put === "function") {
    const objectKey = `barbers/${barberId}-${version}.${extFor(contentType)}`;
    await env.MEDIA.put(objectKey, bytes, {
      httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" }
    });
    try {
      const list = await env.MEDIA.list({ prefix: `barbers/${barberId}-` });
      for (const obj of list.objects || []) {
        if (obj.key !== objectKey) await env.MEDIA.delete(obj.key);
      }
    } catch (_) {}
    await env.DB.prepare("DELETE FROM media WHERE id = ?").bind(mediaKey).run().catch(() => {});
    await env.DB.prepare("DELETE FROM settings WHERE key = ?").bind(`barber_image_${barberId}`).run().catch(() => {});
    return `/media/${objectKey}`;
  }

  await env.DB.prepare(
    `INSERT INTO media (id, content_type, data, version, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       content_type = excluded.content_type,
       data = excluded.data,
       version = excluded.version,
       updated_at = datetime('now')`
  ).bind(mediaKey, contentType, base64, version).run();
  // Limpia cualquier copia antigua en settings para no duplicar bytes.
  await env.DB.prepare("DELETE FROM settings WHERE key = ?").bind(`barber_image_${barberId}`).run();
  return `/media/barber/${encodeURIComponent(barberId)}?v=${version}`;
}

export async function clearBarberImage(env, barberId) {
  await env.DB.prepare("DELETE FROM media WHERE id = ?").bind(`barber:${barberId}`).run().catch(() => {});
  await env.DB.prepare("DELETE FROM settings WHERE key = ?").bind(`barber_image_${barberId}`).run().catch(() => {});
  if (env.MEDIA && typeof env.MEDIA.list === "function") {
    try {
      const list = await env.MEDIA.list({ prefix: `barbers/${barberId}-` });
      for (const obj of list.objects || []) await env.MEDIA.delete(obj.key);
    } catch (_) {}
  }
}

function parseLegacyDataUrl(value) {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(String(value || ""));
  if (!match) return null;
  try {
    return { contentType: match[1].toLowerCase(), bytes: base64ToBytes(match[2]) };
  } catch (_) {
    return null;
  }
}

function mediaResponse(bytes, contentType, version, immutable = true) {
  const headers = {
    "Content-Type": contentType || "application/octet-stream",
    "Cache-Control": immutable ? "public, max-age=31536000, immutable" : "public, max-age=300",
    "X-Content-Type-Options": "nosniff"
  };
  if (version) headers.ETag = `"${String(version).replace(/[^a-zA-Z0-9._-]/g, "")}"`;
  return new Response(bytes, { status: 200, headers });
}

export async function handleMedia(request, env, path) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Método no permitido", { status: 405 });
  }

  if (path.startsWith("/media/barber/")) {
    const barberId = decodeURIComponent(path.slice("/media/barber/".length));
    if (!barberId) return new Response("No encontrado", { status: 404 });

    try {
      const row = await env.DB.prepare("SELECT content_type, data, version FROM media WHERE id = ?")
        .bind(`barber:${barberId}`).first();
      if (row) return mediaResponse(base64ToBytes(row.data), row.content_type, row.version);
    } catch (err) {
      console.error("Error leyendo media de D1:", err);
    }

    // Compatibilidad con fotos antiguas guardadas como data URL en settings.
    try {
      const legacy = await env.DB.prepare("SELECT value FROM settings WHERE key = ?")
        .bind(`barber_image_${barberId}`).first();
      const parsed = legacy ? parseLegacyDataUrl(legacy.value) : null;
      if (parsed) return mediaResponse(parsed.bytes, parsed.contentType, "legacy", false);
    } catch (_) {}

    try {
      const barber = await env.DB.prepare("SELECT image FROM barbers WHERE id = ?").bind(barberId).first();
      const parsed = barber ? parseLegacyDataUrl(barber.image) : null;
      if (parsed) return mediaResponse(parsed.bytes, parsed.contentType, "legacy", false);
    } catch (_) {}

    return new Response("Imagen no encontrada", { status: 404 });
  }

  if (env.MEDIA && path.startsWith("/media/")) {
    const key = path.slice("/media/".length);
    if (!key || key.includes("..") || !/^[a-zA-Z0-9._/-]+$/.test(key)) {
      return new Response("No encontrado", { status: 404 });
    }
    try {
      const obj = await env.MEDIA.get(key);
      if (!obj) return new Response("No encontrado", { status: 404 });
      const headers = {
        "Content-Type": (obj.httpMetadata && obj.httpMetadata.contentType) || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        ETag: obj.httpEtag || ""
      };
      return new Response(obj.body, { status: 200, headers });
    } catch (err) {
      console.error("Error leyendo media de R2:", err);
      return new Response("No encontrado", { status: 404 });
    }
  }

  return new Response("No encontrado", { status: 404 });
}
