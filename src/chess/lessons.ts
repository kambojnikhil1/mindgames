// Interactive chess lessons. Pure data; checked by scripts/validate-lessons.mjs
// (legal moves, real mates, and that "find the move" answers are the engine's choice).

export type Level = 'beginner' | 'intermediate' | 'advanced'

export type LessonStep =
  /** Read-only explanation, optionally with a position and arrows. */
  | { kind: 'info'; text: string; fen?: string; arrows?: [string, string][] }
  /** Play an exact sequence. moves alternate: yours, reply, yours… (UCI). */
  | { kind: 'moves'; text: string; fen: string; moves: string[]; hint?: string; engineCheck?: boolean }
  /** Find any checkmate in one. */
  | { kind: 'mate'; text: string; fen: string; hint?: string }
  /** Play it out against Stockfish until the goal is reached. */
  | { kind: 'goal'; text: string; fen: string; goal: 'mate' | 'promote' | 'hold'; maxMoves: number; hint?: string }

export interface Lesson {
  key: string
  level: Level
  title: string
  summary: string
  icon: string
  steps: LessonStep[]
}

export const LEVELS: { key: Level; title: string; description: string }[] = [
  { key: 'beginner', title: 'Beginner', description: 'How the pieces move, special moves, and your first checkmates.' },
  { key: 'intermediate', title: 'Intermediate', description: 'The tactics that win games: forks, pins, skewers and more.' },
  { key: 'advanced', title: 'Advanced', description: 'Endgames every strong player knows.' },
]

