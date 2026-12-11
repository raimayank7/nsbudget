/* Hover looks only on devices with a mouse (owner 11 Dec 2026: NSBudget must feel like an app).
   On a phone the browser keeps a tapped button in its hover look until something else is tapped;
   apps never do that. Every rule with :hover moves inside @media (hover:hover) at build time,
   so app.css stays easy to read. Parts of a selector list without :hover stay where they are. */
import type { Plugin } from 'postcss';

export const hoverOnly: Plugin = {
  postcssPlugin: 'nsbudget-hover-only',
  Once(root, { AtRule }) {
    root.walkRules((rule) => {
      if (!rule.selector.includes(':hover')) return;
      type Up = { type: string; params?: string; parent?: unknown };
      for (let p = rule.parent as Up | undefined; p; p = p.parent as Up | undefined) if (p.type === 'atrule' && /hover/.test(p.params ?? '')) return;
      const hover = rule.selectors.filter((s) => s.includes(':hover'));
      const rest = rule.selectors.filter((s) => !s.includes(':hover'));
      const media = new AtRule({ name: 'media', params: '(hover:hover)' });
      media.append(rule.clone({ selectors: hover }));
      rule.after(media);
      if (rest.length) rule.selectors = rest;
      else rule.remove();
    });
  },
};
