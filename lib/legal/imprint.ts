import type { LegalSection } from "@/lib/legal/content-types";

export const imprintSections: LegalSection[] = [
  {
    heading: "Anbieter",
    blocks: [
      {
        type: "paragraph",
        text: "Anbieter von KitchenMum ist Paul Konstantin Regler. KitchenMum ist ein Projekt unter der Dachmarke Polymath Productions.",
      },
      {
        type: "paragraph",
        text: "Kittenfeldstraße 2a, 91795 Dollnstein, Bayern, Deutschland",
      },
      {
        type: "paragraph",
        text: "Telefon: +49 152 16217838 · E-Mail: info@reglerproductions.com",
      },
    ],
  },
  {
    heading: "Dachmarke",
    blocks: [
      {
        type: "link",
        label: "Polymath Productions",
        href: "https://reglerproductions.com/",
      },
    ],
  },
  {
    heading: "Verantwortlich für den Inhalt",
    blocks: [
      {
        type: "paragraph",
        text: "Paul Konstantin Regler, Anschrift wie oben (soweit § 18 Abs. 2 MStV auf einzelne Inhalte dieses Angebots anwendbar ist).",
      },
    ],
  },
  {
    heading: "Verbraucherstreitbeilegung",
    blocks: [
      {
        type: "paragraph",
        text: "Der Anbieter ist weder bereit noch verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen (§ 36 VSBG).",
      },
    ],
  },
];
