export function startRouter(routes, render, onImport) {
  const show = () => {
    // megosztott link: a címet rögtön kicseréljük, hogy frissítéskor ne kérdezzen újra
    if (location.hash.startsWith('#/import/')) {
      const link = location.hash;
      history.replaceState(null, '', '#/setlists');
      onImport?.(link);
    }
    const [id, param] = location.hash.replace(/^#\//, '').split('/');
    render(routes.find((r) => r.id === id) ?? routes[0], param);
  };
  addEventListener('hashchange', show);
  show();
}
