/** Creates an element. Text always goes through `textContent`, never as HTML. */
export function element(tag, { children = [], ...properties } = {}) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}
