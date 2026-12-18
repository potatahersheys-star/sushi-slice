/* Sushi Slice — the shop catalog: looks only, never anything that makes a puzzle easier.
   Each category has a free starter. Most things cost coins; chapter rewards are earned by finishing a chapter.
   How a look appears lives in css/style.css (sk-*, bx-*, rm-*, bd-* classes on #app), the knives and chefs in
   js/art.js, and the music themes in js/audio.js. */
(function () {
  'use strict';
  const SS = window.SS;

  SS.shopCats = [
    { id: 'skin', name: 'Sushi', icon: 'bowl', blurb: 'How every piece of sushi looks.' },
    { id: 'bento', name: 'Bento', icon: 'grid', blurb: 'The box you pack.' },
    { id: 'room', name: 'Restaurant', icon: 'home', blurb: 'The room around the counter.' },
    { id: 'board', name: 'Board', icon: 'list', blurb: 'Where the slicing happens.' },
    { id: 'knife', name: 'Knife', icon: 'knife', blurb: 'Your knife and the sparkle when it cuts.' },
    { id: 'chef', name: 'Chef', icon: 'star', blurb: 'Your little helper in the corner.' },
    { id: 'music', name: 'Music', icon: 'music', blurb: 'What plays while you work.' }
  ];

  SS.shopItems = {
    skin: [
      { id: 'classic', name: 'Classic Oshi', price: 0, desc: 'Pressed sushi, simple and sweet.' },
      { id: 'nori', name: 'Nori Belt', price: 150, desc: 'A crisp seaweed wrap around every piece.' },
      { id: 'sesame', name: 'Sesame Sprinkle', reward: 'apprentice', desc: 'Toasted sesame on top.' },
      { id: 'roe', name: 'Pearl Roe', price: 250, desc: 'Little orange pearls of tobiko.' },
      { id: 'sakura', name: 'Sakura Rice', price: 300, desc: 'Pink rice and falling petals.' },
      { id: 'black', name: 'Black Rice', price: 200, desc: 'Nutty purple-black rice.' },
      { id: 'golden', name: 'Golden Flakes', reward: 'master', desc: 'Gold leaf for a true master.' }
    ],
    bento: [
      { id: 'hinoki', name: 'Hinoki Wood', price: 0, desc: 'Pale cypress, warm and plain.' },
      { id: 'bamboo', name: 'Bamboo Weave', price: 200, desc: 'Woven green-gold bamboo.' },
      { id: 'lacquer', name: 'Red Lacquer', reward: 'cutter', desc: 'Glossy red with a black rim.' },
      { id: 'sakura', name: 'Sakura Pink', price: 250, desc: 'Soft pink with a blossom pattern.' },
      { id: 'matcha', name: 'Matcha Glaze', price: 300, desc: 'Creamy green ceramic.' },
      { id: 'midnight', name: 'Midnight Gold', price: 500, desc: 'Deep indigo with gold trim.' }
    ],
    room: [
      { id: 'counter', name: 'Cozy Counter', price: 0, desc: 'Paper lanterns and a warm wooden counter.' },
      { id: 'sakura', name: 'Sakura Garden', price: 300, desc: 'Lunch under the cherry blossoms.' },
      { id: 'tatami', name: 'Tatami Room', reward: 'bento', desc: 'Straw mats and paper screens.' },
      { id: 'seaside', name: 'Seaside Stall', price: 300, desc: 'Gentle waves just outside.' },
      { id: 'autumn', name: 'Autumn Maple', price: 350, desc: 'Red and gold leaves drifting by.' },
      { id: 'lantern', name: 'Lantern Evening', price: 450, desc: 'A warm summer evening glow.' }
    ],
    board: [
      { id: 'hinoki', name: 'Hinoki Board', price: 0, desc: 'The classic pale wooden board.' },
      { id: 'bamboo', name: 'Bamboo Strips', reward: 'beginner', desc: 'Light, striped bamboo.' },
      { id: 'walnut', name: 'Walnut', price: 200, desc: 'Rich, dark and smooth.' },
      { id: 'makisu', name: 'Makisu Mat', price: 250, desc: 'A rolling mat, the sushi chef’s friend.' },
      { id: 'cherry', name: 'Cherry Wood', price: 300, desc: 'Rosy, fine-grained wood.' },
      { id: 'marble', name: 'Marble Slab', price: 350, desc: 'Cool, creamy stone.' }
    ],
    knife: [
      { id: 'classic', name: 'Classic Yanagiba', price: 0, fx: 'rice', desc: 'Steel and wood. Rice sparkles.' },
      { id: 'bamboo', name: 'Bamboo Handle', price: 200, fx: 'leaf', desc: 'Leaves flutter as you cut.' },
      { id: 'ocean', name: 'Ocean Wave', price: 250, fx: 'bubble', desc: 'Every cut makes bubbles.' },
      { id: 'sakura', name: 'Sakura Blade', price: 300, fx: 'petal', desc: 'Cherry blossom petals.' },
      { id: 'ember', name: 'Kitsune Ember', price: 400, fx: 'ember', desc: 'Warm little sparks.' },
      { id: 'golden', name: 'Golden Edge', reward: 'grand', fx: 'star', desc: 'Stars for a Grand Chef.' }
    ],
    chef: [
      { id: 'maki', name: 'Maki-chan', price: 0, desc: 'A cheerful maki roll.' },
      { id: 'onigiri', name: 'Onigiri-chan', price: 200, desc: 'Rice to meet you!' },
      { id: 'tama', name: 'Tama-kun', price: 250, desc: 'A sleepy little tamago.' },
      { id: 'ebi', name: 'Ebi-san', price: 300, desc: 'A proud shrimp nigiri.' },
      { id: 'kani', name: 'Kani-kun', price: 350, desc: 'Snip snip!' },
      { id: 'toro', name: 'Master Toro', reward: 'grand', desc: 'The wise old Grand Chef.' }
    ],
    music: [
      { id: 'teahouse', name: 'Teahouse', price: 0, desc: 'Koto plucks over a soft drone.' },
      { id: 'musicbox', name: 'Music Box', price: 150, desc: 'Tinkling bells.' },
      { id: 'rain', name: 'Rainy Day', price: 250, desc: 'Warm chords and gentle rain.' },
      { id: 'festival', name: 'Summer Festival', price: 300, desc: 'Flute, drums and lanterns.' },
      { id: 'lofi', name: 'Lo-fi Bento', price: 350, desc: 'Mellow keys to slice along to.' }
    ]
  };
  SS.shopDefault = { skin: 'classic', bento: 'hinoki', room: 'counter', board: 'hinoki', knife: 'classic', chef: 'maki', music: 'teahouse' };
  SS.shopItem = (cat, id) => (SS.shopItems[cat] || []).find(it => it.id === id) || SS.shopItems[cat][0];
})();
