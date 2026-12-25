// Site-wide settings. Edit these to change what the portal shows.

export const SITE_NAME = 'MindGames'

export const SUPPORT = {
  // Phone number linked to UPI, WhatsApp and Telegram (international format, digits only).
  phone: '918193989452',
  phoneDisplay: '+91 81939 89452',
  // Your UPI ID (VPA), e.g. "8193989452@ybl". Leave empty to only show the
  // number. When set, the support dialog also shows a "Pay with UPI app"
  // button and a QR code.
  upiId: 'kambojnikhil1-2@okicici',
  payeeName: 'MindGames',
}

// Where the 💬 Contact button sends feature requests, change ideas and bug reports.
// WhatsApp uses SUPPORT.phone above. Set `email` to show a "Send by email" button too.
export const CONTACT = {
  email: 'kambojnikhil1@gmail.com',
  // Shown in the dialog so people know what to expect.
  replyNote: 'We usually reply within a day or two.',
}

export interface GameEntry {
  key: string
  name: string
  description: string
  path: string
  available: boolean
  emoji: string
}

export const GAMES: GameEntry[] = [
  {
    key: 'chess',
    name: 'Chess',
    description: 'Play the AI, review your games with Stockfish, and sharpen your skills.',
    path: '/chess',
    available: true,
    emoji: '♞',
  },
  { key: 'sudoku', name: 'Sudoku', description: 'Logic puzzles from easy to expert, plus a daily puzzle and leaderboards.', path: '/sudoku', available: true, emoji: '🔢' },
  { key: 'memory', name: 'Memory', description: 'Find the pairs in as few moves as you can. Train recall and focus.', path: '/memory', available: true, emoji: '🧠' },
  { key: 'go', name: 'Go', description: 'The ancient game of territory.', path: '#', available: false, emoji: '⚫' },
]
