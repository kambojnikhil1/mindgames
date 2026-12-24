// Starter opening repertoires (pure data; checked against the book by scripts/validate-lessons.mjs).
/** Ready-made lines for players who don't know what to play yet. */
export const STARTERS: { name: string; color: 'w' | 'b'; description: string; lines: { name: string; pgn: string }[] }[] = [
  {
    name: 'Italian Game',
    color: 'w',
    description: 'Classical development aiming at f7. Great first opening for White.',
    lines: [
      { name: 'Italian: Giuoco Piano', pgn: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O' },
      { name: 'Italian: Two Knights', pgn: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6' },
      { name: 'Italian vs Philidor', pgn: 'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Bc4 O-O' },
    ],
  },
  {
    name: 'London System',
    color: 'w',
    description: 'The same solid setup against almost anything Black plays.',
    lines: [
      { name: 'London vs …d5', pgn: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3' },
      { name: 'London vs King’s Indian', pgn: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3' },
    ],
  },
  {
    name: 'Queen’s Gambit',
    color: 'w',
    description: 'Fight for the center with c4. A timeless main line.',
    lines: [
      { name: 'QGD: Orthodox', pgn: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4' },
      { name: 'QGA', pgn: 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6' },
      { name: 'Slav', pgn: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4' },
    ],
  },
  {
    name: 'Caro-Kann',
    color: 'b',
    description: 'A rock-solid answer to 1.e4 with a healthy pawn structure.',
    lines: [
      { name: 'Caro-Kann: Classical', pgn: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7' },
      { name: 'Caro-Kann: Advance', pgn: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7' },
      { name: 'Caro-Kann: Exchange', pgn: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4' },
    ],
  },
  {
    name: 'Sicilian Defence',
    color: 'b',
    description: 'The fighting choice against 1.e4: unbalanced and ambitious.',
    lines: [
      { name: 'Sicilian: Najdorf', pgn: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6' },
      { name: 'Sicilian: Alapin', pgn: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6' },
    ],
  },
  {
    name: 'Queen’s Gambit Declined',
    color: 'b',
    description: 'Classical and reliable against 1.d4.',
    lines: [
      { name: 'QGD as Black', pgn: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6' },
      { name: 'QGD vs London', pgn: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6' },
    ],
  },
]
