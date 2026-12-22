"use client";

import { useLanguage } from "@/components/language";
import Link from "next/link";
import type { LegalSection } from "@/lib/legal/content-types";

export function LegalSections({
  sections,
}: Readonly<{ sections: LegalSection[] }>) {
  const { t } = useLanguage();
  return (
    <>
      {sections.map((section, index) => (
        <section className="legal-section" key={`${section.heading}-${index}`}>
          <h2>{t(section.heading)}</h2>
          {section.blocks.map((block, blockIndex) => {
            const key = `${section.heading}-${blockIndex}`;
            if (block.type === "paragraph") return <p key={key}>{t(block.text)}</p>;
            if (block.type === "list") {
              return (
                <ul key={key}>
                  {block.items.map((item) => (
                    <li key={item}>{t(item)}</li>
                  ))}
                </ul>
              );
            }
            if (block.type === "notice") {
              return (
                <aside
                  className={`legal-inline-note ${block.tone ?? "warm"}`}
                  key={key}
                >
                  {block.title && <strong>{t(block.title)}</strong>}
                  <p>{t(block.text)}</p>
                </aside>
              );
            }
            return (
              <p key={key}>
                {block.text ? `${t(block.text)} ` : ""}
                {block.href.startsWith("/") ? (
                  <Link href={block.href}>{t(block.label)}</Link>
                ) : (
                  <a href={block.href} target="_blank" rel="noreferrer">
                    {t(block.label)}
                  </a>
                )}
              </p>
            );
          })}
        </section>
      ))}
    </>
  );
}
