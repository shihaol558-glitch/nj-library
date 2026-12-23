(() => {
  'use strict';
  const lines = {
    paper:'M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM14 3v6h5M9 13h6M9 17h5',
    test:'M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9ZM8 12h8M8 16h5',
    book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
    books:'M3 4h4v16H3zM10 4v16M13 6l4-1 4 14-4 1z',
    check:'m5 12 4 4L19 6', help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2l-2 1.6V14m0 3v.1',
    search:'M17 10.5a6.9 6.9 0 1 1-13.8 0 6.9 6.9 0 1 1 13.8 0Zm-2 5 6 6',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2C6 7 6 17 12 22c6-5 6-15 0-20Z',
    math:'M3 7h5m-2.5-2.5v5M15 7h6M4 15l4 4m-4 0 4-4m7 0h6m-6 4h6',
    flask:'M8 3h8m-6 0v7l-6 9a1.4 1.4 0 0 0 1.3 2h13.4a1.4 1.4 0 0 0 1.3-2l-6-9V3M8 14h8',
    trend:'M3 3v18h18M7 15l4-5 3 3 7-8m-5 0h5v5',
    next:'m9 6 6 6-6 6', down:'m6 9 6 6 6-6', back:'m15 6-6 6 6 6',
    collapse:'m7 3 5 5 5-5M7 21l5-5 5 5',
    expand:'m7 8 5-5 5 5M7 16l5 5 5-5', close:'M6 6l12 12M6 18 18 6',
    folder:'M4 5h6l2 2h8a1 1 0 0 1 1 1v11H3V6a1 1 0 0 1 1-1ZM3 10h18',
    openFolder:'M3 19V5h6l2 2h8v3M3 19l3-9h16l-3 9H3Z',
    eye:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
    grade:'M5 4h14l-8 8 8 8H5',
    flag:'M5 21V4q3-2 7 0t7 0v10q-3 2-7 0t-7 0',
    copy:'M9 9h12v12H9ZM5 15H3V3h12v2',
    open:'M13 4h7v7M20 4 10 14M10 5H4v15h15v-6',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
    audio:'M3 16v-4a9 9 0 0 1 18 0v5M3 13h4v7H5a2 2 0 0 1-2-2ZM21 13h-4v7h2a2 2 0 0 0 2-2Z',
    device:'M4 4h16v13H4ZM2 20h20',
    menu:'M4 6h16M4 12h16M4 18h16',
    screen:'M3 4h18v13H3zM12 17v4m-5 0h10M10 8l5 2.5-5 2.5z',
    pen:'M4 17 17 4l3 3L7 20l-4 1zM14 7l3 3',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.3',
    person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21a7 6 0 0 1 14 0',
    cap:'m2 9 10-5 10 5-10 5ZM6 11v6q6 5 12 0v-6m4-2v7',
    full:'M3 9V3h6M15 3h6v6M3 15v6h6m6 0h6v-6'
  };
  window.glyph = (name,size=18) => '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="'+size+'" height="'+size+'"><path d="'+(lines[name]||lines.paper)+'"/></svg>';
})();
