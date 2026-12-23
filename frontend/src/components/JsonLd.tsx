import { useEffect } from "react";

type Props = {
  /** Stable id so the script is easy to find and replace. */
  id: string;
  data: Record<string, unknown>;
};

/** Renders schema.org structured data into <head> for as long as it is mounted. */
export function JsonLd({ id, data }: Props) {
  const json = JSON.stringify(data);

  useEffect(() => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = id;
    script.textContent = json;
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [id, json]);

  return null;
}
