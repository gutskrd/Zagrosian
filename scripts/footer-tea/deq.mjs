// Deq: the hand tattoos women of the older generation wear, drawn on the hands of the tea scene.
//
// Motifs are lines and dots in millimetres on a surface: on a finger, a runs along the bone and b
// round it; on the back of the hand, a runs from the wrist to the knuckles and b across.

const plus = (a, b, s) => [
  [
    [a - s, b],
    [a + s, b],
  ],
  [
    [a, b - s],
    [a, b + s],
  ],
];
const cross = (a, b, s) => [
  [
    [a - s, b - s],
    [a + s, b + s],
  ],
  [
    [a - s, b + s],
    [a + s, b - s],
  ],
];
/** Four small dots round a point, between the arms of a cross. */
const around = (a, b, s) => [
  [a - s, b, 0.9],
  [a + s, b, 0.9],
  [a, b - s, 0.9],
  [a, b + s, 0.9],
];

/** The tree (dar) up the back of the hand, its branches reaching for the fingers. */
function tree(b) {
  const lines = [
    [
      [12, b],
      [72, b],
    ],
  ];
  const dots = [
    [8.5, b, 1.2],
    [76.5, b, 1.3],
  ];
  for (const a of [24, 38, 52]) {
    for (const side of [-1, 1]) {
      lines.push([
        [a, b],
        [a + 8, b + side * 7.5],
      ]);
      dots.push([a + 10, b + side * 9.4]);
    }
  }
  return { lines, dots };
}

/** The band round the wrist: two lines with a zigzag between them, and a row of dots. */
function band() {
  const zigzag = [];
  for (let b = -22, k = 0; b <= 22; b += 3.6, k++) zigzag.push([k % 2 ? -11.2 : -6.8, b]);
  const dots = [];
  for (let b = -20; b <= 20; b += 5) dots.push([-17.5, b]);
  return {
    lines: [
      [
        [-5, -23],
        [-5, 23],
      ],
      [
        [-13, -23],
        [-13, 23],
      ],
      zigzag,
    ],
    dots,
  };
}

const t = tree(3);

export const deq = {
  fingers: {
    index: { lines: (a) => cross(a, 0, 3.2), dots: () => [], middle: { dots: [[11, 0, 1.3]] } },
    middle: {
      lines: (a) => plus(a, 0, 3.4),
      dots: () => [],
      middle: {
        lines: [
          [
            [9, -2.6],
            [9, 2.6],
          ],
          [
            [12, -2.6],
            [12, 2.6],
          ],
        ],
      },
    },
    // A spine with two chevrons.
    ring: {
      at: 0.62,
      lines: (a) => [
        [
          [a - 5, 0],
          [a + 5, 0],
        ],
        [
          [a - 3.5, -3],
          [a - 1, 0],
          [a - 3.5, 3],
        ],
        [
          [a + 0.5, -3],
          [a + 3, 0],
          [a + 0.5, 3],
        ],
      ],
      dots: () => [],
    },
    little: {
      lines: () => [],
      dots: (a) => [
        [a - 4, 0],
        [a, 0],
        [a + 4, 0],
      ],
    },
    thumb: { at: 0.5, lines: (a) => cross(a, 0, 3), dots: () => [] },
  },
  back: {
    lines: [...t.lines, ...cross(44, -15, 3.4), ...cross(44, 18, 3.4)],
    dots: [...t.dots, ...around(44, -15, 5.6), ...around(44, 18, 5.6)],
  },
  wrist: band(),
};
