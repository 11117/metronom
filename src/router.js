export function startRouter(routes, render) {
  const show = () => {
    const [id, param] = location.hash.replace(/^#\//, '').split('/');
    render(routes.find((r) => r.id === id) ?? routes[0], param);
  };
  addEventListener('hashchange', show);
  show();
}
