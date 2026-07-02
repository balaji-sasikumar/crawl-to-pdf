import { NextRequest, NextResponse } from "next/server";
import { generateRequestSchema, parseChatGptShareUrl, assertResolvesToPublicAddress } from "@/lib/validator";
import { crawlConversation } from "@/lib/crawler";
import { parseMessages } from "@/lib/parser";
import { generatePdf } from "@/lib/pdf";
import { getCachedPdf, setCachedPdf } from "@/lib/cache";
import { isRateLimited } from "@/lib/rateLimit";
import { withTimeout } from "@/lib/timeout";
import { AppError, RateLimitError, toAppError } from "@/lib/errors";

export const runtime = "nodejs";
export const maxDuration = 120;

const OVERALL_TIMEOUT_MS = 115_000;

function getClientIdentifier(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "chatgpt-conversation";
}

function errorResponse(error: AppError): NextResponse {
  return NextResponse.json({ error: error.message, code: error.code }, { status: error.statusCode });
}

export async function POST(request: NextRequest) {
  try {
    const clientId = getClientIdentifier(request);
    if (isRateLimited(clientId)) {
      throw new RateLimitError();
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError("Request body must be valid JSON.", 400, "INVALID_BODY");
    }

    const parsedBody = generateRequestSchema.safeParse(body);
    if (!parsedBody.success) {
      throw new AppError(parsedBody.error.issues[0]?.message ?? "Invalid request.", 400, "INVALID_BODY");
    }

    const shareUrl = parseChatGptShareUrl(parsedBody.data.url);
    await assertResolvesToPublicAddress(shareUrl.hostname);

    const cacheKey = shareUrl.toString();
    const cached = getCachedPdf(cacheKey);
    if (cached) {
      return new NextResponse(new Uint8Array(cached.buffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${slugify(cached.title)}.pdf"`,
          "X-Cache": "HIT",
        },
      });
    }

    const pdfBuffer = await withTimeout(
      (async () => {
        const crawlResult = await crawlConversation(cacheKey);
        const messages = await parseMessages(crawlResult.messages);
        return {
          buffer: await generatePdf({
            title: crawlResult.title,
            sourceUrl: crawlResult.sourceUrl,
            generatedAt: new Date(),
            messages,
          }),
          title: crawlResult.title,
        };
      })(),
      OVERALL_TIMEOUT_MS,
    );

    setCachedPdf(cacheKey, pdfBuffer.buffer, pdfBuffer.title);

    return new NextResponse(new Uint8Array(pdfBuffer.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${slugify(pdfBuffer.title)}.pdf"`,
        "X-Cache": "MISS",
      },
    });
  } catch (error) {
    const appError = toAppError(error);
    return errorResponse(appError);
  }
}
