// Quick calls in the middle of a fight. Time nearly stops; two options, both reasonable.
import { audio } from '../audio/audio.js';
import { pick } from '../core/util.js';
export const CRISES = [
  { id: 'fire', who: 'ummo', text: 'Fire in engine room. Small. Getting ideas.', options: [
    { text: 'Vent the deck', note: 'Engines weak for 10 seconds', run: (g) => { g.ship.engineLock = 10; audio.sfx('steam'); return ['ummo', 'Fire is outside now. Fire regrets.']; } },
    { text: 'Buckets. Go.', note: 'Lose a little hull, keep your speed', run: (g) => { g.ship.hull = Math.max(8, g.ship.hull - 9); g.bridge.sparks(g.bridge.station('ummo'), 30); return ['ummo', 'I sat on it. Is fine.']; } }] },
  { id: 'hot', who: 'bodkin', text: 'The lances are white-hot, Captain! I can get one enormous shot out of them, but then they are done for a bit!', options: [
    { text: 'One enormous shot', note: 'Next shot hits three times as hard, then cools for 5 seconds', run: (g) => { g.ship.hot = 20; g.ship.charge = 1; return ['bodkin', 'Oh dear. Oh good. Oh dear. Ready!']; } },
    { text: 'Let them cool', note: 'Fill some spirit instead', run: (g) => { g.cheer(20); return ['bodkin', 'Very wise. Thank you. Breathing.']; } }] },
  { id: 'swing', who: 'tamsin', text: 'I can throw her right around their guns. It will be hideous, and everything on a shelf is coming off it.', options: [
    { text: 'Do it', note: 'They lose us for 8 seconds, shields drop by 20', run: (g) => { g.ship.evade = 8; g.ship.shield = Math.max(0, g.ship.shield - 20); g.bridge.jolt(1.6, 0.6, 1.2); g.ship.yawV += 1.4; return ['tamsin', 'WHEEEE. Sorry. Evading, Captain.']; } },
    { text: 'Steady as she goes', note: 'Lances recharge at once', run: (g) => { g.ship.charge = 1; g.cheer(12); return ['tamsin', 'Steady. Boring. Aye.']; } }] },
  { id: 'gap', who: 'sill', text: 'There is a gap in their song, Captain. If I borrow the shields, I can show Bodkin exactly where.', options: [
    { text: 'Borrow them', note: 'Far more damage for 12 seconds, no shields for 4', run: (g) => { g.ship.reveal = 12; g.ship.shieldLock = 4; return ['sill', 'There. And there. How loudly they are broken.']; } },
    { text: 'We need the shields', note: 'Top them up instead', run: (g) => { g.ship.shield = Math.min(g.ship.shieldMax, g.ship.shield + 35); return ['sill', 'Prudence. I shall write a small poem about it.']; } }] },
  { id: 'cat', who: 'tamsin', text: 'Captain. Ballast has got into the shield conduit. I can see the tail.', options: [
    { text: 'Get the cat out', note: 'Shields off for 5 seconds, spirit way up', run: (g) => { g.ship.shieldLock = 5; g.cheer(45); audio.sfx('mew'); return ['tamsin', 'Got him! He is furious! He is perfect!']; } },
    { text: 'Trust the cat', note: 'Who knows', run: (g) => { audio.sfx('mew'); if (Math.random() < 0.65) { g.ship.shield = g.ship.shieldMax; return ['ummo', 'Cat has fixed it. Do not ask.']; } g.ship.shield *= 0.5; g.bridge.sparks(g.bridge.station('ummo'), 40, '#7de8d6'); return ['ummo', 'Cat has not fixed it. Cat is fluffy now.']; } }] },
  { id: 'push', who: 'ummo', text: 'Can push reactor. Ship will not like it. I will apologise to ship.', options: [
    { text: 'Push it', note: 'Full shields and lances now, lose 8 hull', run: (g) => { const s = g.ship; s.shield = s.shieldMax; s.charge = 1; s.hull = Math.max(8, s.hull - 8); g.bridge.flicker = 1; return ['ummo', 'Sorry, ship. Sorry. Good ship.']; } },
    { text: 'Leave her be', note: 'Mend 8 hull', run: (g) => { const s = g.ship; s.hull = Math.min(s.hullMax, s.hull + 8); return ['ummo', 'Ship says thank you.']; } }] },
  { id: 'tea', who: 'bodkin', text: 'Permission to shout at them over the open channel? It would do me a great deal of good.', options: [
    { text: 'Granted', note: 'Spirit up', run: (g) => { g.cheer(28); return ['bodkin', pick(['YOUR HULL IS POORLY MAINTAINED!', 'I HAVE SEEN BETTER FORMATIONS IN SOUP!'])]; } },
    { text: 'Aim angry instead', note: 'More damage for 10 seconds', run: (g) => { g.ship.reveal = 10; return ['bodkin', 'Yes. Yes! Precision fury!']; } }] },
];
