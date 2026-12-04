import { ViewTransition } from "react";

/**
 * Re-mounted on every navigation: the old page fades up and out, the new one rises in
 * (View Transitions API; browsers without it simply switch pages). Styles: globals.css → "Page transitions".
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
