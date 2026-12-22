import { selectSupportArticles } from "@/lib/support/openrouter";
import { supportInputWarning } from "@/lib/support/policy";
import { retrieveSupportArticles } from "@/lib/support/retrieval";

const maxBodyBytes = 4096;

async function readQuestion(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json") || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    const parsed = JSON.parse(body + decoder.decode());
    const question = typeof parsed?.question === "string" ? parsed.question.trim() : "";
    return question.length > 0 && question.length <= 500 ? question : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const question = await readQuestion(request);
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
