/** All gameplay tunables and catalogue data. Pure data: safe to import in Node tests. */

export const PHYSICS = {
    gravity: 15,
    specialBonus: 25,
    tapVelocity: 16.5,        // one taco = one jump, launched more upwards
    momentumKeep: 0.3,
    maxRise: 40,
    maxFall: -18,
    airDrag: 0.08,
    baseSpeed: 7.5,           // a slower, more upward flight
    speedPerMetre: 1 / 150,   // climbs slower, so distances arrive later
    maxSpeedGain: 13,
    tapForward: 2,
    bonusDecay: 0.8,
    radius: 0.85,
    seaLevel: 0,
    step: 1 / 120,
    launchVelocity: 40,       // bursting out of the sea at the start: a big leap over the waterline
    startSnacks: 4,
    maxSnacks: 12
};

/**
 * Tacos per flight shrink as the player advances: the further you go, the fewer
 * jumps each flight starts with.
 */
export function startSnacks(best = 0) {
    return Math.max(2, PHYSICS.startSnacks - Math.floor(Math.max(0, best) / 200));
}

/** Four worlds stacked by height (metres above the sea), with the sea below zero. */
export const LAYERS = { sunset: 110, groove: 270, space: 480, ceiling: 720, seaFloor: -56 };

export const AREAS = {
    harbour: { name: 'Harbour Sky',    from: 0,            speed: 1,    drag: 0.08, blurb: 'Fair winds over the bay' },
    sunset:  { name: 'Sunset Heights', from: LAYERS.sunset, speed: 1.05, drag: 0.08, blurb: 'Above the evening clouds' },
    groove:  { name: 'Groovetopia',    from: LAYERS.groove, speed: 1.1,  drag: 0.07, blurb: 'The sky is a dance floor' },
    space:   { name: 'Outer Space',    from: LAYERS.space,  speed: 1.15, drag: 0.03, blurb: 'Gravity is letting go' },
    under:   { name: 'Underwater',     from: -Infinity,     speed: 0.9,  drag: 0.5,  blurb: 'Upside down: tap to dive' }
};
export const SKY_WORLDS = ['harbour', 'sunset', 'groove', 'space'];

export function areaAt(y, underwater = false) {
    if (underwater) return 'under';
    return y >= LAYERS.space ? 'space' : y >= LAYERS.groove ? 'groove' : y >= LAYERS.sunset ? 'sunset' : 'harbour';
}

export const CLOUD_TYPES = {
    normal: { bounce: 15.5, w: 4.6 },
    large:  { bounce: 18,   w: 6.8 }
};

const prop = (area, name, up, push, extra = {}) => ({ area, name, up, push, r: 1.15, free: !extra.price, ...extra });

/**
 * Things to bounce off. `up` is the launch speed (mirrored downward underwater)
 * and `push` the extra forward speed. Ones without a price are always around;
 * the rest appear once bought in the shop.
 */
