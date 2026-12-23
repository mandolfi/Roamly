import { Fragment, type ReactNode } from "react";

/** Puts React nodes into a translated string's {placeholders}: rich(t("See the {link}."), { link: <a>…</a> }). Server and client. */
export function rich(s: string, nodes: Record<string, ReactNode>): ReactNode[] {
  return s.split(/(\{\w+\})/g).map((part, i) => {
    const k = part.match(/^\{(\w+)\}$/)?.[1];
    return <Fragment key={i}>{k && k in nodes ? nodes[k] : part}</Fragment>;
  });
}
