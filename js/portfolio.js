/* Portfolio grid: builds the columns, drifts them on scroll, filters the work.
   Must run after the lightbox is initialised (document.ready in the layout),
   because the lightbox numbers the tiles in their original HTML order. */
jQuery(function ($) {
  var section = document.getElementById('portfolio_sec');
  if (!section) return;

  var grid    = section.querySelector('.pf__grid');
  var toggle  = section.querySelector('.pf__toggle');
  var panel   = section.querySelector('.pf__panel');
  var filters = Array.prototype.slice.call(section.querySelectorAll('.pf__filter'));
  var tiles   = Array.prototype.slice.call(grid.querySelectorAll('.pf__tile'));

  var wide    = window.matchMedia('(min-width: 768px)');
  var calm    = window.matchMedia('(prefers-reduced-motion: reduce)');
  var current = 'all';
  var columns = [];   // { el, start, travel }
  var queued  = false;

  // How far down each column starts, as a share of the column width, and the
  // order columns fill up in (centre first, so short lists stay centred).
  var LAYOUTS = {
    wide:   { starts: [0.3, 0, 0.16, 0.42], fill: [1, 2, 0, 3] },
    narrow: { starts: [0, 0.22],            fill: [0, 1] }
  };

  function matches(tile, filter) {
    return filter === 'all' || tile.getAttribute('data-category') === filter;
  }

  function build() {
    var layout = wide.matches ? LAYOUTS.wide : LAYOUTS.narrow;
    var half   = layout.starts.length / 2;

    columns = layout.starts.map(function (start, i) {
      var el = document.createElement('div');
      el.className = 'pf__col ' + (i < half ? 'pf__col--left' : 'pf__col--right');
      return { el: el, offset: start, start: 0, travel: 0, size: 0 };
    });

    tiles.forEach(function (tile) {
      if (!matches(tile, current)) return;
      var shortest = layout.fill.reduce(function (best, i) {
        return columns[i].size < columns[best].size - 0.01 ? i : best;
      }, layout.fill[0]);
      var ratio = tile.classList.contains('pf__tile--tall') ? 1.5
                : tile.classList.contains('pf__tile--poster') ? 1.25 : 4 / 3;
      columns[shortest].el.appendChild(tile);
      columns[shortest].size += ratio;
    });

    grid.replaceChildren.apply(grid, columns.map(function (c) { return c.el; }));
    measure();
  }

  // Every column starts staggered and finishes level with the others at the
  // bottom; the difference between the two is how far it drifts.
  function measure() {
    grid.style.height = '';
    var bottom = 0;
    columns.forEach(function (c) {
      c.height = c.el.offsetHeight;
      c.start  = c.offset * c.el.offsetWidth;
      if (c.height) bottom = Math.max(bottom, c.height + c.start);
    });
    var drifts = !calm.matches && bottom > window.innerHeight * 1.25;
    columns.forEach(function (c) {
      c.travel = drifts && c.height ? bottom - c.height - c.start : 0;
    });
    grid.style.height =
      bottom + parseFloat(getComputedStyle(grid).paddingBottom) + 'px';
    drift();
  }

  function drift() {
    queued = false;
    var box      = grid.getBoundingClientRect();
    var distance = box.height - window.innerHeight;
    var progress = distance > 0 ? Math.min(1, Math.max(0, -box.top / distance)) : 0;
    columns.forEach(function (c) {
      c.el.style.transform =
        'translate3d(0,' + (c.start + c.travel * progress).toFixed(1) + 'px,0)';
    });
  }

  function open() {
    section.classList.add('is-filtering');
    toggle.setAttribute('aria-expanded', 'true');
    section.querySelector('.pf__filter[aria-pressed="true"]').focus({ preventScroll: true });
  }

  function close() {
    if (!section.classList.contains('is-filtering')) return;
    section.classList.remove('is-filtering');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus({ preventScroll: true });
  }

  function apply(filter, label) {
    if (filter === current) return close();
    current = filter;
    filters.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === filter));
    });
    toggle.textContent = filter === 'all' ? 'Filter Work' : 'Filter Work: ' + label;

    grid.classList.add('is-swapping');
    setTimeout(function () {
      build();
      // The list just changed length: start it from the top.
      var top = section.getBoundingClientRect().top;
      if (top < 0) window.scrollTo(0, window.pageYOffset + top);
      drift();
      grid.classList.remove('is-swapping');
      close();
    }, calm.matches ? 0 : 200);
  }

  filters.forEach(function (button) {
    var filter = button.getAttribute('data-filter');
    button.querySelector('b').textContent =
      tiles.filter(function (t) { return matches(t, filter); }).length;
    button.addEventListener('click', function () {
      apply(filter, button.querySelector('span').textContent);
    });
  });

  toggle.addEventListener('click', open);
  section.querySelector('.pf__close').addEventListener('click', close);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
  });

  // While the filter is open, a click on the pushed-aside work closes it
  // rather than opening a project.
  section.addEventListener('click', function (e) {
    if (!section.classList.contains('is-filtering')) return;
    if (panel.contains(e.target) || toggle.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    close();
  }, true);

  window.addEventListener('scroll', function () {
    if (!queued) { queued = true; requestAnimationFrame(drift); }
  }, { passive: true });
  window.addEventListener('resize', measure);
  wide.addEventListener('change', build);
  calm.addEventListener('change', measure);

  section.classList.add('is-ready');
  build();
});