export const PROPS = {
    ducky:     prop('harbour', 'Ducky', 22, 2),
    chicken:   prop('harbour', 'Chicken', 21, 3),
    balloon:   prop('harbour', 'Balloon', 24, 2, { price: 40, desc: 'A soft, high lift.' }),
    boot:      prop('harbour', 'Boot', 20, 9, { price: 90, desc: 'Kicks you onward.' }),
    burger:    prop('harbour', 'Burger', 25, 4, { price: 150, desc: 'A hearty bounce.' }),
    pig:       prop('harbour', 'Pig', 27, 3, { price: 220, desc: 'Springy as they come.' }),
    toilet:    prop('harbour', 'Toilet', 30, 2, { price: 350, desc: 'One mighty flush upward.' }),
    corn:      prop('sunset', 'Corn', 23, 3),
    monkey:    prop('sunset', 'Monkey', 24, 4),
    money:     prop('sunset', 'Money', 23, 7, { price: 200, desc: 'Worth 3 extra sand dollars.', bonus: 3 }),
    soda:      prop('sunset', 'Soda', 29, 3, { price: 260, desc: 'Fizzes you skyward.' }),
    sushi:     prop('sunset', 'Sushi', 21, 12, { price: 320, desc: 'A fresh leap forward.' }),
    pignose:   prop('sunset', 'Pig Nose', 26, 5, { price: 380, desc: 'Snorts you up and on.' }),
    ladyshoe:  prop('sunset', 'Lady Shoe', 24, 10, { price: 450, desc: 'A stylish step up.' }),
    // Approved in the design studio (batch 1).
    cow:        prop('harbour', 'Cow', 22, 3),
    egg:        prop('harbour', 'Egg', 23, 2),
    pumpkin:    prop('harbour', 'Pumpkin', 21, 4),
    soap:       prop('harbour', 'Soap', 20, 6),
    toothbrush: prop('harbour', 'Toothbrush', 22, 4),
    plunger:    prop('harbour', 'Plunger', 23, 2),
    showerhead: prop('harbour', 'Shower Head', 22, 3),
    banana:     prop('harbour', 'Banana', 21, 5),
    coconut:    prop('harbour', 'Coconut', 22, 3),
    fries:      prop('harbour', 'Fries', 23, 3),
    hotdog:     prop('harbour', 'Hot Dog', 21, 5),
    milkshake:  prop('sunset', 'Milkshake', 24, 3),
    ketchup:    prop('sunset', 'Ketchup', 22, 5),
    toucan:     prop('sunset', 'Toucan', 23, 5),
    tikimask:   prop('sunset', 'Tiki Mask', 25, 3),
    bowtie:    prop('groove', 'Bowtie', 24, 4),
    wig:       prop('groove', 'Wig', 23, 3),
    bat:       prop('groove', 'Bat', 27, 6, { price: 300, desc: 'Flaps you into the night.' }),
    dentures:  prop('groove', 'Dentures', 22, 13, { price: 420, desc: 'Chomp, then launch.' }),
    doggydoor: prop('groove', 'Doggy Door', 28, 8, { price: 500, desc: 'In one side, way up the other.' }),
    rainbow:   prop('groove', 'Rainbow Slide', 26, 18, { price: 650, r: 1.4, desc: 'A long ride along the colours.' }),
    pizza:     prop('groove', 'Pizza', 32, 6, { price: 750, desc: 'The biggest slice of lift.' }),
    alien:     prop('space', 'Alien', 19, 5),
    planet:    prop('space', 'Planet', 17, 4, { r: 1.5 }),
    eel:       prop('under', 'Eel', 16, 8),
    clam:      prop('under', 'Clam', 15, 3),
    // Fresh batch: new bouncing things.
    donut:    prop('harbour', 'Donut', 26, 4, { price: 380, desc: 'A sweet, chewy lift.' }),
    gnome:    prop('harbour', 'Gnome', 21, 6, { price: 280, desc: 'A merry little bounce.' }),
    icecream: prop('harbour', 'Ice Cream', 24, 3, { price: 350, desc: 'A cool, soaring lift.' }),
    cactus:   prop('sunset', 'Cactus', 22, 3, { price: 340, desc: 'Prickly but springy.' }),
    umbrella: prop('sunset', 'Umbrella', 25, 6, { price: 380, desc: 'Spreads you out wide.' }),
    flamingo: prop('sunset', 'Flamingo', 24, 5, { price: 460, desc: 'A pink flamingo that pops.' }),
    ghost:    prop('groove', 'Ghost', 28, 5, { price: 420, desc: 'Chills you in a high arc.' }),
    pirateflag: prop('groove', 'Pirate Flag', 30, 8, { price: 540, desc: 'Stoops and slices you upward.' }),
    robot:    prop('space', 'Robot', 26, 6, { price: 480, desc: 'A mechanical thunk.' }),
    whale:    prop('under', 'Whale', 19, 7, { price: 560, desc: 'A gentle lift out of the deep.' }),
    meteor:   prop('space', 'Meteor', 18, 9, { price: 600, desc: 'Smash off a burning rock.' }),
    crab:     prop('under', 'Crab', 21, 6, { price: 480, desc: 'Hops you along the sea floor.' })
};

