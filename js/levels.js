/* Sushi Slice — the campaign: six chapters of hand-picked puzzles, plus the Perfect Cut and Challenge sets.

   A level:
     name      shown in the menus
     box       rows of the bento: '.' a square, a letter a named section (dividers run between sections), '#' a garnish
     rules     section letter → the only ingredient it takes ('salmon|tuna' for either)
     boxes     instead of box/rules for more than one bento: [{ map, rules }]
     sushi     [[ingredient, shape, { lock: true }]]   shape rows split by '/', 1 = a square; lock = can't be cut
     limit     most cuts allowed (default: see SS.limitFor below)
     slack     spare cuts (default: the chapter's; 1 outside the chapters)
     undo      how many slices may be undone (default: the chapter's, else as many as you like); moves can always be
               taken back
     turn      false = pieces can't be turned
     goal      an order: { count: { tuna: 3 } } exact pieces, { same: ['tuna'] } equal sizes, { max: 2 } / { min: 2 } piece sizes
     customer  who is ordering (js/art.js customers) and say: what they ask for
     tip       a line from the coach at the start;  tut: tutorial steps (see js/game.js)
     twist     Challenge levels: the special rule in one line (shown in the list, at the start and when paused)
   One slice of the knife cuts every piece lined up touching along it on the cutting board, and counts as one cut.
   Each level's "target" (3 stars) is the fewest slices, stacking pieces wherever that helps; "single" is the fewest
   when every slice cuts only one piece. Both, and one known solution, live in js/leveldata.js, made by
   tools/build-levels.js. If that file is missing or out of date the game works them out itself. */
