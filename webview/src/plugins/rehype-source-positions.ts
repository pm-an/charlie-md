import { visit } from 'unist-util-visit';
import type { Root, Element } from 'hast';

const BLOCK_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p',
  'blockquote',
  'pre',
  'ul', 'ol',
  'table',
]);

export default function rehypeSourcePositions() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (
        BLOCK_TAGS.has(node.tagName) &&
        node.position?.start?.line != null &&
        node.position?.end?.line != null
      ) {
        node.properties = node.properties || {};
        node.properties['dataSourceStart'] = node.position.start.line;
        node.properties['dataSourceEnd'] = node.position.end.line;
      }
    });
  };
}
