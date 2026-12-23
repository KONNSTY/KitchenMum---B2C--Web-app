import { BodyReadError, readBoundedBody } from "@/lib/server/request-body";
import { selectSupportArticles } from "@/lib/support/openrouter";
import { supportInputWarning } from "@/lib/support/policy";
import { retrieveSupportArticles } from "@/lib/support/retrieval";

const maxBodyBytes = 4096;

async function readQuestion(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json") || !request.body) return null;
  try {
    const body = await readBoundedBody(request, maxBodyBytes);
    const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
    const question = typeof parsed?.question === "string" ? parsed.question.trim() : "";
    return question.length > 0 && question.length <= 500 ? question : null;
  } catch (error) {
    if (error instanceof BodyReadError) throw error;
    return null;
  }
}

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  let question: string | null;
  try {
    question = await readQuestion(request);
  } catch (error) {
    if (error instanceof BodyReadError) return Response.json({ message: error.message }, { status: error.status, headers });
    throw error;
  }
  if (!question) return Response.json({ message: "Gib eine Frage mit höchstens 500 Zeichen ein." }, { status: 400, headers });

  const warning = supportInputWarning(question);
  if (warning) return Response.json({ message: warning, articles: [] }, { headers });

  const candidates = retrieveSupportArticles(question);
  const selected = await selectSupportArticles(candidates);
  const articles = selected
    ? selected.flatMap((id) => candidates.filter(({ article }) => article.id === id))
    : candidates.slice(0, 2);

  return Response.json({
    message: articles.length ? "" : "Dazu finde ich keinen passenden Hilfeartikel. Formuliere deine KitchenMum-Frage genauer oder wende dich an den Support.",
    articles: articles.map(({ article: { id, title, answer } }) => ({ id, title, answer })),
  }, { headers });
}
