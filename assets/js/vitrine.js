// Página inicial: o produto escolhido na primeira dobra abre a sua aba na segunda, sem recarregar.
// Sem JavaScript, o link faz o mesmo pelo endereço (/?produto=studio#obras).
const destino = document.getElementById('obras');
document.querySelector('.predio')?.addEventListener('click', (evento) => {
    const { target, ctrlKey, metaKey, shiftKey } = evento;
    if (ctrlKey || metaKey || shiftKey || !(target instanceof Element))
        return;
    const id = target.closest('[data-aba]')?.getAttribute('data-aba');
    const aba = id ? document.getElementById(`aba-${id}`) : null;
    if (!destino || !(aba instanceof HTMLInputElement))
        return;
    evento.preventDefault();
    aba.checked = true;
    aba.focus({ preventScroll: true });
    destino.scrollIntoView();
});

// Site estático: o servidor não lê ?produto=, então a aba pedida é marcada aqui.
(() => {
  const id = new URLSearchParams(location.search).get('produto');
  const aba = id ? document.getElementById(`aba-${id}`) : null;
  if (aba instanceof HTMLInputElement) aba.checked = true;
})();
