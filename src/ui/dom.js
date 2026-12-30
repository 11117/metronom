// Csak textContent-et használ, így felhasználói adat nem értelmeződik HTML-ként.
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