const ride = (name, price, seconds, speed, climb, where, desc) => ({ name, price, seconds, speed, climb, where, desc });

/** Rideable vehicles. Grab one in the sky to ride it: no gravity, no harm. `where` lists its worlds. */
export const RIDES = {
    broom:      ride('Broomstick', 0, 5, 1.7, 9, ['harbour', 'sunset', 'groove'], 'A steady, climbing swoop.'),
    speedboat:  ride('Speedboat', 300, 5, 2.4, 0, ['harbour'], 'Skims the waves flat out.'),
    motorcycle: ride('Motorcycle', 600, 4.5, 2.6, 4, ['harbour', 'sunset'], 'Huge distance, fast.'),
    submarine:  ride('Submarine', 700, 6, 2.2, 0, ['under'], 'Torpedoes through the deep.'),
    sleigh:     ride('Sleigh', 900, 5, 1.9, 9, ['sunset', 'groove'], 'A long, sweeping climb.'),
    present:    ride('Parachute Present', 0, 6, 1.5, -1, ['harbour', 'sunset', 'groove'], 'Drifts under a chute. Tap to steer upward.'),
    rocket:     ride('Rocket', 1500, 3.5, 2.2, 17, ['harbour', 'sunset', 'groove', 'space'], 'Straight up through the worlds.'),
    kayak:      ride('Kayak', 450, 5, 2.2, 4, ['harbour'], 'Paddles through the bay.'),
    skateboard: ride('Skateboard', 480, 4.5, 2.3, 0, ['harbour', 'sunset'], 'Rolls and snaps along.'),
    witchbroom: ride('Witch Broom', 700, 5, 2.1, 8, ['groove'], 'Swishes you across the night.'),
    blimp:      ride('Blimp', 600, 6, 2.0, 3, ['sunset'], 'A slow, majestic hover.'),
    comet:      ride('Comet', 650, 4.5, 2.4, 12, ['space'], 'Rides the tail of a falling star.'),
    teacup:     ride('Teacup', 520, 5, 1.9, 2, ['harbour', 'sunset'], 'Floats on a saucer of tea.'),
    parasail:   ride('Parasail', 800, 5.5, 2.0, 7, ['sunset', 'groove'], 'Rides the wind on a canopy.'),
    kite:       ride('Kite', 500, 4.5, 2.1, 9, ['harbour', 'sunset'], 'Rides the wind above the waves.')
};

/** Things to avoid. `back` pushes you backwards. */
export const HAZARDS = {
    bee:       { areas: ['harbour'], name: 'Bee', vy: -12, back: 0, r: 0.7 },
    crow:      { areas: ['harbour', 'sunset'], name: 'Crow', vy: -3, back: 0, r: 0.8, blind: 1.8, ai: 'dive' },
    dryer:     { areas: ['harbour', 'sunset'], name: 'Hair dryer', vy: 2, back: 14, r: 0.9 },
    tornado:   { areas: ['sunset'], name: 'Tornado', vy: -16, back: 4, r: 1.2 },
    thunder:   { areas: ['sunset', 'groove'], name: 'Thunder cloud', vy: -7, back: 0, r: 1.1, stun: 0.9 },
    tnt:       { areas: ['sunset', 'groove'], name: 'TNT', vy: 10, back: 18, r: 0.8 },
    discoball: { areas: ['groove'], name: 'Disco ball', vy: -12, back: 6, r: 1 },
    rock:      { areas: ['space'], name: 'Space rock', vy: -9, back: 6, r: 1 },
    octopus:   { areas: ['under'], name: 'Octopus', vy: -9, back: 8, r: 1, blind: 1.6 },
    // Waiting for their designs to be approved; they stay out of the sea until then.
    shark:      { areas: ['under'], name: 'Shark', vy: -11, back: 16, r: 1.2, ai: 'dive' },
    jellyfish:  { areas: ['under'], name: 'Jellyfish', vy: -4, back: 4, r: 0.9, stun: 1, sway: 2.4 },
    pufferfish: { areas: ['under'], name: 'Pufferfish', vy: -10, back: 12, r: 0.8, ai: 'puff' },
    anglerfish: { areas: ['under'], name: 'Anglerfish', vy: -6, back: 6, r: 1.1, blind: 2.6 },
    anchor:     { areas: ['under'], name: 'Anchor', vy: 17, back: 6, r: 0.9 }
};

