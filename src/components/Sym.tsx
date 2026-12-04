import type { CSSProperties } from "react";
import type { SystemKey } from "@/lib/site";

/** Official MEPF brand symbol, used as an alpha mask so it can be recoloured. Never redrawn. */
export default function Sym({ k, color, className = "", style }: { k: SystemKey; color: string; className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={`sym sym-${k} ${className}`} style={{ "--c": color, ...style } as CSSProperties} />;
}
