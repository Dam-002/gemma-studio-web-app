/**
 * CellGemma Perturbation Predictor - live endpoint only.
 * Netlify Function v2. No built-in or generated signatures.
 */

export const config = {
  path: "/api/cellgemma",
};

const NO_PREDICTOR_MESSAGE =
  "No live cell predictor is set up yet. Add a custom predictor address in Settings.";

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  }

  if (req.method !== "POST") {
    return Response.json(
      { error: "Method not allowed. Use POST /api/cellgemma" },
      { status: 405 }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch (err) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const {
    type = "drug",
    target = "",
    smiles = "",
    concentration = "",
    cell_line = "",
    dataset = "",
    endpointUrl = "",
  } = body;

  if (!endpointUrl || typeof endpointUrl !== "string" || !endpointUrl.startsWith("http")) {
    return Response.json(
      { error: NO_PREDICTOR_MESSAGE },
      { status: 503 }
    );
  }

  let customRes;
  try {
    customRes = await fetch(endpointUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/cellgemma-e4b",
        type,
        target,
        smiles,
        concentration,
        cell_line,
        dataset,
      }),
    });
  } catch (e) {
    return Response.json(
      { error: `The live predictor could not be reached: ${e.message}` },
      { status: 502 }
    );
  }

  if (!customRes.ok) {
    const detail = await customRes.text().catch(() => "");
    return Response.json(
      { error: `The live predictor failed (${customRes.status}).`, detail: detail.slice(0, 500) },
      { status: 502 }
    );
  }

  const customData = await customRes.json();

  // Only pass through real values supplied by the live endpoint.
  if (!Array.isArray(customData.upregulated) || !Array.isArray(customData.downregulated)) {
    return Response.json(
      { error: "The live predictor returned an unexpected shape (expected upregulated / downregulated lists)." },
      { status: 502 }
    );
  }

  return Response.json({
    source: "custom_gpu_endpoint",
    ...customData,
  });
};
