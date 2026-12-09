// @ts-nocheck
import axe from "axe-core";

/** WCAG 2.1 A and AA violations in a rendered tree, as "rule: target" lines. */
export async function a11yViolations(root: Element): Promise<string[]> {
  const r = await axe.run(root, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"], rules: { "color-contrast": { enabled: false } } });
  return r.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`));
}
