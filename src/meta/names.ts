/** Stage names are picked from these, never typed, so nobody can put something nasty on the leaderboard.
 *  The score server checks names against the same lists: put it online again after adding any, and never remove one in use. */
export const FIRST = [
  'Admiral', 'Amazing', 'Astonishing', 'Baffling', 'Baron', 'Bashful', 'Bendy', 'Bouncing', 'Brave', 'Captain', 'Clumsy', 'Colonel', 'Cosmic', 'Count', 'Dainty',
  'Daring', 'Dashing', 'Dizzy', 'Doctor', 'Duchess', 'Electric', 'Fabulous', 'Fearless', 'Flying', 'Gentle', 'Giddy', 'Golden', 'Grand', 'Great', 'Humble',
  'Incredible', 'Invisible', 'Jolly', 'Lady', 'Lucky', 'Madame', 'Magnificent', 'Major', 'Marvellous', 'Midnight', 'Mighty', 'Mysterious', 'Nimble', 'Peculiar',
  'Prince', 'Princess', 'Professor', 'Reckless', 'Royal', 'Silent', 'Sleepy', 'Sparkling', 'Splendid', 'Thundering', 'Tiny', 'Tumbling', 'Unlikely', 'Velvet', 'Wandering', 'Wobbly',
] as const;
export const LAST = [
  'Acrobat', 'Badger', 'Balloon', 'Bear', 'Biscuit', 'Bowtie', 'Buttons', 'Cannonball', 'Comet', 'Confetti', 'Crumpet', 'Custard', 'Dumpling', 'Falcon', 'Feather',
  'Flamingo', 'Fox', 'Giraffe', 'Hedgehog', 'Hippo', 'Juggler', 'Kazoo', 'Lantern', 'Lion', 'Magpie', 'Marmalade', 'Mongoose', 'Moustache', 'Noodle', 'Octopus',
  'Ostrich', 'Otter', 'Pancake', 'Parrot', 'Peacock', 'Pelican', 'Penguin', 'Pickle', 'Pigeon', 'Popcorn', 'Pretzel', 'Pudding', 'Rabbit', 'Rocket', 'Sardine',
  'Seal', 'Slippers', 'Sprocket', 'Stilts', 'Teacup', 'Tiger', 'Toffee', 'Trombone', 'Trousers', 'Turnip', 'Unicycle', 'Waffle', 'Walrus', 'Whiskers', 'Zebra',
] as const;

export function validName(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const [a, b, ...more] = v.split(' ');
  return !more.length && (FIRST as readonly string[]).includes(a) && (LAST as readonly string[]).includes(b);
}
export const randomName = (r = Math.random) => `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
