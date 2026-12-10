import { useEffect } from "react";

type PublicPageMetaProps = {
  title: string;
  description: string;
  path: string;
};

export default function PublicPageMeta({ title, description, path }: PublicPageMetaProps) {
  useEffect(() => {
    document.title = title;
    const origin = "https://axisovereign.com";
    const absoluteUrl = `${origin}${path}`;
    const setMeta = (name: string, content: string, property = false) => {
      const attribute = property ? "property" : "name";
      let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, name);
        document.head.appendChild(element);
      }
      element.content = content;
    };
    setMeta("description", description);
    setMeta("og:type", "website", true);
    setMeta("og:title", title, true);
    setMeta("og:description", description, true);
    setMeta("og:url", absoluteUrl, true);
    setMeta("og:site_name", "Axi-Sovereign", true);
    setMeta("twitter:card", "summary", false);
    setMeta("twitter:title", title, false);
    setMeta("twitter:description", description, false);
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = absoluteUrl;
  }, [description, path, title]);

  return null;
}