/** Underwater power-ups, also waiting for approval. */
export const SEA_POWERS = {
    bubble:   { name: 'Bubble Shield' },
    pearl:    { name: 'Pearl Oyster' },
    starfish: { name: 'Starfish Magnet' },
    seahorse: { name: 'Seahorse Dash' },
    chest:    { name: 'Sunken Chest' }
};
/** Things that only appear once a design for them exists. */
export const PENDING = ['shark', 'jellyfish', 'pufferfish', 'anglerfish', 'anchor', ...Object.keys(SEA_POWERS)];

export const COMBO_WINDOW = 5;
/** Power-ups count as steps in a combo, just like things you bounce off. */
export const POWERS = ['loaded', 'espresso', 'golden', 'pile', 'dreidel', 'penguin', 'cradle', 'portal', 'coffin', ...Object.keys(SEA_POWERS)];
/** Rewards for the third, fourth, fifth and every later step in a row. */
export const LADDER = [
    { steps: 3, name: 'Triple', coins: 8, tacos: 1 },
    { steps: 4, name: 'Quad', coins: 15, tacos: 1, shield: true },
    { steps: 5, name: 'Penta', coins: 25, turbo: true },
    { steps: 6, name: 'Mega', coins: 30, tacos: 1 }
];
/** Named runs of three, four and five, in any order. The sky lays some of them out as trails. */
export const RECIPES = [
    { name: 'Rocket Breakfast', steps: ['espresso', 'loaded', 'penguin'] },
    { name: 'Fiesta Time', steps: ['loaded', 'espresso', 'pile'] },
    { name: 'Grand Buffet', steps: ['espresso', 'loaded', 'pile', 'penguin'] },
    { name: 'Legendary Run', steps: ['espresso', 'loaded', 'dreidel', 'golden', 'penguin'] },
    { name: 'Deep Dive', steps: ['coffin', 'eel', 'clam'] },
    { name: 'Treasure Diver', steps: ['bubble', 'starfish', 'pearl'] },
    { name: 'Abyss Master', steps: ['seahorse', 'bubble', 'starfish', 'chest'] },
    { name: 'Ocean Legend', steps: ['seahorse', 'bubble', 'starfish', 'pearl', 'chest'] }
];

/** The longest named run that the latest steps complete. */
export function recipeFor(steps) {
    return [...RECIPES].sort((a, b) => b.steps.length - a.steps.length).find((r) => {
        if (steps.length < r.steps.length) return false;
        const tail = steps.slice(-r.steps.length).sort().join();
        return tail === [...r.steps].sort().join();
    });
}

/** Wearables. One per slot can be worn at a time. */
export const WEARABLES = [
    { id: 'lights',    slot: 'neck', price: 150,  name: 'Christmas Lights', desc: 'Earn 10% more sand dollars.' },
    { id: 'santahat',  slot: 'head', price: 200,  name: 'Santa Hat',       desc: 'Taco towers burst into even more tacos.' },
    { id: 'parachute', slot: 'ride', price: 250,  name: 'Parachute',       desc: 'Fall slowly and glide further.' },
    { id: 'santasuit', slot: 'suit', price: 500,  name: 'Santa Outfit',    desc: 'Dreidels and taco towers show up twice as often.' },
    { id: 'helmet',    slot: 'head', price: 650,  name: 'Star Helmet',     desc: 'Even less gravity in Outer Space.' },
    { id: 'vulture',   slot: 'suit', price: 700,  name: 'Vulture Outfit',  desc: 'Crows and bees leave you alone.' },
    { id: 'witch',     slot: 'suit', price: 900,  name: 'Witch Outfit',    desc: 'Every vehicle ride lasts 2 seconds longer.' },
    { id: 'crown',     slot: 'head', price: 2000, name: 'Coral Crown',     desc: 'Earn 25% more sand dollars.' },
    { id: 'cowboyhat', slot: 'head', price: 300,  name: 'Cowboy Hat',      desc: 'A confident cowboy air.' },
    { id: 'headphones',slot: 'head', price: 430,  name: 'Headphones',      desc: 'Noise-cancelling earmuffs.' },
    { id: 'headscarf', slot: 'head', price: 400,  name: 'Head Scarf',      desc: 'Silky and plume-kissed.' },
    { id: 'tuxedo',    slot: 'suit', price: 620,  name: 'Tuxedo',          desc: 'A dapper evening tux.' },
    { id: 'partyhorn', slot: 'neck', price: 350,  name: 'Party Horn',      desc: 'Happy, jangly, and loud.' }
];

