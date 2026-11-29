import { NextResponse } from "next/server";
import {
  fetchEarthquakes,
  fetchIssPosition,
  fetchUpcomingLaunches,
  formatCountdown,
  formatDateTime,
} from "@/lib/live-earth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Provider = {
  name: string;
  url: string;
  model: string;
  apiKey: string;
};

const PROVIDER_TIMEOUT_MS = 12_000;

function availableProviders(): Provider[] {
  const providers: Provider[] = [];
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    providers.push({
      name: "Gemini",
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      model: "gemini-3.5-flash",
      apiKey: geminiKey,
    });
    providers.push({
      name: "Gemini Lite",
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      model: "gemini-3.5-flash-lite",
      apiKey: geminiKey,
    });
  }
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    providers.push({
      name: "Groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      model: "openai/gpt-oss-120b",
      apiKey: groqKey,
    });
    providers.push({
      name: "Groq Small",
      url: "https://api.groq.com/openai/v1/chat/completions",
      model: "openai/gpt-oss-20b",
      apiKey: groqKey,
    });
  }
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  if (openRouterKey) {
    providers.push({
      name: "OpenRouter",
      url: "https://openrouter.ai/api/v1/chat/completions",
      model: "openrouter/free",
      apiKey: openRouterKey,
    });
  }
  const hcnsecKey = process.env.HCNSEC_API_KEY;
  if (hcnsecKey) {
    providers.push({
      name: "HCNSEC",
      url: "https://api.hcnsec.cn/v1/chat/completions",
      model: "auto",
      apiKey: hcnsecKey,
    });
  }
  const synterolinkKey = process.env.SYNTEROLINK_API_KEY;
  if (synterolinkKey) {
    providers.push({
      name: "Synterolink GPT",
      url: "https://api.synterolink.com/v1/chat/completions",
      model: "gpt-5.5",
      apiKey: synterolinkKey,
    });
    providers.push({
      name: "Synterolink Claude",
      url: "https://api.synterolink.com/v1/chat/completions",
      model: "claude-opus-4-7",
      apiKey: synterolinkKey,
    });
  }
  return providers;
}

