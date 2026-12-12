/* Any icons the shell needs, drawn inline. No image files, no icon fonts,
   no emoji: every glyph here is a vector that cannot turn into a tofu box. */
window.JY_ICONS = {
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.3 4.6 13a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.4.4.4-.4a4.9 4.9 0 0 1 7 7Z"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v7a3 3 0 0 0 6 0V3"/><path d="M9 10v11"/><path d="M17 3c-1.7 1.4-2.6 3.2-2.6 5.4 0 1.6.9 2.6 2.6 2.9V21"/></svg>',
  craft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 3.5 20.5 9.5"/><path d="M17.5 6.5 6 18"/><path d="M3.5 20.5 6 18"/><path d="M11.5 6.5 17.5 12.5"/></svg>',
  spear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20 17 7"/><path d="M14 4l6 0 0 6-3-3-3 0z" fill="currentColor" stroke="none"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  fire: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c3.2 4 5.8 6.4 5.8 10a5.8 5.8 0 0 1-11.6 0c0-1.7.7-3.1 1.8-4.6.5 1.2 1.2 2 2.3 2.6.2-3 .6-5.4 1.7-8Z"/></svg>',
  tree: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 5 12h3.4L5 17h14l-3.4-5H19Z"/><rect x="10.8" y="16" width="2.4" height="6" rx="1"/></svg>',
  stone: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 10l3-4 6-1 4 4 1 5-4 4H7l-3-4z"/></svg>'
};
(function paintIcons(){
  document.querySelectorAll('[data-icon]').forEach(function(el){
    var n = el.getAttribute('data-icon');
    if (window.JY_ICONS[n]) el.innerHTML = window.JY_ICONS[n];
  });
})();