/** Catchable items: bought in the shop, spawned in-flight and caught to activate. */
export const CATCHABLES = [
    { id: 'snorkel', price: 100, name: 'Snorkel', desc: 'Catch it in the sky to dive under the sea.' }
];

/** Named combos: bounce off the two objects back to back. */
export const COMBOS = [
    ['money', 'monkey', 'Monkey Business'], ['burger', 'soda', 'Combo Meal'], ['sushi', 'eel', 'Sushi Roll'],
    ['pig', 'pignose', 'Oink Oink'], ['boot', 'ladyshoe', 'Odd Pair'], ['chicken', 'corn', 'Farm Feast'],
    ['ducky', 'toilet', 'Bath Time'], ['wig', 'bowtie', 'Fancy Dress'], ['alien', 'planet', 'Close Encounter'],
    ['dentures', 'pizza', 'Big Bite'], ['bat', 'doggydoor', 'Night Visitor'],
    ['ducky', 'chicken', 'Bird Brunch'], ['corn', 'monkey', 'Jungle Snack']
];

/** Special combos: three particular objects in a row, in any order. They pay far more. */
export const TRIOS = [
    ['ducky', 'chicken', 'balloon', 'Party Animals'],
    ['burger', 'soda', 'pizza', 'Super Feast'],
    ['money', 'monkey', 'toilet', 'Double Money Monkey Toilet'],
    ['chicken', 'corn', 'pig', 'Barnyard Bash'],
    ['wig', 'bowtie', 'ladyshoe', 'Night Out'],
    ['bat', 'alien', 'planet', 'Cosmic Fright']
];

/** Any three different members of a family in a row also make that family's special combo. */
export const FAMILIES = [
    { name: 'Super Feast', items: ['burger', 'soda', 'fries', 'milkshake', 'hotdog', 'ketchup'] },
    { name: 'Barnyard Bash', items: ['chicken', 'corn', 'pig', 'cow', 'egg', 'pumpkin'] },
    { name: 'Squeaky Clean', items: ['toilet', 'ducky', 'soap', 'toothbrush', 'plunger', 'showerhead'] },
    { name: 'Double Money Monkey Toilet', items: ['money', 'monkey', 'banana', 'coconut', 'toucan', 'tikimask'] }
];

/** The name of the special combo these three make, if any. */
export function specialCombo(chain) {
    if (chain.length !== 3) return undefined;
    const trio = TRIOS.find((t) => t.slice(0, 3).every((id) => chain.includes(id)));
    if (trio) return trio[3];
    if (new Set(chain).size !== 3) return undefined;
    return FAMILIES.find((f) => chain.every((id) => f.items.includes(id)))?.name;
}

/** Everything for sale, in one list, cheapest first. `kind` is 'bounce', 'ride', 'wear' or 'catch'. */
export const SHOP = [
    ...Object.entries(PROPS).filter(([, p]) => p.price).map(([id, p]) => ({ id, kind: 'bounce', price: p.price, name: p.name, desc: p.desc })),
    ...Object.entries(RIDES).filter(([, r]) => r.price).map(([id, r]) => ({ id, kind: 'ride', price: r.price, name: r.name, desc: r.desc })),
    ...WEARABLES.map((w) => ({ ...w, kind: 'wear' })),
    ...CATCHABLES.map((c) => ({ ...c, kind: 'catch' }))
].sort((a, b) => a.price - b.price);

export const RUSH_DURATION = 5;