export const LESSONS: Lesson[] = [
  // ---------------------------------------------------------------- Beginner
  {
    key: 'beginner/pieces',
    level: 'beginner',
    title: 'Meet the pieces',
    summary: 'How each piece moves and captures.',
    icon: '♟',
    steps: [
      {
        kind: 'info',
        text: 'Chess is played on an 8×8 board. White moves first, then players take turns. The goal is to checkmate the enemy king: attack it so it cannot escape.',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      },
      { kind: 'moves', text: 'The rook moves in straight lines along ranks and files. Capture the knight with your rook.', fen: '4k3/8/n7/8/8/8/8/R3K3 w - - 0 1', moves: ['a1a6'], hint: 'Slide the rook up the a-file.', engineCheck: false },
      { kind: 'moves', text: 'The bishop moves diagonally, any distance. Capture the black rook.', fen: '4k3/8/8/6r1/8/8/8/2B1K3 w - - 0 1', moves: ['c1g5'], hint: 'Follow the diagonal from c1 up to the right.', engineCheck: false },
      { kind: 'moves', text: 'The queen combines rook and bishop: straight lines and diagonals. Capture the bishop.', fen: '4k3/8/8/8/b7/8/8/3QK3 w - - 0 1', moves: ['d1a4'], hint: 'The diagonal goes d1 → c2 → b3 → a4.', engineCheck: false },
      { kind: 'moves', text: 'The knight jumps in an L shape (two squares one way, one square sideways) and can hop over pieces. Capture the pawn.', fen: '4k3/8/8/8/8/4p3/8/4KN2 w - - 0 1', moves: ['f1e3'], hint: 'From f1 the knight can reach d2, e3, g3 or h2.', engineCheck: false },
      { kind: 'moves', text: 'Pawns move straight forward but capture diagonally. Capture the black pawn.', fen: '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', moves: ['e4d5'], hint: 'Your e-pawn captures one square diagonally forward.', engineCheck: false },
      { kind: 'moves', text: 'The king moves one square in any direction. Your king is in check from the queen, which is unprotected. Capture it!', fen: '4k3/8/8/8/8/8/3q4/4K3 w - - 0 1', moves: ['e1d2'], hint: 'The queen is right next to your king.', engineCheck: false },
    ],
  },
  {
    key: 'beginner/special-moves',
    level: 'beginner',
    title: 'Special moves',
    summary: 'Castling, en passant and promotion.',
    icon: '🏰',
    steps: [
      {
        kind: 'info',
        text: 'Castling moves the king two squares toward a rook, and the rook jumps over to the other side. It tucks the king away and brings the rook into play. You can only castle if neither piece has moved, the squares between are empty, and the king is not in check or passing through an attacked square.',
        fen: '4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1',
        arrows: [['e1', 'g1']],
      },
      { kind: 'moves', text: 'Castle kingside: move your king two squares to the right.', fen: '4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1', moves: ['e1g1'], hint: 'Drag the king from e1 to g1.', engineCheck: false },
      {
        kind: 'info',
        text: 'En passant: if an enemy pawn moves two squares and lands right beside your pawn, you may capture it as if it had moved only one square. You must do it immediately, on the very next move.',
        fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
        arrows: [['e5', 'd6']],
      },
      { kind: 'moves', text: 'Black just played d7–d5. Capture en passant!', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', moves: ['e5d6'], hint: 'Your e5 pawn captures diagonally onto d6.', engineCheck: false },
      { kind: 'moves', text: 'Promotion: a pawn that reaches the last rank becomes a queen, rook, bishop or knight. Promote to a queen with check.', fen: '4k3/1P6/8/8/8/8/8/4K3 w - - 0 1', moves: ['b7b8q'], hint: 'Push the pawn to b8 and choose the queen.', engineCheck: false },
    ],
  },
  {
    key: 'beginner/checkmate',
    level: 'beginner',
    title: 'Check, checkmate and stalemate',
    summary: 'How games are won, and the draw to avoid.',
    icon: '♚',
    steps: [
      { kind: 'info', text: 'Check means the king is attacked. The player in check must get out of it at once: move the king, block the attack, or capture the attacker. If none of those is possible, it is checkmate and the game is over.' },
      { kind: 'mate', text: 'Deliver checkmate in one move. The black king is stuck behind its own pawns.', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', hint: 'Use the rook on the 8th rank.' },
      { kind: 'mate', text: 'Checkmate with the queen. Your king helps by covering the escape squares.', fen: '7k/8/6K1/8/8/8/8/Q7 w - - 0 1', hint: 'Check along the back rank.' },
      {
        kind: 'info',
        text: 'Stalemate: if the player to move is NOT in check but has no legal move, the game is a draw. Here Black to move has no legal moves, so it is stalemate. When you are winning, always leave the enemy king a square to move to until you can mate.',
        fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',
      },
      { kind: 'mate', text: 'Checkmate in one, and be careful: one tempting queen move here is stalemate!', fen: '7k/8/5QK1/8/8/8/8/8 w - - 0 1', hint: 'Give check on the back rank. Qf7 would be stalemate.' },
    ],
  },
  {
    key: 'beginner/values',
    level: 'beginner',
    title: 'Piece values',
    summary: 'Which captures are worth it.',
    icon: '⚖️',
    steps: [
      { kind: 'info', text: 'A rough guide to piece value: pawn = 1, knight = 3, bishop = 3, rook = 5, queen = 9. The king is priceless. Trading a piece for a more valuable one wins material.' },
      { kind: 'moves', text: 'The black knight is undefended. Win it for free.', fen: '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', moves: ['d1d5'], hint: 'Your rook already attacks it.' },
      { kind: 'moves', text: 'Your rook and the black queen attack each other. Take the queen, the most valuable piece!', fen: '3k4/8/2q5/8/4n3/8/8/2R1K3 w - - 0 1', moves: ['c1c6'], hint: 'Look up the c-file.' },
    ],
  },
  {
    key: 'beginner/queen-mate',
    level: 'beginner',
    title: 'Mate with king and queen',
    summary: 'The most important basic checkmate.',
    icon: '👑',
    steps: [
      {
        kind: 'info',
        text: 'With king and queen against a lone king you can always force mate. Use the queen to shrink the box the enemy king lives in (a knight’s move away works well), then bring your king close and mate on the edge. Watch out for stalemate!',
        fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
      },
      { kind: 'goal', text: 'Checkmate Stockfish’s king. You have 30 moves.', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'mate', maxMoves: 30, hint: 'Push the king to the edge with the queen, then walk your king over to help.' },
    ],
  },
  {
    key: 'beginner/rook-mate',
    level: 'beginner',
    title: 'Mate with king and rook',
    summary: 'Use your king and rook together.',
    icon: '🏁',
    steps: [
      {
        kind: 'info',
        text: 'King and rook also beat a lone king. The rook cuts the enemy king off along a rank or file. Your king walks up to face the enemy king (opposition), and then a rook check pushes it back one row at a time until it is mated on the edge.',
        fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
      },
      { kind: 'goal', text: 'Checkmate Stockfish’s king. You have 40 moves.', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'mate', maxMoves: 40, hint: 'Cut the king off with the rook, bring your king up, and check when the kings face each other.' },
    ],
  },
  // ------------------------------------------------------------ Intermediate
  {
    key: 'intermediate/opening-principles',
    level: 'intermediate',
    title: 'Opening principles',
    summary: 'Control the center, develop, castle.',
    icon: '🚀',
    steps: [
      {
        kind: 'info',
        text: 'Three rules for the opening: 1) Control the center with pawns and pieces. 2) Develop your knights and bishops quickly. 3) Castle early to keep your king safe. Avoid moving the same piece twice or bringing the queen out too early.',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        arrows: [['e2', 'e4'], ['d2', 'd4'], ['g1', 'f3'], ['b1', 'c3']],
      },
      { kind: 'moves', text: 'Play the Italian Game: 1. e4 e5 2. Nf3 Nc6 3. Bc4. Center pawn, knight attacks e5, bishop aims at f7.', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'], hint: 'Pawn to e4, knight to f3, bishop to c4.', engineCheck: false },
      { kind: 'moves', text: 'Now castle to finish your development safely.', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', moves: ['e1g1'], hint: 'King to g1.', engineCheck: false },
    ],
  },
  {
    key: 'intermediate/forks',
    level: 'intermediate',
    title: 'Forks',
    summary: 'Attack two things at once.',
    icon: '🍴',
    steps: [
      { kind: 'info', text: 'A fork is one piece attacking two (or more) enemy pieces at the same time. Your opponent can only save one. Knights are the best forkers because they attack in an unusual pattern.' },
      { kind: 'moves', text: 'Find the knight fork: check the king and attack the rook, then win the rook.', fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', moves: ['b5c7', 'e8d7', 'c7a8'], hint: 'Which square attacks both e8 and a8?' },
      { kind: 'moves', text: 'Pawns fork too! Attack both knights with one pawn move, then capture.', fen: '4k3/8/8/2n1n3/8/3P4/8/4K3 w - - 0 1', moves: ['d3d4', 'c5e6', 'd4e5'], hint: 'Push the pawn between the two knights.' },
    ],
  },
  {
    key: 'intermediate/pins',
    level: 'intermediate',
    title: 'Pins',
    summary: 'Freeze a piece in front of a bigger one.',
    icon: '📌',
    steps: [
      { kind: 'info', text: 'A pin attacks a piece that cannot move without exposing something more valuable behind it. If that something is the king, the pinned piece is not allowed to move at all (an absolute pin).' },
      { kind: 'moves', text: 'Pin the black queen to its king with your bishop. The queen is lost: if it takes the bishop, your pawn takes back.', fen: '4k3/3q4/8/8/P7/8/8/4KB2 w - - 0 1', moves: ['f1b5', 'd7b5', 'a4b5'], hint: 'Put the bishop on the diagonal between the queen and the king.' },
    ],
  },
  {
    key: 'intermediate/skewers',
    level: 'intermediate',
    title: 'Skewers',
    summary: 'A pin in reverse.',
    icon: '🍢',
    steps: [
      { kind: 'info', text: 'A skewer attacks a valuable piece (often the king), and when it moves out of the way, you capture the piece behind it.' },
      { kind: 'moves', text: 'Check the king along the long diagonal; when it steps aside, take the queen.', fen: 'q7/8/8/3k4/6B1/8/8/7K w - - 0 1', moves: ['g4f3', 'd5c5', 'f3a8'], hint: 'The king and queen are on the same diagonal.' },
    ],
  },
  {
    key: 'intermediate/discovered',
    level: 'intermediate',
    title: 'Discovered attacks',
    summary: 'Move one piece to unleash another.',
    icon: '💥',
    steps: [
      { kind: 'info', text: 'In a discovered attack, moving one piece opens a line for another piece behind it. A discovered check is especially strong: the moving piece can go anywhere, even to attack the queen, because the opponent must deal with the check first.' },
      { kind: 'moves', text: 'Move the knight to uncover check from your rook, and attack the queen at the same time. Then collect it.', fen: '3k4/8/7q/8/3N4/8/8/3RK3 w - - 0 1', moves: ['d4f5', 'd8c7', 'f5h6'], hint: 'Which knight move attacks h6?' },
    ],
  },
  {
    key: 'intermediate/back-rank',
    level: 'intermediate',
    title: 'Back-rank mates',
    summary: 'When the king’s own pawns trap it.',
    icon: '🧱',
    steps: [
      { kind: 'info', text: 'A king behind an unmoved wall of pawns can be mated by a rook or queen on the back rank. Making a little escape square (luft) with a pawn move like h3 prevents it.' },
      { kind: 'mate', text: 'Mate in one.', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', hint: 'The 8th rank is unguarded.' },
      { kind: 'mate', text: 'Mate in one: the defender can be removed because your rooks are doubled.', fen: '3r2k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1', hint: 'Capture on d8. The other rook backs you up.' },
      { kind: 'mate', text: 'Mate in one with the queen.', fen: '2r3k1/5ppp/8/8/8/8/2Q2PPP/6K1 w - - 0 1', hint: 'The rook on c8 is not protected.' },
    ],
  },
  // ---------------------------------------------------------------- Advanced
  {
    key: 'advanced/opposition',
    level: 'advanced',
    title: 'King and pawn: opposition',
    summary: 'Escort a pawn to promotion.',
    icon: '♔',
    steps: [
      {
        kind: 'info',
        text: 'Kings “have the opposition” when they face each other with one square between, and the OTHER side must move. The side with the opposition makes progress. In king-and-pawn endings, put your king in front of your pawn, not behind it, and use pawn moves as spare tempo to win the opposition.',
        fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1',
      },
      { kind: 'goal', text: 'Promote the pawn against Stockfish’s best defence.', fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', goal: 'promote', maxMoves: 30, hint: 'Lead with the king. Push the pawn only when it gains the opposition.' },
    ],
  },
  {
    key: 'advanced/lucena',
    level: 'advanced',
    title: 'The Lucena position',
    summary: 'Win a rook endgame by building a bridge.',
    icon: '🌉',
    steps: [
      {
        kind: 'info',
        text: 'Lucena: your pawn is on the 7th rank, your king is in front of it, and the enemy king is cut off. The winning plan is to bring your rook to the 4th rank (“build a bridge”), step out with the king, and block the rook checks with your rook.',
        fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
      },
      { kind: 'goal', text: 'Promote the pawn against Stockfish.', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', goal: 'promote', maxMoves: 40, hint: 'Rook to the 4th rank (Rc4), then walk the king out and block checks with the rook.' },
    ],
  },
  {
    key: 'advanced/philidor',
    level: 'advanced',
    title: 'The Philidor defence',
    summary: 'Hold a draw a pawn down.',
    icon: '🛡️',
    steps: [
      {
        kind: 'info',
        text: 'Philidor: when defending rook vs rook and pawn, keep your rook on your 3rd rank (the 6th from White’s side) to stop the enemy king from advancing. As soon as the pawn steps onto that rank, swing your rook behind it and check from far away.',
        fen: '3k4/7R/8/3PK3/8/8/8/r7 b - - 0 1',
      },
      { kind: 'goal', text: 'You are Black. Hold the draw for 20 moves without losing your rook or letting the pawn promote.', fen: '3k4/7R/8/3PK3/8/8/8/r7 b - - 0 1', goal: 'hold', maxMoves: 20, hint: 'Start with Ra6. If the pawn reaches the 6th rank, check from behind with Ra1.' },
    ],
  },
]

export const lessonByKey = (key: string) => LESSONS.find((l) => l.key === key)
