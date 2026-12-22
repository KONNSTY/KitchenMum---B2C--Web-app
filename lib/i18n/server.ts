import { cookies } from "next/headers";
import { languageCookie, languageOf, translator } from ".";

export async function requestLanguage() {
  return languageOf((await cookies()).get(languageCookie)?.value);
}

export async function pageMetadata(title: string, description: string) {
  const t = translator(await requestLanguage());
  return { title: t(title), description: t(description) };
}
