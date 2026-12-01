export const config = {
  path: "/*"
};

export default async (request) => {
  const url = new URL(request.url);

  if (request.method === "GET") {
    return new Response("Jonoobyar Gemini OCR Proxy OK", { status: 200 });
  }

  if (request.method !== "POST" || !url.pathname.startsWith("/v1beta/models/")) {
    return new Response("Forbidden", { status: 403 });
  }

  const rawBody = await request.text();
  const apiKey = url.searchParams.get("key") || request.headers.get("x-goog-api-key") || "";

  const targetUrl = `https://generativelanguage.googleapis.com${url.pathname}${url.search}`;
  const headers = { "Content-Type": "application/json" };
  if (apiKey) headers["x-goog-api-key"] = apiKey;

  let googleRes = await fetch(targetUrl, {
    method: "POST",
    headers,
    body: rawBody,
  });

  if ((googleRes.status === 400 || googleRes.status === 401 || googleRes.status === 403) && apiKey.startsWith("AQ.")) {
    const m = url.pathname.match(/\/models\/([^:]+):generateContent/);
    const modelName = m ? m[1] : "gemini-2.5-flash";
    let vertexBody = rawBody;
    try {
      const parsed = JSON.parse(rawBody);
      if (Array.isArray(parsed.contents)) {
        parsed.contents = parsed.contents.map((c) => ({ role: "user", ...c }));
      }
      vertexBody = JSON.stringify(parsed);
    } catch (_e) {}

    const vertexUrl = `https://aiplatform.googleapis.com/v1/publishers/google/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const vertexRes = await fetch(vertexUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: vertexBody,
    });
    if (vertexRes.ok) {
      googleRes = vertexRes;
    }
  }

  const data = await googleRes.text();
  return new Response(data, {
    status: googleRes.status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
