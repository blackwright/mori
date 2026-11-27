const zalgoUp = [
  '\u030d',
  '\u030e',
  '\u0304',
  '\u0305',
  '\u033f',
  '\u0311',
  '\u0306',
  '\u0310',
  '\u0352',
  '\u0357',
  '\u0351',
  '\u0307',
  '\u0308',
  '\u030a',
  '\u0342',
  '\u0343',
  '\u0344',
  '\u034a',
  '\u034b',
  '\u034c',
  '\u0303',
  '\u0302',
  '\u030c',
  '\u0350',
];
const zalgoDown = [
  '\u0316',
  '\u0317',
  '\u0318',
  '\u0319',
  '\u031c',
  '\u031d',
  '\u031e',
  '\u031f',
  '\u0320',
  '\u0324',
  '\u0325',
  '\u0326',
  '\u0329',
  '\u032a',
  '\u032b',
  '\u032c',
  '\u032d',
  '\u032e',
  '\u032f',
  '\u0330',
  '\u0331',
  '\u0332',
  '\u0333',
  '\u0339',
];
const zalgoMiddle = [
  '\u0315',
  '\u031b',
  '\u0340',
  '\u0341',
  '\u0358',
  '\u0321',
  '\u0322',
  '\u0327',
  '\u0328',
  '\u0334',
  '\u0335',
  '\u0336',
  '\u034f',
  '\u035c',
  '\u035d',
  '\u035e',
  '\u035f',
  '\u0360',
  '\u0362',
  '\u0338',
  '\u0337',
  '\u0361',
  '\u0489',
];

export function zalgoize(text: string, intensity: number): string {
  if (intensity <= 0) {
    return text;
  }

  let result = '';

  for (let char of text) {
    if (Math.random() < intensity / 10) {
      const marksCount = 1 + Math.floor((Math.random() * intensity) / 2);

      for (let i = 0; i < marksCount; i++) {
        const set = [zalgoUp, zalgoDown, zalgoMiddle][
          Math.floor(Math.random() * 3)
        ];
        char += set[Math.floor(Math.random() * set.length)];
      }
    }
    result += char;
  }

  return result;
}

/**
 * Keeps corruption light and readable while the user is still playing
 * (levels 0–8), then jumps to full strength at level 9, when the data link is
 * authorized.
 */
export function zalgoIntensityForLevel(level: number): number {
  return level >= 9 ? 9 : level * 0.3;
}
