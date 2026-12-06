import { createFileRoute } from "@tanstack/react-router";
import { RasdApp } from "@/components/rasd/rasd-app";
import type { Role } from "@/lib/rasd-state";
const titles: Record<Role, string> = {
  organizer: "رصد | لوحة متابعة المباراة",
  spectator: "رصد | سلامة الجمهور والمخارج",
  volunteer: "رصد | فريق السلامة الميداني",
  camera: "رصد | مراقبة الكاميرا ومحاكاة التنبيهات",
};
export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { view: Role } => ({
    view:
      search["view"] === "spectator" ||
      search["view"] === "volunteer" ||
      search["view"] === "camera"
        ? search["view"]
        : "organizer",
  }),
  head: ({ match }) => ({
    meta: [
      { title: titles[match.search.view] },
      {
        name: "description",
        content:
          "رصد آمن… لكل مباراة. متابعة سلامة الحشود والمخارج والبلاغات وإدارة الطوارئ في المباريات المحلية.",
      },
      { property: "og:title", content: titles[match.search.view] },
      {
        property: "og:description",
        content:
          "منصة رصد لسلامة المباريات: متابعة البلاغات، خريطة المخارج، فريق المتطوعين وتنبيهات الإخلاء.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  const { view } = Route.useSearch();
  return <RasdApp role={view} />;
}
