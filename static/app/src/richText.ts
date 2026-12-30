/**
 * Converts the small HTML subset the Note editor's toolbar can produce (bold, italic,
 * bullet list, link, plus whatever line-break wrapper the browser inserts) into Atlassian
 * Document Format content nodes. Not a general HTML-to-ADF converter.
 */
type AdfNode = Record<string, unknown>;

function inline(node: ChildNode, marks: AdfNode[]): AdfNode[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    return text ? [{ type: 'text', text, ...(marks.length && { marks }) }] : [];
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as HTMLElement;
  let next = marks;
  if (el.tagName === 'STRONG' || el.tagName === 'B') next = [...marks, { type: 'strong' }];
  else if (el.tagName === 'EM' || el.tagName === 'I') next = [...marks, { type: 'em' }];
  else if (el.tagName === 'A') {
    const href = el.getAttribute('href');
    if (href) next = [...marks, { type: 'link', attrs: { href } }];
  }
  return [...el.childNodes].flatMap((child) => inline(child, next));
}

function paragraph(node: ChildNode): AdfNode | null {
  const content = inline(node, []);
  return content.length ? { type: 'paragraph', content } : null;
}

export function htmlToAdf(html: string): AdfNode[] {
  const template = document.createElement('template');
  template.innerHTML = html;
  const blocks: AdfNode[] = [];

  for (const node of template.content.childNodes) {
    const tag = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement).tagName : '';
    if (tag === 'UL' || tag === 'OL') {
      const items = [...(node as HTMLElement).children]
        .map((li) => paragraph(li))
        .filter((p): p is AdfNode => p !== null)
        .map((p) => ({ type: 'listItem', content: [p] }));
      if (items.length) blocks.push({ type: tag === 'UL' ? 'bulletList' : 'orderedList', content: items });
    } else {
      // Browsers wrap each line in <p> or <div>; a lone top-level text/inline node is a single line.
      const block = paragraph(node);
      if (block) blocks.push(block);
    }
  }
  return blocks.length ? blocks : [{ type: 'paragraph', content: [] }];
}
