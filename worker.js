export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "https://holicestina-create.github.io",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Use POST request." }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    try {
      if (!env.GEMINI_API_KEY) {
        return new Response(JSON.stringify({ error: "Missing GEMINI_API_KEY secret." }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const body = await request.json();
      const imageDataUrl =
        body?.generatedImageBase64 ||
        body?.imageBase64 ||
        body?.image ||
        "";

      const parts = [];
      if (typeof imageDataUrl === "string" && imageDataUrl.includes(",")) {
        const [meta, base64Data] = imageDataUrl.split(",");
        const mimeMatch = meta.match(/data:(.*?);base64/);
        parts.push({
          inlineData: {
            mimeType: mimeMatch ? mimeMatch[1] : "image/jpeg",
            data: base64Data,
          },
        });
      }

      parts.push({
        text: [
          "Analyze this marketing visual for misleading claims, exaggerated visuals, pricing/quantity discrepancies, or ethical AI disclosure issues.",
          "Return a valid JSON object with summary, riskLevel, concerns (array), and recommendations (array).",
          "Context:",
          JSON.stringify(body),
        ].join("\n"),
      });

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      const geminiData = await geminiRes.json();
      if (!geminiRes.ok) {
        return new Response(
          JSON.stringify({ error: geminiData?.error?.message || "Gemini API error." }),
          { status: geminiRes.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify(geminiData), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err?.message || "Worker error." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  },
};
