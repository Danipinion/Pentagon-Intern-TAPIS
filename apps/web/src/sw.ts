/// <reference lib="webworker" />
import { precacheAndRoute } from "workbox-precaching";

declare const self: ServiceWorkerGlobalScope;

const SHARE_CACHE_NAME = "tapis-share-staging-v1";

precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(handleShareTarget(event.request));
  }
});

async function handleShareTarget(request: Request): Promise<Response> {
  try {
    const formData = await request.formData();
    const cache = await caches.open(SHARE_CACHE_NAME);

    const title = String(formData.get("title") ?? "");
    const text = String(formData.get("text") ?? "");
    const sharedUrl = String(formData.get("url") ?? "");
    const files = formData.getAll("media").filter((item): item is File => item instanceof File);

    const fileEntries: Array<{ key: string; name: string; type: string; size: number }> = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const key = `/__share-cache/file-${Date.now()}-${i}`;
      await cache.put(
        key,
        new Response(file, {
          headers: {
            "Content-Type": file.type || "application/octet-stream",
            "X-File-Name": encodeURIComponent(file.name),
          },
        })
      );
      fileEntries.push({ key, name: file.name, type: file.type, size: file.size });
    }

    await cache.put(
      "/__share-cache/meta.json",
      new Response(
        JSON.stringify({
          title,
          text,
          url: sharedUrl,
          files: fileEntries,
          receivedAt: Date.now(),
        }),
        { headers: { "Content-Type": "application/json" } }
      )
    );
  } catch {
    // Redirect to staging area even if multipart parsing fails so user is not stuck on a blank SW response.
  }

  return Response.redirect("/?share_target=1", 303);
}
