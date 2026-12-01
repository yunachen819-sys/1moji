/* 1moji · make the whole sidebar nav band clickable, including the
   small gaps / padding around each nav card. */
(function () {
  const sidebar = document.querySelector('.sidebar');
  if (!sidebar) return;
  const nav = sidebar.querySelector('.nav');
  if (!nav) return;

  sidebar.addEventListener('click', (event) => {
    // Real links handle themselves.
    if (event.target.closest('a.nav-item')) return;

    const sideRect = sidebar.getBoundingClientRect();
    if (event.clientX < sideRect.left || event.clientX > sideRect.right) return;

    const navRect = nav.getBoundingClientRect();
    if (event.clientY < navRect.top - 8 || event.clientY > navRect.bottom + 8) return;

    const items = Array.from(nav.querySelectorAll('a.nav-item'));
    if (!items.length) return;

    const row = getComputedStyle(nav).flexDirection === 'row';
    let best = null;
    let bestDistance = Infinity;
    items.forEach((item) => {
      const rect = item.getBoundingClientRect();
      const center = row ? rect.left + rect.width / 2 : rect.top + rect.height / 2;
      const pointer = row ? event.clientX : event.clientY;
      const distance = Math.abs(pointer - center);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = item;
      }
    });

    if (best) window.location.href = best.getAttribute('href');
  });
})();
