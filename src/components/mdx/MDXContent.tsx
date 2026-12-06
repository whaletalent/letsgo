import * as runtime from "react/jsx-runtime";
import type { ComponentType } from "react";
import { createMdxComponents } from "./components";

// Velite compiles MDX to a function body that expects the JSX runtime as
// `arguments[0]`; evaluating it here happens at build time, on the server.
function evaluate(code: string): ComponentType<{ components?: object }> {
  return new Function(code)(runtime).default;
}

export function MDXContent({ code }: { code: string }) {
  const Content = evaluate(code);
  return <Content components={createMdxComponents()} />;
}
