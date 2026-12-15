import type { APIRoute, GetStaticPaths } from 'astro';
import { textPages } from '../lib/pages';

/** English pages as Markdown: /index.md, /privacy.md, /terms.md, /security.md. */
export const getStaticPaths = (async () =>
  (await textPages())
    .filter((page) => page.locale === 'en')
    .map((page) => ({ params: { page: page.slug }, props: { markdown: page.markdown } }))) satisfies GetStaticPaths;

export const GET: APIRoute<{ markdown: string }> = ({ props }) =>
  new Response(props.markdown, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