async function askProvider(
  provider: Provider,
  systemContent: string,
  question: string,
): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const response = await fetch(provider.url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${provider.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: "system", content: systemContent },
          { role: "user", content: question },
        ],
        temperature: 0.4,
        max_tokens: 260,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 200);
      console.error(
        `[ask] ${provider.name} failed: HTTP ${response.status} ${detail}`,
      );
      return null;
    }
    const data = (await response.json().catch(() => null)) as
      | {
          choices?: Array<{
            message?: { content?: unknown };
            text?: unknown;
          }>;
        }
      | null;
    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    let answer = "";
    if (typeof content === "string") {
      answer = content;
    } else if (Array.isArray(content)) {
      answer = content
        .map((part) =>
          part && typeof part === "object" && "text" in part
            ? String((part as { text?: unknown }).text ?? "")
            : "",
        )
        .join("");
    } else if (typeof choice?.text === "string") {
      answer = choice.text;
    }
    if (answer.trim().length === 0) {
      const shape = data
        ? `keys=${Object.keys(data).join(",")} choiceKeys=${choice ? Object.keys(choice).join(",") : "none"}`
        : "unparseable body";
      console.error(`[ask] ${provider.name} returned no answer text (${shape})`);
      return null;
    }
    return answer.trim();
  } catch (error) {
    console.error(
      `[ask] ${provider.name} request error: ${error instanceof Error ? error.message : "unknown"}`,
    );
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
const MAX_QUESTION_LENGTH = 1000;

const requestLog = new Map<string, number[]>();

function clientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(ip: string, now = Date.now()): boolean {
  const recent = (requestLog.get(ip) ?? []).filter(
    (timestamp) => now - timestamp < RATE_WINDOW_MS,
  );
  recent.push(now);
  requestLog.set(ip, recent);
  if (requestLog.size > 1000) {
    for (const [key, timestamps] of requestLog) {
      if (timestamps.every((timestamp) => now - timestamp >= RATE_WINDOW_MS)) {
        requestLog.delete(key);
      }
    }
  }
  return recent.length > RATE_LIMIT;
}

function errorJson(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function buildLiveContext(): Promise<string> {
  const [issResult, launchesResult, quakesResult] = await Promise.allSettled([
    fetchIssPosition(5000),
    fetchUpcomingLaunches(3, 5000),
    fetchEarthquakes(4.5, 5000),
  ]);

  const lines: string[] = [`Current UTC time: ${new Date().toISOString()}.`];

  if (issResult.status === "fulfilled") {
    const iss = issResult.value;
    lines.push(
      `ISS live position: latitude ${iss.latitude.toFixed(2)}°, longitude ${iss.longitude.toFixed(2)}°, altitude ${Math.round(iss.altitudeKm)} km, velocity ${Math.round(iss.velocityKmh)} km/h${iss.visibility ? `, visibility ${iss.visibility}` : ""}.`,
    );
  } else {
    lines.push("ISS live position: missing (feed unavailable).");
  }

  if (launchesResult.status === "fulfilled" && launchesResult.value.length > 0) {
    const launches = launchesResult.value
      .map(
        (launch) =>
          `${launch.name} by ${launch.provider} from ${launch.pad}, ${launch.location}; NET ${launch.net} (${formatCountdown(launch.net)})${launch.status ? `; status ${launch.status}` : ""}`,
      )
      .join(" | ");
    lines.push(`Next launches: ${launches}.`);
  } else {
    lines.push("Next launches: missing (feed unavailable or no launches returned).");
  }

  if (quakesResult.status === "fulfilled") {
    if (quakesResult.value.length > 0) {
      const quakes = quakesResult.value
        .slice(0, 8)
        .map(
          (quake) =>
            `M${quake.magnitude.toFixed(1)} ${quake.place} at ${formatDateTime(quake.time)} (${quake.latitude.toFixed(2)}°, ${quake.longitude.toFixed(2)}°${quake.depthKm !== null ? `, depth ${Math.round(quake.depthKm)} km` : ""})`,
        )
        .join(" | ");
      lines.push(`M4.5+ earthquakes in the last 24 h: ${quakes}.`);
    } else {
      lines.push("M4.5+ earthquakes in the last 24 h: none in the current USGS feed.");
    }
  } else {
    lines.push("M4.5+ earthquakes in the last 24 h: missing (feed unavailable).");
  }

  return lines.join("\n");
}

export async function POST(request: Request) {
  if (isRateLimited(clientIp(request))) {
    return errorJson("Too many questions. Please wait a minute and try again.", 429);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return errorJson("Send a JSON body with a question.", 400);
  }

  const question =
    payload && typeof payload === "object" && "question" in payload
      ? (payload as { question?: unknown }).question
      : undefined;
  if (typeof question !== "string" || question.trim().length === 0) {
    return errorJson("Ask a question first.", 400);
  }
  const trimmedQuestion = question.trim();
  if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
    return errorJson("That question is too long. Please shorten it.", 400);
  }

  const providers = availableProviders();
  if (providers.length === 0) {
    return errorJson("Ask the Universe is not configured yet.", 503);
  }

  const liveContext = await buildLiveContext();
  const systemContent =
    "You are Ask the Universe, Orion's concise space and Earth-science assistant. Answer only space, astronomy, Earth-science, ISS, launch, and earthquake questions. Ground answers in the live context when it is relevant. Keep the answer under 150 words. If the live context is missing, stale, or does not contain the needed fact, say that plainly instead of guessing. If the question is outside space/Earth science, politely redirect to those topics.\n\nLive context:\n" +
    liveContext;

  for (const provider of providers) {
    const answer = await askProvider(provider, systemContent, trimmedQuestion);
    if (answer) {
      return NextResponse.json({ answer });
    }
  }

  return errorJson("The answer service is unavailable right now. Please try again.", 502);
}
