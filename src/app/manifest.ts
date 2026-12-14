import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${site.name} — ${site.college}`,
    short_name: site.name,
    description: site.description,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f8fafc",
    theme_color: "#1e5eff",
    dir: "rtl",
    lang: "ar",
    categories: ["education", "medical"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "تسجيل الحضور (QR)",
        short_name: "الحضور",
        url: "/student/attendance",
      },
      {
        name: "درجاتي",
        short_name: "الدرجات",
        url: "/student/grades",
      },
      {
        name: "الملازم بدون نت",
        short_name: "بدون نت",
        url: "/student/offline",
      },
      {
        name: "إعدادات الحساب",
        short_name: "الإعدادات",
        url: "/settings",
      },
    ],
  };
}