(function () {
  'use strict';
  const SS = window.SS;
  const L = (name, box, sushi, o) => Object.assign({ name, box, sushi }, o || {});
  const B = (w, h) => Array(h).fill('.'.repeat(w));          // a plain w × h bento
  const two = (a, b) => ({ boxes: [a, b] });                    // two bentos side by side
  const lock = { lock: true };

  SS.chapters = [
    {
      id: 'beginner', name: 'The Beginner Chef', jp: '見習い', tint: '#f4a96d', slack: 2, coins: 10,
      blurb: 'Learn the knife on tiny bentos. Plenty of spare cuts!',
      reward: { cat: 'board', id: 'bamboo' },
      levels: [
        L('First Slice', ['..', '..'], [['salmon', '1111']], {
          tut: [
            { until: 'aim', want: '0v2', point: 'line:0:v2', text: 'Welcome, chef! This salmon roll is too long for the bento. Tap the middle of the roll to aim your knife.' },
            { until: 'cut', want: '0v2', point: 'slice', text: 'The dashed line shows where you’ll cut. Tap Slice! (or tap the same spot again).' },
            { until: 'place', point: 'box', text: 'Lovely! Now drag each piece into the bento box.' },
            { until: 'win', text: 'Fill every square of the bento to finish.' }
          ]
        }),
        L('Top to Bottom', ['..', '..'], [['tuna', '1/1/1/1']], {
          tut: [
            { until: 'cut', point: 'line:0:h2', text: 'Cuts can go across, too. Aim between two squares to cut straight through.' },
            { until: 'win', point: 'box', text: 'Now pack the pieces side by side.' }
          ]
        }),
        L('Little Leftover', ['..', '..'], [['egg', '111'], ['cucumber', '1']], {
          tut: [{ until: 'win', text: 'Two kinds of sushi! Only the egg needs a cut. The cucumber fits as it is.' }]
        }),
        L('Turn It Around', ['..', '..', '..'], [['salmon', '111111']], {
          tut: [
            { until: 'cut', text: 'This bento is tall and thin. One clever cut is all it needs…' },
            { until: 'turn', point: 'turn', text: 'Too wide to fit? Tap a piece, then Turn to stand it up. You can also right-click it, or press R while dragging.' },
            { until: 'win', text: 'Turning pieces can save you cuts!' }
          ]
        }),
        L('Three in a Row', ['...', '...', '...'], [['cucumber', '111111111']], {
          tut: [{ until: 'cut', point: 'counter', text: 'This one needs two cuts. The knife counter shows the cuts you have left, and gold marks the three-star number.' }]
        }),
        L('Two Rolls', ['...', '...', '...'], [['salmon', '11/11'], ['tuna', '11111']], {
          tip: 'Where you cut matters. Picture the space the salmon leaves behind.'
        }),
        L('Second Thoughts', ['...', '...', '...'], [['salmon', '111111'], ['cucumber', '111']], {
          tut: [{ until: 'win', point: 'undo', text: 'Made a cut you regret? Undo sticks the pieces back together, and you get the cut back.' }]
        }),
        L('Little Helper', ['...', '...', '...'], [['egg', '11/11/11/11'], ['crab', '1']], {
          tut: [{ until: 'win', point: 'hint', text: 'Stuck? The lightbulb shows a good next step. Hints cost a star, though.' }]
        }),
        L('Square Meal', ['...', '...', '...'], [['tuna', '1111'], ['salmon', '11111']], {
          tut: [
            { until: 'stack', point: 'piece:0', text: 'Both rolls are too long. Two cuts? A clever chef needs only one! Drag the tuna right up against the salmon, left ends lined up.' },
            { until: 'cut', multi: 2, point: 'line:1:v3', text: 'They touch, so one slice goes through both. Aim three squares in from the left, then Slice!' },
            { until: 'win', point: 'box', text: 'Two rolls, one cut! Lining pieces up saves cuts. Now pack all four pieces.' }
          ]
        }),
        L('Chef’s Exam', ['...', '...', '...'], [['salmon', '1111/1111'], ['egg', '1']], {
          tip: 'Your first exam! Use the fewest cuts you can for three stars.', customer: 'neko', say: 'One bento, please. Neat and tidy!'
        })
      ]
    },
    {
      id: 'apprentice', name: 'The Sushi Apprentice', jp: '弟子', tint: '#9cc08a', slack: 1, coins: 15,
      blurb: 'L-shapes, odd shapes and bigger bentos. Fewer spare cuts.',
      reward: { cat: 'skin', id: 'sesame' },
      levels: [
        L('Look Before You Slice', B(3, 3), [['tuna', '1../11./111'], ['cucumber', '11/1.']], {
          tip: 'Not every bento needs a cut. Try turning a piece before you reach for the knife!'
        }),
        L('Corner Shop', B(3, 4), [['tuna', '11/1./1.'], ['shrimp', '11111/1..../1..../1....']], {
          tip: 'L-shaped sushi! One cut in just the right spot is all it takes.'
        }),
        L('Crossroads', B(3, 4), [['egg', '.1../1111/.1..'], ['crab', '11/11/1./1.']]),
        L('The Big L', B(4, 4), [['shrimp', '111/1../1../1../1..'], ['salmon', '1111/1111/1...']], {
          tip: 'Two big shapes and one cut. Which one should feel the knife?'
        }),
        L('U-Turn', B(3, 5), [['tuna', '1..1/1..1/1111'], ['crab', '11111/11...']]),
        L('Plus One', B(4, 4), [['crab', '.1./111/.1.'], ['tuna', '111/111/111/1../1..']]),
        L('Odd Ones Out', B(4, 4), [['cucumber', '1../11./.11'], ['crab', '.1./111/.1.'], ['salmon', '.1../1111/.1..']]),
        L('Snack Stack', B(4, 5), [['tuna', '.1./111/.1.'], ['egg', '111111/111.../111.../111...']]),
        L('The Long Way', B(4, 5), [['cucumber', '11111/..1..'], ['egg', '111111'], ['tuna', '11111/..1../..1../..1..']]),
        L('Apprentice Exam', B(4, 5), [['egg', '1../11./.11'], ['salmon', '111111/111111/1...../1...../1.....']], {
          customer: 'kuma', say: 'Something hearty, please. I’m starving!'
        })
      ]
    },
    {
      id: 'cutter', name: 'The Skilled Cutter', jp: '包丁', tint: '#e98f7a', slack: 1, coins: 20,
      blurb: 'Garnishes to work around and sushi that must stay whole.',
      reward: { cat: 'bento', id: 'lacquer' },
      levels: [
        L('Wasabi Dot', ['....', '.#..', '....', '....'], [['shrimp', '111/1../1../1../1..'], ['salmon', '1111/11../11..']], {
          tip: 'That green blob is wasabi. Garnish squares stay empty, so pack around them.'
        }),
        L('Hands Off', B(4, 4), [['tuna', '1111/1111/1...', lock], ['salmon', '111/1../1../1../1..']], {
          tip: 'The lock means this tuna can’t be cut. You can still move it and turn it.'
        }),
        L('Avocado Anchor', B(4, 4), [['avocado', '1111/111./111.', lock], ['tuna', '111./.111']]),
        L('Ginger Corners', ['#....', '.....', '.....', '....#'], [['tuna', '11111/1..../1..../1..../1....'], ['shrimp', '11111/..1../..1..'], ['salmon', '11']]),
        L('Around the Wasabi', ['....', '.#..', '....', '....'], [['cucumber', '.111/111.'], ['egg', '11111/1..../1..../1..../1....']]),
        L('Pickled Pair', ['....', '..#.', '....', '....', '.#..'], [['egg', '1111/1111/111.'], ['cucumber', '111/111/1..']]),
        L('Hold the T', B(4, 5), [['crab', '11111/..1../..1..', lock], ['egg', '1111/1.../1.../1...'], ['tuna', '11../.11./..11']]),
        L('Garnish Garden', ['....', '..#.', '....', '....', '.#..'], [['salmon', '111/111'], ['crab', '11111/11111/1..../1....']]),
        L('Locked In', B(4, 5), [['shrimp', '11111/..1../..1../..1..', lock], ['cucumber', '11/11/1./1./1.'], ['avocado', '.1./111/.1.']]),
        L('Cutter’s Exam', ['.....', '.#...', '.....', '...#.', '.....'], [['crab', '11/11', lock], ['shrimp', '.1./111/.1.'], ['cucumber', '1111/1111/1111/11..']], {
          customer: 'tanuki', say: 'Mind the garnish, and keep my crab in one piece!'
        })
      ]
    },
    {
      id: 'bento', name: 'The Bento Specialist', jp: '弁当', tint: '#e8b964', slack: 1, coins: 25,
      blurb: 'Sections, customer orders and special requests.',
      reward: { cat: 'room', id: 'tatami' },
      levels: [
        L('Two Rooms', ['AABB', 'AABB', 'AABB'], [['tuna', '11111/1..../1....'], ['salmon', '11../.111']], {
          tip: 'A divider splits this bento in two. No piece can cross it.'
        }),
        L('Salmon Side', ['AAB', 'AAB', 'AAB', 'AAB'], [['salmon', '11111/1..../1..../1....'], ['tuna', '11./.11']], {
          rules: { A: 'salmon' }, tip: 'See the tag on the box? That side only takes salmon.'
        }),
        L('Three Pieces, Please', B(4, 4), [['tuna', '1.../11../111./1111'], ['egg', '11../.11./..11']], {
          goal: { count: { tuna: 3 } }, customer: 'usagi', say: 'Exactly three pieces of tuna, please!'
        }),
        L('Fair Shares', B(4, 4), [['salmon', '11111/1111.'], ['cucumber', '11/1.'], ['egg', '11/1./1.']], {
          goal: { same: ['salmon'] }, customer: 'kitsune', say: 'My twins squabble over salmon. Make every piece the same size!'
        }),
        L('Shrimp Shelf', ['AAB', 'A#B', 'AAB', 'CCC'], [['shrimp', '111/1..'], ['crab', '11111'], ['salmon', '11']], {
          rules: { C: 'shrimp' }
        }),
        L('Little Bites', B(4, 4), [['crab', '.1../1111/.1..'], ['shrimp', '1111/1111/11..']], {
          goal: { max: 4 }, customer: 'pengin', say: 'Small bites for a small beak! Nothing bigger than four squares.'
        }),
        L('Three Rooms', ['AAAB', 'AAAB', 'CCCB'], [['tuna', '11/1./1./1./1.'], ['egg', '11/11'], ['avocado', '11']], {
          rules: { A: 'tuna', C: 'egg' }
        }),
        L('Hearty Helpings', B(4, 4), [['avocado', '11/1./1./1./1.'], ['cucumber', '1111/.11./.11./.11.']], {
          goal: { min: 3 }, customer: 'kuma', say: 'Big pieces only! Every piece at least three squares.'
        }),
        L('Egg Count', ['AABB', 'AABB', 'CCBB', 'CCBB'], [['egg', '11111/111../111..'], ['tuna', '111'], ['avocado', '11']], {
          goal: { count: { egg: 3 } }, customer: 'fukurou', say: 'Three pieces of tamago, if you please. Hoo!'
        }),
        L('Specialist Exam', ['AAABB', 'AAABB', 'CC.BB', 'CC...'], [['salmon', '111/.1./.1./.1.'], ['tuna', '11111/1111.'], ['egg', '111/11.']], {
          rules: { A: 'salmon', B: 'tuna' }, customer: 'neko', say: 'Salmon on the left, tuna on the right. Purr-fect!'
        })
      ]
    },
    {
      id: 'master', name: 'The Sushi Master', jp: '名人', tint: '#8fb3d9', slack: 0, coins: 30, undo: 3,
      blurb: 'Big grids, two bentos at once and no spare cuts.',
      reward: { cat: 'skin', id: 'golden' },
      levels: [
        L('Twin Bentos', null, [['cucumber', '111/.1./.1.'], ['egg', '1111/111./111./111.']], Object.assign(two({ map: B(3, 3) }, { map: B(3, 3) }), {
          tip: 'Two bentos to fill! And from now on there are no spare cuts.'
        })),
        L('Double Order', null, [['tuna', '.1../1111/.1..'], ['crab', '1111/1111/11../11..']], two({ map: B(3, 3) }, { map: B(3, 3) })),
        L('Big Slab', B(6, 5), [['egg', '.1./111/.1.'], ['crab', '111111/111111/111111/111111/1.....']]),
        L('Lunch for Two', null, [['cucumber', '11/1./1./1./1.'], ['egg', '11111/1..../1..../1....'], ['tuna', '11111/..1../..1..']], two({ map: B(4, 3) }, { map: B(3, 3) })),
        L('Wasabi Window', null, [['tuna', '11/11/11/1./1.'], ['cucumber', '111/.1.'], ['egg', '1111/1.../1.../1.../1...']], two({ map: ['...', '.#.', '...'] }, { map: B(4, 3) })),
        L('Egg on Top', null, [['egg', '.1../1111/.1..'], ['salmon', '1..1/1..1/1111'], ['tuna', '111/1..']], two({ map: ['AAA', 'BBB', 'BBB'], rules: { A: 'egg' } }, { map: B(3, 3) })),
        L('Twin Trays', null, [['salmon', '111/1../1../1../1..'], ['tuna', '11111/11111/1..../1....'], ['cucumber', '.1./111/.1.']], two({ map: B(4, 3) }, { map: B(4, 3) })),
        L('Tamago Lock', ['......', '..#...', '......', '...#..', '......'], [['egg', '.1../1111/.1..', lock], ['salmon', '111111/1...../1...../1.....'], ['shrimp', '111/111/111/11./11.']]),
        L('Left and Right', ['AAABB', 'AAABB', 'CC.BB', 'CC...'], [['salmon', '111/111/1../1../1..'], ['tuna', '11111/1..../1....'], ['egg', '111/.1.']], {
          rules: { A: 'salmon', B: 'tuna' }
        }),
        L('Master’s Exam', null, [['egg', '.11/11.'], ['salmon', '1111/.11./.11./.11.'], ['tuna', '111/.1.']], Object.assign(two({ map: ['AAA', 'BBB', 'BBB'], rules: { A: 'egg' } }, { map: B(3, 3) }), {
          customer: 'kitsune', say: 'Two bentos, tamago on top. Don’t waste a single cut!'
        }))
      ]
    },
    {
      id: 'grand', name: 'The Grand Sushi Chef', jp: '大将', tint: '#c49bd6', slack: 0, coins: 40, undo: 1,
      blurb: 'Expert puzzles that use everything you’ve learned.',
      reward: [{ cat: 'knife', id: 'golden' }, { cat: 'chef', id: 'toro' }],
      levels: [
        L('Mirror, Mirror', null, [['shrimp', '111/.1./.1./.1.'], ['crab', '.1../1111/.1..']], Object.assign(two({ map: ['AAA', 'BBB'], rules: { A: 'shrimp', B: 'crab' } }, { map: ['AAA', 'BBB'], rules: { A: 'crab', B: 'shrimp' } }), {
          tip: 'Each bento wants its shrimp and crab the other way round. Only one slice can be undone from here on!'
        })),
        L('Stepping Stones', ['.#...', '...#.', '#....', '..#..', '....#'], [['cucumber', '111111/11111./11111.'], ['avocado', '11'], ['crab', '11']]),
        L('Hole in One', ['......', '......', '..##..', '......', '......'], [['crab', '111/111/111/111/1..'], ['tuna', '11../.11./..11', lock], ['avocado', '11111/11.../11...']]),
        L('Salmon Ring', null, [['salmon', '111/111/111/111/1..'], ['tuna', '.11/11.'], ['egg', '11']], two({ map: ['AAA', 'A#A', 'AAA'], rules: { A: 'salmon' } }, { map: ['....', '.#..', '....'] })),
        L('Bite-Size Banquet', B(5, 5), [['salmon', '111111/111111'], ['tuna', '111/111/111'], ['avocado', '11./.11']], {
          goal: { max: 4 }, customer: 'pengin', say: 'A whole banquet of little bites, please!'
        }),
        L('Golden Rule', null, [['salmon', '111/111/111/11./11.'], ['tuna', '.11/11.'], ['egg', '111', lock]], two({ map: ['AAAA', 'A#AA', 'AAAA'], rules: { A: 'salmon|tuna' } }, { map: ['BBB', 'B.B', 'CCC'], rules: { C: 'egg' } })),
        L('Four Tuna', null, [['tuna', '11/11'], ['crab', '1111/1111/1111/11..']], Object.assign(two({ map: B(3, 3) }, { map: B(3, 3) }), {
          goal: { count: { tuna: 4 } }, customer: 'usagi', say: 'Four little tuna pieces, spread over two bentos!'
        })),
        L('Fair Salmon', ['AABBB', 'AABBB', 'AABBB', 'CCCCC'], [['egg', '1111/1...'], ['salmon', '111/111/111/1..'], ['tuna', '111/11.']], {
          rules: { C: 'egg' }, goal: { same: ['salmon'] }, customer: 'neko', say: 'Equal salmon, and tamago along the bottom. Meow!'
        }),
        L('Two Masters', ['AAABB', 'AAABB', 'A#.BB', 'CC..#', 'CC...'], [['tuna', '1111/.11./.11./.11.'], ['salmon', '11111/..1../..1..'], ['cucumber', '11/1./1./1./1.']], {
          rules: { A: 'tuna', B: 'salmon' }
        }),
        L('Grand Banquet', ['AAABB', 'AAABB', 'A#.BB', 'CC..#', 'CC...'], [['tuna', '111111/1...../1...../1.....'], ['salmon', '1111/.11.'], ['cucumber', '111111/1...../1.....']], {
          rules: { A: 'tuna', B: 'salmon' }, customer: 'fukurou', say: 'The finest bento in the land, Grand Chef. Show me the right cuts!'
        })
      ]
    }
  ];

  /* Perfect Cut mode: the cut limit is exactly the fewest slices possible, stacking included (lv.exact). */
  SS.perfectSet = [
    L('Clean Start', B(3, 5), [['cucumber', '1..1/1..1/1111'], ['salmon', '1111/111.']]),
    L('U and Me', B(3, 5), [['salmon', '1..1/1..1/1111'], ['egg', '11/11/11/1.']]),
    L('Snap', B(3, 5), [['shrimp', '1..1/1..1/1111'], ['cucumber', '11111/1..../1....']]),
    L('Neat Trio', B(4, 4), [['egg', '11111'], ['tuna', '11111'], ['avocado', '1111/1.../1...']]),
    L('Long Ls', B(4, 4), [['cucumber', '1111/1.../1.../1.../1...'], ['salmon', '11111/1..../1..../1....']]),
    L('Square Deal', B(4, 4), [['egg', '11111/1..../1....'], ['salmon', '.1./111/.1.'], ['shrimp', '11/11']]),
    L('Wasabi Wall', ['....', '..#.', '....', '....', '.#..'], [['tuna', '11111/111../111../111..'], ['shrimp', '1111']]),
    L('Pickle Path', ['....', '..#.', '....', '....', '.#..'], [['egg', '.11/11.'], ['cucumber', '1111/1111/111./111.']]),
    L('Slab and Steps', B(4, 5), [['avocado', '111111/111111/11....'], ['crab', '11../.11./..11']]),
    L('Corner Cross', ['#....', '.....', '.....', '....#'], [['shrimp', '11111/11...'], ['crab', '.1./111/.1.'], ['tuna', '11111/..1..']]),
    L('Tuna Tower', B(4, 4), [['tuna', '1111/11../11../11../11..'], ['egg', '.11/11.']]),
    L('Big Five', B(5, 5), [['egg', '111111/11....'], ['shrimp', '.1./111/.1.'], ['cucumber', '1111/11../11../11../11..']]),
    L('Twin Ts', null, [['shrimp', '111/.1./.1./.1.'], ['cucumber', '1111/1111/11../11..']], two({ map: B(3, 3) }, { map: B(3, 3) })),
    L('U-Boat', null, [['crab', '1...1/1...1/11111'], ['tuna', '11111/..1..'], ['salmon', '11/1./1./1./1.']], two({ map: B(4, 3) }, { map: B(3, 3) })),
    L('Wasabi Pair', null, [['shrimp', '11111/11111/1..../1....'], ['crab', '.1../1111/.1..'], ['salmon', '11']], two({ map: ['...', '.#.', '...'] }, { map: B(4, 3) })),
    L('S-Bend', null, [['shrimp', '111/11./11./11./11.'], ['avocado', '11../.11./..11'], ['egg', '11/1.']], two({ map: ['...', '.#.', '...'] }, { map: B(4, 3) })),
    L('Two Trays', null, [['tuna', '.1./111/.1.'], ['crab', '11111/11...'], ['avocado', '111/111/11./11./11.']], two({ map: B(4, 3) }, { map: B(4, 3) })),
    L('Crab Corner', ['.....', '.#...', '.....', '...#.', '.....'], [['crab', '.1../1111/.1..', lock], ['tuna', '1111/11../11../11../11..'], ['egg', '1../11./.11']]),
    L('Hole in the Middle', ['......', '......', '..##..', '......', '......'], [['crab', '111/.1.'], ['egg', '.1../1111/.1..', lock], ['tuna', '111111/111.../111.../111.../111...']]),
    L('Perfect Finale', ['......', '..#...', '......', '...#..', '......'], [['egg', '.1./111/.1.', lock], ['shrimp', '11111/111../111..'], ['cucumber', '1111/1111/11../11..']])
  ];
  /* Challenge mode: one twist each. */
  SS.challengeSet = [
    L('No Turning Back', B(3, 4), [['shrimp', '111/1../1../1../1..'], ['egg', '1111/1...']], {
      turn: false, twist: 'No turning! Every piece stays the way it faces.'
    }),
    L('One Clean Cut', ['....', '.#..', '....', '....'], [['egg', '111/111/1../1..'], ['avocado', '1...1/11111']], {
      slack: 0, twist: 'Exactly one cut. Make it count!'
    }),
    L('Rainbow Bento', ['AABBC', 'ADDBC', 'EEDFC', 'EGGFF'], [['salmon', '11/1.'], ['tuna', '111'], ['cucumber', '111'], ['avocado', '11/.1'], ['egg', '1/1/1'], ['crab', '11/1.'], ['shrimp', '11']], {
      rules: { A: 'salmon', B: 'tuna', C: 'cucumber', D: 'avocado', E: 'egg', F: 'crab', G: 'shrimp' }, slack: 0,
      twist: 'Seven little rooms, seven ingredients. Match every one!'
    }),
    L('The Long Roll', B(4, 3), [['salmon', '111111111111']], {
      slack: 0, twist: 'One very long roll and only the fewest cuts.'
    }),
    L('Bite-Size Party', B(4, 3), [['salmon', '111/111'], ['tuna', '111111']], {
      goal: { max: 2 }, slack: 0, customer: 'pengin', say: 'Party snacks! Nothing bigger than two squares.', twist: 'No piece bigger than two squares.'
    }),
    L('Equal Shares', B(4, 4), [['salmon', '11111/11111'], ['tuna', '1111/11..']], {
      goal: { same: ['salmon', 'tuna'] }, twist: 'All the salmon pieces match, and so do all the tuna.'
    }),
    L('Mirror Bentos', null, [['shrimp', '1111/11..'], ['crab', '.1../1111/.1..']], Object.assign(two({ map: ['AAA', 'BBB'], rules: { A: 'shrimp', B: 'crab' } }, { map: ['AAA', 'BBB'], rules: { A: 'crab', B: 'shrimp' } }), {
      twist: 'Two bentos with opposite rules.'
    })),
    L('Hands Off the Tamago', B(5, 4), [['egg', '11111/..1../..1..', lock], ['egg', '111111/1...../1.....'], ['salmon', '.1./111/.1.']], {
      twist: 'The big tamago must stay in one piece.'
    }),
    L('No Second Chances', null, [['shrimp', '111/1../1../1../1..'], ['cucumber', '111/111/1../1../1..'], ['avocado', '11111/1..../1..../1....']], Object.assign(two({ map: B(4, 3) }, { map: B(4, 3) }), {
      undo: 0, twist: 'No undoing slices in this one. Think before you cut!'
    })),
    L('Party Platter', B(4, 5), [['salmon', '111/111/1../1..'], ['tuna', '111/1..'], ['cucumber', '11111/..1../..1../..1..']], {
      goal: { count: { salmon: 2, tuna: 3 } }, customer: 'tanuki', say: 'Two salmon and three tuna for the party!', twist: 'Exactly two salmon pieces and three tuna pieces.'
    }),
    L('Garden Party', ['.#...', '...#.', '#....', '..#..', '....#'], [['shrimp', '111/111/11./11./11.'], ['egg', '.1../1111/.1..'], ['avocado', '11']], {
      twist: 'Five garnishes to work around!'
    }),
    L('Grand Feast', ['......', '......', '..##..', '......', '......'], [['crab', '111/111/111/111/1..'], ['tuna', '11../.11./..11', lock], ['avocado', '11111/11.../11...']], {
      slack: 0, undo: 1, twist: 'The biggest bento in the house, one undo, and no spare cuts unless you stack.'
    })
  ];

  /* ---------- wiring ---------- */
  SS.chapterById = {};
  SS.levelList = [];
  SS.prepareLevels = function () {
    SS.levelList = [];
    SS.chapters.forEach((ch, ci) => {
      ch.index = ci;
      SS.chapterById[ch.id] = ch;
      ch.levels.forEach((lv, li) => {
        lv.id = ch.id + '-' + (li + 1);
        lv.ch = ch; lv.ci = ci; lv.li = li;
        lv.mode = 'classic';
        SS.levelList.push(lv);
      });
    });
    SS.perfectSet.forEach((lv, i) => { lv.id = 'perfect-' + (i + 1); lv.mode = 'perfect'; lv.li = i; lv.slack = 0; lv.exact = true; });
    SS.challengeSet.forEach((lv, i) => { lv.id = 'challenge-' + (i + 1); lv.mode = 'challenge'; lv.li = i; });
  };
  /** The bentos of a level in the long form. */
  SS.boxesOf = lv => lv.boxes || [{ map: lv.box, rules: lv.rules || null }];
  /** Fingerprint of everything that decides a level's answer (to notice when js/leveldata.js is out of date).
      'slices' marks answers worked out with stacked cuts: data from before stacking won't match. */
  SS.levelSig = lv => SS.hash(JSON.stringify(['slices', SS.boxesOf(lv).map(b => [b.map, b.rules || null]), lv.sushi, lv.goal || null, lv.turn !== false]));
  SS.piecesOf = lv => lv.sushi.map(s => ({ cells: SS.poly.parse(s[1]), kind: SS.kindIndex(s[0]), lock: !!(s[2] && s[2].lock) }));

  /**
   * The cut limit. Stacking only ever saves cuts, so every level keeps the cuts it would need without stacking plus
   * its spare cuts: you can always finish without it, but three stars may need it. Perfect Cut levels (exact) give
   * exactly the fewest slices, so there stacking is a must.
   */
  SS.limitFor = function (lv, info) {
    if (lv.limit != null) return lv.limit;
    const ch = lv.ch || null, slack = lv.slack != null ? lv.slack : ch ? ch.slack : 1;
    return (lv.exact ? info.target : info.single != null ? info.single : info.target) + slack;
  };

  /** The fewest slices for a level, the fewest without stacking, and one known solution:
      { target, single, sol: { steps: [[{i, axis, k}, …] per slice], placed: [[i, rot, x, y], …] } }.
      Generated puzzles carry their own; story levels use js/leveldata.js, or work it out now. */
  const infoCache = {};
  SS.levelInfo = function (lv) {
    if (lv.target != null && lv.sol) return { target: lv.target, single: lv.single != null ? lv.single : lv.target, sol: lv.sol };
    const sig = SS.levelSig(lv), pre = SS.levelData && SS.levelData[lv.id];
    if (pre && pre.sig === sig) return pre;
    const key = lv.id + ':' + sig;
    if (infoCache[key]) return infoCache[key];
    const SV = SS.solver, G = SV.grid(SS.boxesOf(lv)), pieces = SS.piecesOf(lv);
    const o = { turn: lv.turn !== false, goal: SV.normGoal(lv.goal), max: 10, limit: 4e6 };
    const r = SV.minSlices(G, pieces, o), r1 = r ? SV.minCuts(G, pieces, o) : null;
    const out = r ? {
      target: r.cuts, single: r1 ? r1.cuts : r.cuts,
      sol: { steps: r.steps, placed: r.placed.map(p => [p.i, p.rot, p.x, p.y]) }
    } : { target: null };
    return (infoCache[key] = out);
  };
})();
