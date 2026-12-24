/**
 * The planned catalogue: 162 elements (more than three times the 52 first in the game) in 27
 * families of six. Each family has its own special combo. An element marked `*`
 * is already in the game; the rest are only added once you have approved them.
 */
const family = (name, combo, list) => ({ name, combo, items: list.split(', ').map((s) => ({ name: s.replace('*', ''), current: s.endsWith('*') })) });

export const ROSTER = [
    family('Diner', 'Super Feast', 'Burger*, Soda*, Fries, Milkshake, Hot Dog, Ketchup'),
    family('Farm', 'Barnyard Bash', 'Chicken*, Corn*, Pig*, Cow, Egg, Pumpkin'),
    family('Bath Time', 'Squeaky Clean', 'Toilet*, Rubber Ducky*, Soap, Toothbrush, Plunger, Shower Head'),
    family('Jungle Cash', 'Double Money Monkey Toilet', 'Money*, Monkey*, Banana, Coconut, Toucan, Tiki Mask'),
    family('Sushi Bar', 'Chef’s Special', 'Sushi*, Eel*, Chopsticks, Ramen, Fortune Cookie, Wasabi'),
    family('Dress-up', 'Night Out', 'Wig*, Bowtie*, Lady Shoe*, Boot*, Sunglasses, Top Hat'),
    family('Night Creatures', 'Fright Night', 'Bat*, Crow*, Spider, Owl, Ghost, Jack-o’-lantern'),
    family('Deep Space', 'Close Encounter', 'Alien*, Planet*, UFO, Comet, Astronaut, Moon'),
    family('Reef', 'Tidal Wave', 'Clam*, Octopus*, Seahorse Dash, Pufferfish, Sunken Chest, Anchor'),
    family('Deep Dive', 'Sea Legend', 'Shark, Jellyfish, Anglerfish, Bubble Shield, Pearl Oyster, Starfish Magnet'),
    family('Funny Faces', 'Silly Face', 'Pig Nose*, Dentures*, Moustache, Nose Glasses, Googly Eyes, Lips'),
    family('Party', 'Party Animals', 'Balloon*, Pizza*, Cake, Party Popper, Piñata, Disco Ball*'),
    family('Home', 'House Call', 'Doggy Door*, Bone, Armchair, Alarm Clock, Toaster, Teapot'),
    family('Weather', 'Perfect Storm', 'Rainbow Slide*, Thunder Cloud*, Tornado*, Sun, Snowflake, Umbrella'),
    family('Land and Air Rides', 'Road Trip', 'Broomstick*, Motorcycle*, Rocket*, Skateboard, Jetpack, Hang Glider'),
    family('Sea and Snow Rides', 'Grand Tour', 'Speedboat*, Submarine*, Sleigh*, Hot Air Balloon, Surfboard, Biplane'),
    family('Tacos', 'Fiesta', 'Taco*, Flaming Taco*, Taco Tower*, Loaded Taco*, Burrito, Nachos'),
    family('Treats', 'Sugar Spice', 'Espresso*, Chilli, Churro, Ice Cream, Lollipop, Watermelon'),
    family('Prizes', 'Jackpot', 'Sand Dollar*, Prize Wheel*, Parachute Present*, Dreidel*, Trophy, Gem'),
    family('Portals', 'Wormhole', 'Portal*, Surf Coffin*, Magic Lamp, Crystal Ball, Vortex, Secret Door'),
    family('Troublemakers', 'Chaos', 'Bee*, Hair Dryer*, TNT*, Space Rock*, Spiky Cactus Ball, Desk Fan'),
    family('Ice', 'Cold Snap', 'Punchy Penguin*, Walrus, Igloo, Snowman, Ice Cube, Polar Bear'),
    family('Band', 'Encore', 'Guitar, Drum, Trumpet, Speaker, Microphone, Vinyl Record'),
    family('Sports', 'Hat Trick', 'Basketball, Football, Bowling Pin, Tennis Racket, Boxing Glove, Dart'),
    family('Toys', 'Playtime', 'Yo-yo, Teddy Bear, Kite, Toy Block, Spinning Top, Jack-in-the-box'),
    family('Desk', 'Overtime', 'Stapler, Telephone, Paper Plane, Pencil, Light Bulb, Magnet'),
    family('Circus Garden', 'Big Top', 'Cannon, Unicycle, Cactus, Sunflower, Mushroom, Garden Gnome')
];
export const BATCH_SIZE = 4;   // families per approval batch
