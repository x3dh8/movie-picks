// The "Looking for a movie to watch?" question tree.
// Each option can set:
//   g    TMDB genre ids (any of them). The deepest level that sets g wins.
//   kw   TMDB keyword names (any of them), resolved to ids at runtime. The deepest level that sets kw wins.
//   tone 'fun' | 'serious' | 'dark' preset (skips the tone question)
//   noTone  skip the tone question for this branch
//   lang original language
//   sub  { q, opts } follow-up question

const any = (l, extra = {}) => ({ v: 'any', l, ...extra });

export const TREE = [
  { v: 'action', l: 'Action', s: 'Fights, chases, explosions', g: [28], sub: { q: 'What kind of action?', opts: [
    { v: 'hero', l: 'Superheroes', s: 'Powers, capes, comic books', kw: ['superhero', 'based on comic'], sub: { q: 'Which superheroes?', opts: [
      { v: 'marvel', l: 'Marvel', s: 'Avengers, Spider-Man, X-Men', kw: ['marvel cinematic universe (mcu)', 'marvel comics'] },
      { v: 'dc', l: 'DC', s: 'Batman, Superman, Wonder Woman', kw: ['dc extended universe (dceu)', 'dc comics'] },
      { v: 'gritty', l: 'Darker, grittier heroes', s: 'Fewer jokes, more weight', kw: ['antihero', 'vigilante', 'superhero'], tone: 'dark' },
      { v: 'fun', l: 'Fun, jokey heroes', s: 'Light and over-the-top', kw: ['superhero'], tone: 'fun' },
      any('Any superheroes'),
    ] } },
    { v: 'war', l: 'War & military', s: 'Soldiers, battlefields, true heroics', g: [10752], sub: { q: 'Which war?', opts: [
      { v: 'ww2', l: 'World War II', s: 'Normandy, the Pacific, the Resistance', kw: ['world war ii'] },
      { v: 'ww1', l: 'World War I', s: 'The trenches', kw: ['world war i'] },
      { v: 'vietnam', l: 'Vietnam', kw: ['vietnam war'] },
      { v: 'modern', l: 'Modern day', s: 'Iraq, Afghanistan, special forces', kw: ['iraq war', 'war on terror', 'navy seal', 'afghanistan'] },
      { v: 'ancient', l: 'Ancient & medieval battles', s: 'Swords, shields, huge armies', g: [28, 10752, 36], kw: ['medieval', 'ancient rome', 'ancient greece', 'battle'] },
      any('Any war'),
    ] } },
    { v: 'martial', l: 'Martial arts & fights', s: 'Kung fu, brawlers, great choreography', kw: ['martial arts', 'kung fu', 'fighting'] },
    { v: 'hitman', l: 'Hitmen & revenge', s: 'One-person army, unstoppable', kw: ['hitman', 'assassin', 'revenge', 'one man army'] },
    { v: 'heist', l: 'Heists & spies', s: 'Crews, gadgets, double-crosses', kw: ['heist', 'spy', 'secret agent', 'espionage'] },
    { v: 'cars', l: 'Cars & chases', s: 'Racing, getaways, speed', kw: ['car race', 'street racing', 'car chase', 'getaway driver'] },
    { v: 'disaster', l: 'Disaster & survival', s: 'Storms, quakes, staying alive', kw: ['natural disaster', 'disaster', 'survival'] },
    any('Any action'),
  ] } },

  { v: 'comedy', l: 'Comedy', s: 'Just want to laugh', g: [35], noTone: true, sub: { q: 'What kind of funny?', opts: [
    { v: 'silly', l: 'Dumb fun', s: 'Silly, over-the-top, quotable', kw: ['parody', 'spoof', 'slapstick comedy', 'absurd'] },
    { v: 'buddy', l: 'Friends & buddies', s: 'Road trips, wild nights', kw: ['buddy comedy', 'friendship', 'road trip', 'bachelor party'] },
    { v: 'romcom', l: 'Rom-com', s: 'Funny and a little sweet', g: [35, 10749], kw: ['romantic comedy', 'love'] },
    { v: 'dark', l: 'Dark comedy', s: 'Twisted, deadpan, a bit mean', kw: ['dark comedy', 'black comedy', 'satire'] },
    { v: 'teen', l: 'Teen & coming-of-age', s: 'High school, growing up', kw: ['coming of age', 'high school', 'teenager'] },
    { v: 'actioncom', l: 'Action comedy', s: 'Explosions and jokes', g: [28], kw: ['buddy cop', 'action comedy', 'police'] },
    any('Any comedy'),
  ] } },

  { v: 'horror', l: 'Horror', s: 'Scare me', g: [27], sub: { q: 'What kind of scary?', opts: [
    { v: 'ghost', l: 'Ghosts & hauntings', s: 'Haunted houses, the supernatural', kw: ['ghost', 'haunted house', 'haunting', 'supernatural'] },
    { v: 'demon', l: 'Demons & possession', s: 'Exorcisms, cursed families', kw: ['demonic possession', 'demon', 'exorcism', 'curse'] },
    { v: 'slasher', l: 'Slashers & killers', s: 'Masks, knives, final girls', kw: ['slasher', 'serial killer', 'masked killer'] },
    { v: 'monster', l: 'Monsters & creatures', s: 'Things with teeth', sub: { q: 'Which monsters?', opts: [
      { v: 'zombie', l: 'Zombies', kw: ['zombie', 'zombie apocalypse'] },
      { v: 'vampire', l: 'Vampires', kw: ['vampire'] },
      { v: 'werewolf', l: 'Werewolves', kw: ['werewolf'] },
      { v: 'creature', l: 'Creatures & aliens', s: 'Sharks, bugs, things from space', kw: ['creature', 'monster', 'alien', 'giant monster'] },
      { v: 'any', l: 'Any monsters', kw: ['monster', 'creature', 'zombie', 'vampire', 'werewolf'] },
    ] } },
    { v: 'psych', l: 'Psychological', s: 'Mind games, dread, slow burn', kw: ['psychological horror', 'psychological thriller', 'paranoia', 'isolation'] },
    { v: 'found', l: 'Found footage', s: 'Shaky cam, “real” tapes', kw: ['found footage'] },
    { v: 'horrorcom', l: 'Horror-comedy', s: 'Scary but fun', g: [27], kw: ['horror comedy', 'parody'], tone: 'fun' },
    any('Any horror'),
  ] } },

  { v: 'scifi', l: 'Sci-fi', s: 'Space, future, big ideas', g: [878], sub: { q: 'What kind of sci-fi?', opts: [
    { v: 'space', l: 'Space', s: 'Astronauts, ships, other planets', kw: ['space', 'outer space', 'astronaut', 'spacecraft'], sub: { q: 'What kind of space movie?', opts: [
      { v: 'real', l: 'Realistic & survival', s: 'Stranded, NASA, against the odds', kw: ['astronaut', 'nasa', 'survival', 'space mission'] },
      { v: 'opera', l: 'Space battles & epics', s: 'Empires, starships, laser fights', kw: ['space opera', 'space battle', 'galaxy', 'space war'] },
      { v: 'contact', l: 'First contact & exploration', s: 'Meeting the unknown', kw: ['first contact', 'alien contact', 'space exploration', 'alien life-form'] },
      any('Any space', { kw: ['space', 'outer space', 'astronaut', 'spacecraft'] }),
    ] } },
    { v: 'time', l: 'Time travel & loops', s: 'Paradoxes, do-overs', kw: ['time travel', 'time loop', 'time machine', 'time paradox'] },
    { v: 'ai', l: 'AI & robots', s: 'Machines that think', kw: ['artificial intelligence (a.i.)', 'robot', 'android', 'cyborg'] },
    { v: 'alien', l: 'Alien invasion', s: 'They’re here and not friendly', kw: ['alien invasion', 'alien', 'extraterrestrial'] },
    { v: 'dystopia', l: 'Dystopia & end of the world', s: 'Ruined futures, rebels, wastelands', kw: ['dystopia', 'post-apocalyptic future', 'apocalypse', 'totalitarian regime'] },
    { v: 'mind', l: 'Mind-benders', s: 'Dreams, other realities, twists', kw: ['parallel world', 'alternate reality', 'dream', 'simulated reality', 'memory'] },
    any('Any sci-fi'),
  ] } },

  { v: 'thriller', l: 'Thriller & crime', s: 'Tension, twists, bad guys', g: [53, 80], sub: { q: 'What kind of thriller?', opts: [
    { v: 'mob', l: 'Gangsters & the mob', s: 'Crime families, rise and fall', g: [80], kw: ['mafia', 'gangster', 'organized crime', 'mob boss'] },
    { v: 'detective', l: 'Detectives & whodunits', s: 'Solve it before they do', kw: ['detective', 'whodunit', 'murder investigation', 'investigation'] },
    { v: 'killer', l: 'Serial killers', s: 'Cat and mouse', kw: ['serial killer', 'psychopath'] },
    { v: 'twist', l: 'Twisty & psychological', s: 'Nothing is what it seems', kw: ['twist ending', 'psychological thriller', 'unreliable narrator', 'mind game'] },
    { v: 'heist', l: 'Heists & cons', s: 'The perfect plan', kw: ['heist', 'con artist', 'bank robbery', 'robbery'] },
    { v: 'spy', l: 'Spies & conspiracies', s: 'Agents, cover-ups, double lives', kw: ['spy', 'conspiracy', 'espionage', 'cia'] },
    { v: 'court', l: 'Courtroom & legal', s: 'Trials and lawyers', kw: ['courtroom', 'lawyer', 'trial'] },
    any('Any thriller'),
  ] } },

  { v: 'drama', l: 'Drama', s: 'Real stories, big feelings', g: [18], sub: { q: 'What kind of drama?', opts: [
    { v: 'true', l: 'True stories', s: 'It actually happened', kw: ['based on true story', 'biography'], sub: { q: 'What kind of true story?', opts: [
      { v: 'war', l: 'War heroes', s: 'Real soldiers, real courage', g: [10752], kw: ['based on true story', 'biography', 'world war ii'] },
      { v: 'crime', l: 'Crime & scandals', s: 'Cons, cover-ups, notorious cases', g: [80], kw: ['based on true story', 'biography'] },
      { v: 'music', l: 'Music legends', s: 'Biopics of real artists', g: [10402], kw: ['biography', 'musician', 'singer'] },
      { v: 'sports', l: 'Sports legends', s: 'Underdogs who made it', kw: ['sports', 'biography', 'underdog'] },
      any('Any true story', { kw: ['based on true story', 'biography'] }),
    ] } },
    { v: 'sports', l: 'Sports', s: 'Underdogs, big games', kw: ['sports', 'underdog'], sub: { q: 'Which sport?', opts: [
      { v: 'boxing', l: 'Boxing & fighting', kw: ['boxing', 'mixed martial arts', 'boxer'] },
      { v: 'football', l: 'Football', kw: ['american football'] },
      { v: 'basketball', l: 'Basketball', kw: ['basketball'] },
      { v: 'baseball', l: 'Baseball', kw: ['baseball'] },
      { v: 'racing', l: 'Racing', kw: ['car race', 'formula 1', 'race car driver'] },
      any('Any sport', { kw: ['sports', 'underdog'] }),
    ] } },
    { v: 'war', l: 'War', s: 'The cost of it all', g: [10752] },
    { v: 'family', l: 'Family & relationships', s: 'Parents, siblings, marriage', kw: ['family relationships', 'father son relationship', 'mother daughter relationship', 'marriage'] },
    { v: 'growing', l: 'Coming of age', s: 'Growing up, first everything', kw: ['coming of age', 'teenager', 'high school'] },
    { v: 'prison', l: 'Prison & redemption', s: 'Locked up, fighting back', kw: ['prison', 'prison escape', 'redemption'] },
    any('Any drama'),
  ] } },

  { v: 'romance', l: 'Romance', s: 'Love stories', g: [10749], noTone: true, sub: { q: 'What kind of love story?', opts: [
    { v: 'romcom', l: 'Rom-com', s: 'Funny and sweet', g: [35] },
    { v: 'tear', l: 'Tearjerker', s: 'Bring tissues', g: [18], kw: ['tragic love', 'terminal illness', 'loss of loved one', 'love'] },
    { v: 'teen', l: 'Teen romance', s: 'First love, high school', kw: ['high school', 'teenage romance', 'first love', 'teenager'] },
    { v: 'period', l: 'Period romance', s: 'Old-world, longing glances', g: [36], kw: ['period drama', '19th century', 'based on novel or book'] },
    any('Any romance'),
  ] } },

  { v: 'fantasy', l: 'Adventure & fantasy', s: 'Quests, magic, other worlds', g: [12, 14], sub: { q: 'What kind of adventure?', opts: [
    { v: 'magic', l: 'Magic & wizards', s: 'Spells, schools, witches', kw: ['magic', 'wizard', 'witch', 'sorcerer'] },
    { v: 'quest', l: 'Epic quests', s: 'Fellowships, kingdoms, swords', kw: ['quest', 'sword and sorcery', 'medieval', 'kingdom'] },
    { v: 'dragons', l: 'Dragons & creatures', s: 'Mythical beasts', kw: ['dragon', 'mythical creature', 'creature'] },
    { v: 'treasure', l: 'Treasure & exploration', s: 'Jungles, maps, lost cities', kw: ['treasure hunt', 'treasure', 'jungle', 'archaeologist', 'expedition'] },
    { v: 'animated', l: 'Animated adventures', s: 'Big, colorful journeys', g: [16] },
    any('Any adventure'),
  ] } },

  { v: 'animation', l: 'Animation', s: 'Cartoons and anime', g: [16], noTone: true, sub: { q: 'What kind of animation?', opts: [
    { v: 'family', l: 'Disney/Pixar-style', s: 'For everyone', g: [16, 10751] },
    { v: 'anime', l: 'Anime', s: 'Japanese animation', lang: 'ja', kw: ['anime'] },
    { v: 'adult', l: 'For grown-ups', s: 'Not really for kids', kw: ['adult animation'] },
    any('Any animation'),
  ] } },
];

// The options chosen down the tree, top to bottom.
export function treePath(answers) {
  const path = [];
  let opts = TREE, depth = 0;
  while (opts) {
    const o = opts.find(x => x.v === answers['t' + depth]);
    if (!o) break;
    path.push(o);
    opts = o.sub ? o.sub.opts : null;
    depth++;
  }
  return path;
}

// What the chosen branch asks for: deepest genres, deepest keywords, tone, language.
export function treeConstraints(path) {
  const deepest = key => { for (let i = path.length - 1; i >= 0; i--) if (path[i][key] != null) return path[i][key]; return null; };
  return {
    g: deepest('g') || [],
    topG: path[0]?.g || [],
    kw: deepest('kw') || [],
    tone: deepest('tone'),
    noTone: path.some(o => o.noTone || o.tone),
    lang: deepest('lang'),
  };
}
