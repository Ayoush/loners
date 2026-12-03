// What exists in the world: open countries, their places, and the narration
// people there tell. One place = one game (place.game, an id in
// src/shared/games/catalog.ts).
// Research workers are writing src/shared/narration/<iso>.json right now;
// until those land, narration below is converted from the kept stories
// (kind history/people, text = fact + lens) plus one welcome line per place.
// When the JSON lands it replaces these arrays; narrationFor keeps working.
import type { LandmarkId } from '../landmark-types.ts';

export type PlaceId = 'thar' | 'punjab' | 'meghalaya' | 'fatehpur' | 'thanjavur'
  | 'guilin' | 'beijing' | 'dunhuang' | 'hangzhou'
  | 'redrock' | 'newyork' | 'ohio' | 'keys'
  | 'rio' | 'iguacu' | 'salvador' | 'manaus'
  | 'london' | 'stonehenge' | 'lakedistrict'
  | 'paris' | 'provence' | 'montsaintmichel'
  | 'sydney' | 'uluru' | 'whitsundays'
  | 'masada' | 'telaviv' | 'galilee'
  | 'giza' | 'luxor' | 'abusimbel'
  | 'dubai' | 'abudhabi' | 'liwa'
  | 'karelia' | 'moscow' | 'baikal';

/** Narration: a short spoken story told from a local person's view. */
export interface Narration {
  id: string; kind: 'welcome' | 'history' | 'beauty' | 'invention' | 'today' | 'people' | 'game';
  title: string; text: string; source?: string; audio?: string;
}
/** `fact` is checkable; `lens` is how someone who grew up there would say it. */
export interface Story { title: string; fact: string; lens: string }
export interface Place {
  id: PlaceId; iso: string; name: string; tz: string; region: string; lat: number; lon: number;
  landmark: LandmarkId; game: string; scene: string; // new places use their own id; scenery maps them to a stand-in until themed scenes land
  games: string[]; // TEMP compat for src/place + src/globe until they read game: always [game]
  stories: Story[]; // compat view of narration for the passport stories UI
  narration: Narration[];
}
export interface Country {
  iso: string; name: string; greeting: string; greetingLatin: string;
  lat: number; lon: number; viewDist: number; // lat/lon = fly-to centre, viewDist frames every place
  landmark: LandmarkId; landmarkLat: number; landmarkLon: number;
}

export const COUNTRIES: Country[] = [
  { iso: 'IN', name: 'India', greeting: 'नमस्ते', greetingLatin: 'Namaste', lat: 22.5, lon: 80, viewDist: 1.75, landmark: 'taj', landmarkLat: 27.175, landmarkLon: 78.042 },
  { iso: 'CN', name: 'China', greeting: '你好', greetingLatin: 'Ni hao', lat: 35, lon: 105, viewDist: 2.0, landmark: 'templeofheaven', landmarkLat: 39.882, landmarkLon: 116.406 },
  { iso: 'US', name: 'United States', greeting: 'Hello', greetingLatin: 'Hello', lat: 39, lon: -98, viewDist: 2.0, landmark: 'liberty', landmarkLat: 40.689, landmarkLon: -74.044 },
  { iso: 'BR', name: 'Brazil', greeting: 'Bem-vindo', greetingLatin: 'Bem-vindo', lat: -10, lon: -55, viewDist: 2.05, landmark: 'cristo', landmarkLat: -22.952, landmarkLon: -43.21 },
  { iso: 'GB', name: 'England', greeting: 'Hello', greetingLatin: 'Hello', lat: 52.8, lon: -1.6, viewDist: 1.9, landmark: 'towerbridge', landmarkLat: 51.5055, landmarkLon: -0.0754 },
  { iso: 'FR', name: 'France', greeting: 'Bonjour', greetingLatin: 'Bonjour', lat: 46.4, lon: 1.5, viewDist: 2.0, landmark: 'eiffel', landmarkLat: 48.8584, landmarkLon: 2.2945 },
  { iso: 'AU', name: 'Australia', greeting: "G'day", greetingLatin: "G'day", lat: -26.6, lon: 143.7, viewDist: 2.4, landmark: 'operahouse', landmarkLat: -33.8568, landmarkLon: 151.2153 },
  { iso: 'IL', name: 'Israel', greeting: 'שלום', greetingLatin: 'Shalom', lat: 32.07, lon: 35.23, viewDist: 1.2, landmark: 'whitecity', landmarkLat: 32.08, landmarkLon: 34.78 },
  { iso: 'EG', name: 'Egypt', greeting: 'أهلاً', greetingLatin: 'Ahlan', lat: 26.0, lon: 31.8, viewDist: 2.0, landmark: 'pyramids', landmarkLat: 29.9792, landmarkLon: 31.1342 },
  { iso: 'AE', name: 'UAE', greeting: 'مرحبا', greetingLatin: 'Marhaba', lat: 24.25, lon: 54.47, viewDist: 1.2, landmark: 'burjkhalifa', landmarkLat: 25.1972, landmarkLon: 55.2744 },
  { iso: 'RU', name: 'Russia', greeting: 'Привет', greetingLatin: 'Privet', lat: 60, lon: 90, viewDist: 2.2, landmark: 'stbasil', landmarkLat: 55.7525, landmarkLon: 37.6231 },
];

export const PLACES: Place[] = [
  {
    id: 'thar', iso: 'IN', name: 'The Stepwell Village', tz: 'Asia/Kolkata', region: 'Thar Desert, Rajasthan', lat: 26.9, lon: 70.9,
    landmark: 'hawamahal', game: 'pakdam', scene: 'thar', games: ['pakdam'],
    stories: [
      { title: 'A staircase to water', fact: 'Stepwells, called baori or bawdi here, are wells with flights of stairs down to the groundwater. Chand Baori in Abhaneri has about 3,500 steps.', lens: 'For us it was never just a well. It was the coolest place in June, so that is where everyone sat and talked.' },
      { title: 'Why we lived together', fact: 'In a joint family, grandparents, parents, uncles, aunts and cousins share one home and often one kitchen.', lens: 'Nobody had to hire a babysitter or book a time to talk. Someone was always awake, someone was always cooking, and your cousin was your first best friend.' },
      { title: 'The tree people hugged', fact: 'In 1730 at Khejarli, 363 Bishnoi villagers led by Amrita Devi gave their lives protecting khejri trees from being cut.', lens: 'We grow up hearing her name. A tree in the desert is not wood. It is shade, fodder and food.' },
      { title: 'Guest is God', fact: 'Atithi Devo Bhava, "the guest is God", comes from the Taittiriya Upanishad.', lens: 'If you visit, you will be fed. Saying "I have already eaten" has never worked on anyone’s mother.' },
    ],
    narration: [
      { id: 'thar-0', kind: 'history', title: 'A staircase to water', text: 'Stepwells, called baori or bawdi here, are wells with flights of stairs down to the groundwater. Chand Baori in Abhaneri has about 3,500 steps. For us it was never just a well. It was the coolest place in June, so that is where everyone sat and talked.' },
      { id: 'thar-1', kind: 'people', title: 'Why we lived together', text: 'In a joint family, grandparents, parents, uncles, aunts and cousins share one home and often one kitchen. Nobody had to hire a babysitter or book a time to talk. Someone was always awake, someone was always cooking, and your cousin was your first best friend.' },
      { id: 'thar-2', kind: 'history', title: 'The tree people hugged', text: 'In 1730 at Khejarli, 363 Bishnoi villagers led by Amrita Devi gave their lives protecting khejri trees from being cut. We grow up hearing her name. A tree in the desert is not wood. It is shade, fodder and food.' },
      { id: 'thar-3', kind: 'people', title: 'Guest is God', text: 'Atithi Devo Bhava, "the guest is God", comes from the Taittiriya Upanishad. If you visit, you will be fed. Saying "I have already eaten" has never worked on anyone’s mother.' },
    ],
  },
  {
    id: 'punjab', iso: 'IN', name: 'The Mustard Fields', tz: 'Asia/Kolkata', region: 'Ludhiana, Punjab', lat: 31.4, lon: 75.3,
    landmark: 'goldentemple', game: 'pittu', scene: 'punjab', games: ['pittu'],
    stories: [
      { title: 'A kitchen for everyone', fact: 'The langar at the Golden Temple in Amritsar serves free meals to anyone, every day, commonly around 50,000 people or more.', lens: 'Everyone sits on the floor in the same line. Nobody asks who you are. The next day you might be the one rolling the rotis.' },
      { title: 'Seven stones in any lane', fact: 'Pittu has many names across India: lagori, lingocha, satoliya, pitthu garam. All of them need a pile of flat stones and a ball.', lens: 'We never bought anything to play it. Broken tiles made the tower and an old tennis ball did the rest.' },
      { title: 'Zero, written down', fact: 'In 628 CE the mathematician Brahmagupta wrote down rules for calculating with zero as a number.', lens: 'Our maths teacher would remind us of this every time someone scored one.' },
      { title: 'Lohri nights', fact: 'Lohri is celebrated around 13 January with bonfires. People offer sesame, jaggery, peanuts and popcorn to the fire.', lens: 'The fire is warm on your face and the cold is on your back, and every family in the lane has come outside.' },
    ],
    narration: [
      { id: 'punjab-0', kind: 'people', title: 'A kitchen for everyone', text: 'The langar at the Golden Temple in Amritsar serves free meals to anyone, every day, commonly around 50,000 people or more. Everyone sits on the floor in the same line. Nobody asks who you are. The next day you might be the one rolling the rotis.' },
      { id: 'punjab-1', kind: 'game', title: 'Seven stones in any lane', text: 'Pittu has many names across India: lagori, lingocha, satoliya, pitthu garam. All of them need a pile of flat stones and a ball. We never bought anything to play it. Broken tiles made the tower and an old tennis ball did the rest.' },
      { id: 'punjab-2', kind: 'invention', title: 'Zero, written down', text: 'In 628 CE the mathematician Brahmagupta wrote down rules for calculating with zero as a number. Our maths teacher would remind us of this every time someone scored one.' },
      { id: 'punjab-3', kind: 'people', title: 'Lohri nights', text: 'Lohri is celebrated around 13 January with bonfires. People offer sesame, jaggery, peanuts and popcorn to the fire. The fire is warm on your face and the cold is on your back, and every family in the lane has come outside.' },
    ],
  },
  {
    id: 'meghalaya', iso: 'IN', name: 'The Root Bridge', tz: 'Asia/Kolkata', region: 'Khasi Hills, Meghalaya', lat: 25.4, lon: 91.8,
    landmark: 'rootbridge', game: 'vish', scene: 'meghalaya', games: ['vish'],
    stories: [
      { title: 'Bridges that grow', fact: 'Khasi and Jaintia people train the roots of rubber fig trees across streams. A bridge can take decades to grow and gets stronger with age.', lens: 'Your great-grandmother starts it and you walk on it. You add to it for someone you will never meet.' },
      { title: 'The rainiest place', fact: 'Mawsynram, in these hills, is widely cited as the wettest place on Earth, averaging over 11 metres of rain a year.', lens: 'We do not wait for the rain to stop. We wear a knup, a woven shield like a turtle shell, and keep working.' },
      { title: 'Names from the mother', fact: 'Khasi society is matrilineal. Children take their mother’s clan name, and the youngest daughter traditionally inherits the family home.', lens: 'The youngest daughter’s house is everyone’s house. That is where you go when you have nowhere to go.' },
      { title: 'The churning of the ocean', fact: 'In the story of the Samudra Manthan, gods and asuras churn the ocean. Poison (vish) comes up before the nectar (amrit).', lens: 'A whole epic, and we turned it into a game you can play before dinner.' },
    ],
    narration: [
      { id: 'meghalaya-0', kind: 'beauty', title: 'Bridges that grow', text: 'Khasi and Jaintia people train the roots of rubber fig trees across streams. A bridge can take decades to grow and gets stronger with age. Your great-grandmother starts it and you walk on it. You add to it for someone you will never meet.' },
      { id: 'meghalaya-1', kind: 'beauty', title: 'The rainiest place', text: 'Mawsynram, in these hills, is widely cited as the wettest place on Earth, averaging over 11 metres of rain a year. We do not wait for the rain to stop. We wear a knup, a woven shield like a turtle shell, and keep working.' },
      { id: 'meghalaya-2', kind: 'people', title: 'Names from the mother', text: 'Khasi society is matrilineal. Children take their mother’s clan name, and the youngest daughter traditionally inherits the family home. The youngest daughter’s house is everyone’s house. That is where you go when you have nowhere to go.' },
      { id: 'meghalaya-3', kind: 'game', title: 'The churning of the ocean', text: 'In the story of the Samudra Manthan, gods and asuras churn the ocean. Poison (vish) comes up before the nectar (amrit). A whole epic, and we turned it into a game you can play before dinner.' },
    ],
  },
  {
    id: 'fatehpur', iso: 'IN', name: 'The Pachisi Courtyard', tz: 'Asia/Kolkata', region: 'Fatehpur Sikri, Uttar Pradesh', lat: 27.1, lon: 77.7,
    landmark: 'bulanddarwaza', game: 'ludo', scene: 'fatehpur', games: ['ludo'],
    stories: [
      { title: 'The courtyard that is a board', fact: 'The Pachisi Court at Fatehpur Sikri is a giant cross-shaped board where the game was played with living pieces.', lens: 'We played our own games on its squares, hopping from arm to arm while the pigeons watched from the pavilions.' },
      { title: 'A doorway you can see for miles', fact: 'Buland Darwaza rises about 54 metres, one of the largest gateways in the world, built in the 1570s.', lens: 'We counted its steps on school trips, and whoever reached the top first got to shout down at the rest of us.' },
      { title: 'Five floors of shade', fact: 'The Panch Mahal stands five storeys tall, each floor smaller than the one below, so every level catches the breeze.', lens: 'We climbed it floor by floor, and from the top the whole red city looked like a board waiting to be played.' },
    ],
    narration: [
      { id: 'fatehpur-0', kind: 'game', title: 'The courtyard that is a board', text: 'The Pachisi Court at Fatehpur Sikri is a giant cross-shaped board where the game was played with living pieces. We played our own games on its squares, hopping from arm to arm while the pigeons watched from the pavilions.' },
      { id: 'fatehpur-1', kind: 'history', title: 'A doorway you can see for miles', text: 'Buland Darwaza rises about 54 metres, one of the largest gateways in the world, built in the 1570s. We counted its steps on school trips, and whoever reached the top first got to shout down at the rest of us.' },
      { id: 'fatehpur-2', kind: 'beauty', title: 'Five floors of shade', text: 'The Panch Mahal stands five storeys tall, each floor smaller than the one below, so every level catches the breeze. We climbed it floor by floor, and from the top the whole red city looked like a board waiting to be played.' },
    ],
  },
  {
    id: 'thanjavur', iso: 'IN', name: 'The Temple Town', tz: 'Asia/Kolkata', region: 'Thanjavur, Tamil Nadu', lat: 10.8, lon: 79.1,
    landmark: 'brihadisvara', game: 'snakes', scene: 'thanjavur', games: ['snakes'],
    stories: [
      { title: 'A tower with one stone on top', fact: 'The Brihadisvara vimana rises about 66 metres and is crowned by a single capstone weighing about 80 tonnes.', lens: 'We craned our necks to see the top, and our teacher made us guess how many elephants it would take to lift it.' },
      { title: 'Dances carved in granite', fact: 'The temple walls carry carved panels of dancers in classical poses, a record of the dance of a thousand years ago.', lens: 'We copied the poses in the courtyard, laughing when we wobbled, while our grandmother named each one.' },
      { title: 'Green all year', fact: 'The Kaveri delta around Thanjavur grows paddy in rich green fields, earning it the name rice bowl of Tamil Nadu.', lens: 'We walked the bunds between the paddies, and the egrets walked ahead of us like they owned the path.' },
    ],
    narration: [
      { id: 'thanjavur-0', kind: 'history', title: 'A tower with one stone on top', text: 'The Brihadisvara vimana rises about 66 metres and is crowned by a single capstone weighing about 80 tonnes. We craned our necks to see the top, and our teacher made us guess how many elephants it would take to lift it.' },
      { id: 'thanjavur-1', kind: 'beauty', title: 'Dances carved in granite', text: 'The temple walls carry carved panels of dancers in classical poses, a record of the dance of a thousand years ago. We copied the poses in the courtyard, laughing when we wobbled, while our grandmother named each one.' },
      { id: 'thanjavur-2', kind: 'beauty', title: 'Green all year', text: 'The Kaveri delta around Thanjavur grows paddy in rich green fields, earning it the name rice bowl of Tamil Nadu. We walked the bunds between the paddies, and the egrets walked ahead of us like they owned the path.' },
    ],
  },
  {
    id: 'guilin', iso: 'CN', name: 'The Karst River', tz: 'Asia/Shanghai', region: 'Li River, Guangxi', lat: 25, lon: 110.4,
    landmark: 'karst', game: 'mutouren', scene: 'guilin', games: ['mutouren'],
    stories: [
      { title: 'Lanterns and fishing birds', fact: 'For centuries, fishers on the Li River have worked with trained cormorants, a loose ring at each neck saving the biggest fish for the boat.', lens: 'We grew up watching the lantern boats slide out at dusk, the birds diving like arrows while the old men sang them home.' },
      { title: 'The sweet-smelling city', fact: 'Guilin means cassia forest, for the osmanthus trees. When they bloom in autumn the streets smell sweet, and the blossoms are brewed into tea and cakes.', lens: 'When the wind turned sweet we knew autumn had come. Grandmother steamed rice cakes dotted with tiny gold flowers, and we ate them warm.' },
      { title: 'Terraces of mirrors', fact: 'The Longji rice terraces near Guilin climb the hills in silver ribbons, flooded in spring for planting and gold before the autumn harvest.', lens: 'We counted the seasons by the colour of the terraces. In spring they were mirrors, and every frog for miles around was singing.' },
    ],
    narration: [
      { id: 'guilin-0', kind: 'people', title: 'Lanterns and fishing birds', text: 'For centuries, fishers on the Li River have worked with trained cormorants, a loose ring at each neck saving the biggest fish for the boat. We grew up watching the lantern boats slide out at dusk, the birds diving like arrows while the old men sang them home.' },
      { id: 'guilin-1', kind: 'beauty', title: 'The sweet-smelling city', text: 'Guilin means cassia forest, for the osmanthus trees. When they bloom in autumn the streets smell sweet, and the blossoms are brewed into tea and cakes. When the wind turned sweet we knew autumn had come. Grandmother steamed rice cakes dotted with tiny gold flowers, and we ate them warm.' },
      { id: 'guilin-2', kind: 'beauty', title: 'Terraces of mirrors', text: 'The Longji rice terraces near Guilin climb the hills in silver ribbons, flooded in spring for planting and gold before the autumn harvest. We counted the seasons by the colour of the terraces. In spring they were mirrors, and every frog for miles around was singing.' },
    ],
  },
  {
    id: 'beijing', iso: 'CN', name: 'The Hutong Yard', tz: 'Asia/Shanghai', region: 'Beijing', lat: 39.9, lon: 116.4,
    landmark: 'templeofheaven', game: 'laoying', scene: 'beijing', games: ['laoying'],
    stories: [
      { title: 'Prayers for a good harvest', fact: 'The Temple of Heaven was raised in the early 1400s, where emperors prayed each year for good harvests.', lens: 'We ran across the vast stone terraces, and our grandfather showed us where to stand to hear our own echo.' },
      { title: 'Lanes with red doors', fact: 'Beijing hutongs are narrow lanes of grey-brick courtyard houses, many with painted red doors.', lens: 'We learned every shortcut through the hutongs, and the red doors told us which courtyard was ours.' },
      { title: 'Paper birds in the wind', fact: 'Kite flying is an old Beijing pastime, and autumn winds over the parks fill with paper swallows and dragons.', lens: 'We held the spool while grandfather ran with the kite, shouting at us to pull when the wind caught it.' },
    ],
    narration: [
      { id: 'beijing-0', kind: 'history', title: 'Prayers for a good harvest', text: 'The Temple of Heaven was raised in the early 1400s, where emperors prayed each year for good harvests. We ran across the vast stone terraces, and our grandfather showed us where to stand to hear our own echo.' },
      { id: 'beijing-1', kind: 'people', title: 'Lanes with red doors', text: 'Beijing hutongs are narrow lanes of grey-brick courtyard houses, many with painted red doors. We learned every shortcut through the hutongs, and the red doors told us which courtyard was ours.' },
      { id: 'beijing-2', kind: 'game', title: 'Paper birds in the wind', text: 'Kite flying is an old Beijing pastime, and autumn winds over the parks fill with paper swallows and dragons. We held the spool while grandfather ran with the kite, shouting at us to pull when the wind caught it.' },
    ],
  },
  {
    id: 'dunhuang', iso: 'CN', name: 'The Singing Sands', tz: 'Asia/Shanghai', region: 'Dunhuang, Gansu', lat: 40.1, lon: 94.7,
    landmark: 'mogao', game: 'touhu', scene: 'dunhuang', games: ['touhu'],
    stories: [
      { title: 'A thousand years of paint', fact: 'The Mogao Caves hold painted murals and statues made between the 300s and the 1300s, telling stories wall by wall.', lens: 'We tiptoed through the cool dark caves, and the flying figures on the ceiling seemed to move in the lamplight.' },
      { title: 'The lake that stays', fact: 'Crescent Lake is a small spring-fed lake cupped between tall dunes, green against the sand for centuries.', lens: 'We slid down the singing dunes on our shoes, then washed the sand off our feet at the lake below.' },
      { title: 'Ships of the dunes', fact: 'Camel caravans once crossed these dunes on the old Silk Road, carrying silk one way and spices the other.', lens: 'We rocked along on a camel at sunset, and the bells on its harness rang with every step.' },
    ],
    narration: [
      { id: 'dunhuang-0', kind: 'history', title: 'A thousand years of paint', text: 'The Mogao Caves hold painted murals and statues made between the 300s and the 1300s, telling stories wall by wall. We tiptoed through the cool dark caves, and the flying figures on the ceiling seemed to move in the lamplight.' },
      { id: 'dunhuang-1', kind: 'beauty', title: 'The lake that stays', text: 'Crescent Lake is a small spring-fed lake cupped between tall dunes, green against the sand for centuries. We slid down the singing dunes on our shoes, then washed the sand off our feet at the lake below.' },
      { id: 'dunhuang-2', kind: 'history', title: 'Ships of the dunes', text: 'Camel caravans once crossed these dunes on the old Silk Road, carrying silk one way and spices the other. We rocked along on a camel at sunset, and the bells on its harness rang with every step.' },
    ],
  },
  {
    id: 'hangzhou', iso: 'CN', name: 'The West Lake', tz: 'Asia/Shanghai', region: 'Hangzhou', lat: 30.25, lon: 120.1,
    landmark: 'leifeng', game: 'feixingqi', scene: 'hangzhou', games: ['feixingqi'],
    stories: [
      { title: 'Lotus season', fact: 'In summer the West Lake blooms with lotus, pink flowers and broad leaves across the shallow bays.', lens: 'We leaned over the stone bridge to count the buds, and the dragonflies counted with us.' },
      { title: 'Tea picked in spring', fact: 'Longjing tea grows on the hills around the lake, and the first spring leaves are the most prized.', lens: 'We helped pick the tender top leaves, two leaves and a bud, and drank the new tea with roasted chestnuts.' },
      { title: 'Two long walkways', fact: 'Long causeways cross the lake, lined with willows and peach trees that bloom pink in spring.', lens: 'We cycled the causeway at dusk, and the willows brushed our shoulders as the lights came on.' },
    ],
    narration: [
      { id: 'hangzhou-0', kind: 'beauty', title: 'Lotus season', text: 'In summer the West Lake blooms with lotus, pink flowers and broad leaves across the shallow bays. We leaned over the stone bridge to count the buds, and the dragonflies counted with us.' },
      { id: 'hangzhou-1', kind: 'people', title: 'Tea picked in spring', text: 'Longjing tea grows on the hills around the lake, and the first spring leaves are the most prized. We helped pick the tender top leaves, two leaves and a bud, and drank the new tea with roasted chestnuts.' },
      { id: 'hangzhou-2', kind: 'beauty', title: 'Two long walkways', text: 'Long causeways cross the lake, lined with willows and peach trees that bloom pink in spring. We cycled the causeway at dusk, and the willows brushed our shoulders as the lights came on.' },
    ],
  },
  {
    id: 'redrock', iso: 'US', name: 'Red Rock Meadow', tz: 'America/Denver', region: 'Utah', lat: 38.6, lon: -109.6,
    landmark: 'delicatearch', game: 'redlight', scene: 'redrock', games: ['redlight'],
    stories: [
      { title: 'Arches in the desert', fact: 'Utah red rock country holds thousands of natural stone arches, carved from sandstone by wind, ice and time.', lens: 'We measured hikes in arches. Every family had its own secret one, reached by a trail we could walk blindfolded.' },
      { title: 'A sky full of stars', fact: 'Utah keeps some of the darkest night skies in the country, and several of its parks are named Dark Sky Places.', lens: 'We learned the constellations because the sky made it easy. On a moonless night the Milky Way looked close enough to touch.' },
      { title: 'Dinosaur country', fact: 'Utah rocks hold world-famous dinosaur fossils, from the quarry wall at Dinosaur National Monument to the footprints near Moab.', lens: 'Every school trip seemed to end at a dinosaur. We each had a favourite, and we defended it like a sports team.' },
    ],
    narration: [
      { id: 'redrock-0', kind: 'beauty', title: 'Arches in the desert', text: 'Utah red rock country holds thousands of natural stone arches, carved from sandstone by wind, ice and time. We measured hikes in arches. Every family had its own secret one, reached by a trail we could walk blindfolded.' },
      { id: 'redrock-1', kind: 'beauty', title: 'A sky full of stars', text: 'Utah keeps some of the darkest night skies in the country, and several of its parks are named Dark Sky Places. We learned the constellations because the sky made it easy. On a moonless night the Milky Way looked close enough to touch.' },
      { id: 'redrock-2', kind: 'history', title: 'Dinosaur country', text: 'Utah rocks hold world-famous dinosaur fossils, from the quarry wall at Dinosaur National Monument to the footprints near Moab. Every school trip seemed to end at a dinosaur. We each had a favourite, and we defended it like a sports team.' },
    ],
  },
  {
    id: 'newyork', iso: 'US', name: 'The Harbor Park', tz: 'America/New_York', region: 'New York', lat: 41.5, lon: -74,
    landmark: 'liberty', game: 'flag', scene: 'newyork', games: ['flag'],
    stories: [
      { title: 'A gift across the sea', fact: 'The Statue of Liberty was a gift from France, dedicated in 1886, and its torch is coated in thin gold leaf.', lens: 'We took the ferry past her on school trips, and everyone waved even though she never waves back.' },
      { title: 'Brownstone steps', fact: 'Brooklyn and Manhattan rows of brownstone houses climb their front stoops, where neighbours sit out on warm evenings.', lens: 'We played stoop ball on the steps, and the rule was that the loser bought the ice pops.' },
      { title: 'Maples in October', fact: 'In autumn the city parks turn red and gold as maples and oaks drop their leaves.', lens: 'We kicked through the leaves in the park, saving the reddest ones to press inside our books.' },
    ],
    narration: [
      { id: 'newyork-0', kind: 'history', title: 'A gift across the sea', text: 'The Statue of Liberty was a gift from France, dedicated in 1886, and its torch is coated in thin gold leaf. We took the ferry past her on school trips, and everyone waved even though she never waves back.' },
      { id: 'newyork-1', kind: 'people', title: 'Brownstone steps', text: 'Brooklyn and Manhattan rows of brownstone houses climb their front stoops, where neighbours sit out on warm evenings. We played stoop ball on the steps, and the rule was that the loser bought the ice pops.' },
      { id: 'newyork-2', kind: 'beauty', title: 'Maples in October', text: 'In autumn the city parks turn red and gold as maples and oaks drop their leaves. We kicked through the leaves in the park, saving the reddest ones to press inside our books.' },
    ],
  },
  {
    id: 'ohio', iso: 'US', name: 'The County Fair', tz: 'America/New_York', region: 'Ohio', lat: 39.9, lon: -84.2,
    landmark: 'barn', game: 'cornhole', scene: 'ohio', games: ['cornhole'],
    stories: [
      { title: 'Fair week', fact: 'Ohio county fairs run every summer and autumn with pie contests, livestock shows and midway rides.', lens: 'We saved our tickets all year for fair week, and the Ferris wheel showed us the whole county at the top.' },
      { title: 'Corn by the mile', fact: 'Ohio grows corn across millions of acres, and the stalks stand taller than a person by August.', lens: 'We raced down the rows at harvest, and the dry leaves rattled like paper all around us.' },
      { title: 'Pumpkin season', fact: 'In October the patches fill with pumpkins, and families pick their own to carve at home.', lens: 'We rolled the biggest one we could lift to the wagon, and it sat on our porch till November.' },
    ],
    narration: [
      { id: 'ohio-0', kind: 'people', title: 'Fair week', text: 'Ohio county fairs run every summer and autumn with pie contests, livestock shows and midway rides. We saved our tickets all year for fair week, and the Ferris wheel showed us the whole county at the top.' },
      { id: 'ohio-1', kind: 'people', title: 'Corn by the mile', text: 'Ohio grows corn across millions of acres, and the stalks stand taller than a person by August. We raced down the rows at harvest, and the dry leaves rattled like paper all around us.' },
      { id: 'ohio-2', kind: 'game', title: 'Pumpkin season', text: 'In October the patches fill with pumpkins, and families pick their own to carve at home. We rolled the biggest one we could lift to the wagon, and it sat on our porch till November.' },
    ],
  },
  {
    id: 'keys', iso: 'US', name: 'The Lighthouse Key', tz: 'America/New_York', region: 'Florida', lat: 25.6, lon: -81,
    landmark: 'lighthouse', game: 'sharks', scene: 'keys', games: ['sharks'],
    stories: [
      { title: 'A road over the sea', fact: 'The Overseas Highway links the Keys with dozens of bridges, the longest stretching about eleven kilometres.', lens: 'We counted bridges from the back seat, and the water on both sides turned every shade of blue.' },
      { title: 'The old lighthouse', fact: 'The Key West lighthouse was built in the 1840s and guided ships for over a century.', lens: 'We climbed its narrow steps one summer, and from the top we could see the whole island and the sea all round.' },
      { title: 'Divers in grey', fact: 'Brown pelicans dive headfirst for fish along the piers and mangrove edges.', lens: 'We watched them fold their wings and drop like stones, then pop up with full beaks.' },
    ],
    narration: [
      { id: 'keys-0', kind: 'invention', title: 'A road over the sea', text: 'The Overseas Highway links the Keys with dozens of bridges, the longest stretching about eleven kilometres. We counted bridges from the back seat, and the water on both sides turned every shade of blue.' },
      { id: 'keys-1', kind: 'history', title: 'The old lighthouse', text: 'The Key West lighthouse was built in the 1840s and guided ships for over a century. We climbed its narrow steps one summer, and from the top we could see the whole island and the sea all round.' },
      { id: 'keys-2', kind: 'beauty', title: 'Divers in grey', text: 'Brown pelicans dive headfirst for fish along the piers and mangrove edges. We watched them fold their wings and drop like stones, then pop up with full beaks.' },
    ],
  },
  {
    id: 'rio', iso: 'BR', name: 'The Bay Beach', tz: 'America/Sao_Paulo', region: 'Rio de Janeiro', lat: -22.95, lon: -43.2,
    landmark: 'cristo', game: 'batatinha', scene: 'rio', games: ['batatinha'],
    stories: [
      { title: 'The beach is our backyard', fact: 'Copacabana and Ipanema are outdoor living rooms, with football, footvolley and fresh coconut water from morning to sunset.', lens: 'We learned to head a football before we could spell properly, and the coconut man knew exactly how much ice we liked.' },
      { title: 'Drums all year', fact: 'Rio samba schools parade each year at the Sambadrome with thousands of dancers, drummers and handmade floats.', lens: 'All year our street practised its drums in the square, and when carnival came we danced behind our bloco till our feet gave up.' },
      { title: 'Saturday beans', fact: 'Feijoada, a slow black bean stew, is often shared at long Saturday lunches with family and friends.', lens: 'Saturdays smelled of beans and orange slices, and lunch stretched on till the football started on television.' },
    ],
    narration: [
      { id: 'rio-0', kind: 'game', title: 'The beach is our backyard', text: 'Copacabana and Ipanema are outdoor living rooms, with football, footvolley and fresh coconut water from morning to sunset. We learned to head a football before we could spell properly, and the coconut man knew exactly how much ice we liked.' },
      { id: 'rio-1', kind: 'people', title: 'Drums all year', text: 'Rio samba schools parade each year at the Sambadrome with thousands of dancers, drummers and handmade floats. All year our street practised its drums in the square, and when carnival came we danced behind our bloco till our feet gave up.' },
      { id: 'rio-2', kind: 'people', title: 'Saturday beans', text: 'Feijoada, a slow black bean stew, is often shared at long Saturday lunches with family and friends. Saturdays smelled of beans and orange slices, and lunch stretched on till the football started on television.' },
    ],
  },
  {
    id: 'iguacu', iso: 'BR', name: 'The Great Falls', tz: 'America/Sao_Paulo', region: 'Iguacu, Parana', lat: -25.4, lon: -53.9,
    landmark: 'iguacufalls', game: 'queimada', scene: 'iguacu', games: ['queimada'],
    stories: [
      { title: 'Hundreds of waterfalls at once', fact: 'The falls stretch for kilometres in hundreds of separate drops, wrapped in rainbow spray.', lens: 'We got soaked on the walkway in minutes, and nobody minded because everyone else was soaked too.' },
      { title: 'Coatis at the picnic', fact: 'Ring-tailed coatis trot the forest paths, sniffing out fallen fruit.', lens: 'We ate our sandwiches with one eye on the coatis, who watched our sandwiches with both eyes.' },
      { title: 'Birds like flying jewels', fact: 'Toucans and bright tanagers flash through the green along the trails.', lens: 'We heard the toucan before we saw it, and when it landed we all stopped talking at once.' },
    ],
    narration: [
      { id: 'iguacu-0', kind: 'beauty', title: 'Hundreds of waterfalls at once', text: 'The falls stretch for kilometres in hundreds of separate drops, wrapped in rainbow spray. We got soaked on the walkway in minutes, and nobody minded because everyone else was soaked too.' },
      { id: 'iguacu-1', kind: 'beauty', title: 'Coatis at the picnic', text: 'Ring-tailed coatis trot the forest paths, sniffing out fallen fruit. We ate our sandwiches with one eye on the coatis, who watched our sandwiches with both eyes.' },
      { id: 'iguacu-2', kind: 'beauty', title: 'Birds like flying jewels', text: 'Toucans and bright tanagers flash through the green along the trails. We heard the toucan before we saw it, and when it landed we all stopped talking at once.' },
    ],
  },
  {
    id: 'salvador', iso: 'BR', name: 'The Coloured Street', tz: 'America/Bahia', region: 'Salvador, Bahia', lat: -12.7, lon: -38.2,
    landmark: 'pelourinho', game: 'amarelinha', scene: 'salvador', games: ['amarelinha'],
    stories: [
      { title: 'A street of pastel houses', fact: 'The Pelourinho old town keeps rows of pastel colonial houses, listed by UNESCO in 1985.', lens: 'We ran up and down the coloured street, and the blue church at the top was our finishing line.' },
      { title: 'Drums in the square', fact: 'Drum groups rehearse in the open squares, and the whole neighbourhood keeps the beat.', lens: 'We banged on borrowed buckets with the big kids, and the square banged back.' },
      { title: 'Ribbons on the wrist', fact: 'Bright woven ribbons are tied round wrists with wishes, worn till they fall off.', lens: 'We tied three knots for three wishes, and mine lasted all summer.' },
    ],
    narration: [
      { id: 'salvador-0', kind: 'history', title: 'A street of pastel houses', text: 'The Pelourinho old town keeps rows of pastel colonial houses, listed by UNESCO in 1985. We ran up and down the coloured street, and the blue church at the top was our finishing line.' },
      { id: 'salvador-1', kind: 'people', title: 'Drums in the square', text: 'Drum groups rehearse in the open squares, and the whole neighbourhood keeps the beat. We banged on borrowed buckets with the big kids, and the square banged back.' },
      { id: 'salvador-2', kind: 'game', title: 'Ribbons on the wrist', text: 'Bright woven ribbons are tied round wrists with wishes, worn till they fall off. We tied three knots for three wishes, and mine lasted all summer.' },
    ],
  },
  {
    id: 'manaus', iso: 'BR', name: 'The River Forest', tz: 'America/Manaus', region: 'Manaus, Amazonas', lat: -3.1, lon: -60,
    landmark: 'teatroamazonas', game: 'gude', scene: 'manaus', games: ['gude'],
    stories: [
      { title: 'An opera house in the forest', fact: 'The Teatro Amazonas opened in 1896, its painted dome rising above the river port.', lens: 'We stared up at the painted ceiling, and our whisper came back to us from every corner.' },
      { title: 'Two rivers side by side', fact: 'Dark and pale waters meet here and flow side by side for miles before they mix.', lens: 'We dipped a hand in each side, and argued about which one was colder.' },
      { title: 'Houses that float up', fact: 'Riverside houses stand on stilts, rising with the flood and settling with the dry.', lens: 'We paddled a canoe between the stilts at flood time, waving up at the cats on the porches.' },
    ],
    narration: [
      { id: 'manaus-0', kind: 'history', title: 'An opera house in the forest', text: 'The Teatro Amazonas opened in 1896, its painted dome rising above the river port. We stared up at the painted ceiling, and our whisper came back to us from every corner.' },
      { id: 'manaus-1', kind: 'beauty', title: 'Two rivers side by side', text: 'Dark and pale waters meet here and flow side by side for miles before they mix. We dipped a hand in each side, and argued about which one was colder.' },
      { id: 'manaus-2', kind: 'people', title: 'Houses that float up', text: 'Riverside houses stand on stilts, rising with the flood and settling with the dry. We paddled a canoe between the stilts at flood time, waving up at the cats on the porches.' },
    ],
  },
  {
    id: 'london', iso: 'GB', name: 'The River Bridge', tz: 'Europe/London', region: 'London', lat: 51.5, lon: -0.15,
    landmark: 'towerbridge', game: 'mrwolf', scene: 'london', games: ['mrwolf'],
    stories: [
      { title: 'Welcome to the river', fact: 'The Thames runs past embankments, red buses, black cabs, plane trees and park benches under rain-washed light.', lens: 'We feed the pigeons by the phone box, then race for the bench when the double-decker rattles past.' },
    ],
    narration: [
      { id: 'london-0', kind: 'welcome', title: 'Welcome to the river', text: 'The Thames runs past embankments, red buses, black cabs, plane trees and park benches under rain-washed light. We feed the pigeons by the phone box, then race for the bench when the double-decker rattles past.' },
    ],
  },
  {
    id: 'stonehenge', iso: 'GB', name: 'The Stone Circle', tz: 'Europe/London', region: 'Wiltshire', lat: 51.18, lon: -1.83,
    landmark: 'stonehenge', game: 'bulldog', scene: 'stonehenge', games: ['bulldog'],
    stories: [
      { title: 'Welcome to the downs', fact: 'Rolling chalk downland, sheep, hedgerows, thatched cottages and skylarks stretch under big skies around old burial mounds.', lens: 'We count the sheep on the walk up, and the stones always look bigger than we remember.' },
    ],
    narration: [
      { id: 'stonehenge-0', kind: 'welcome', title: 'Welcome to the downs', text: 'Rolling chalk downland, sheep, hedgerows, thatched cottages and skylarks stretch under big skies around old burial mounds. We count the sheep on the walk up, and the stones always look bigger than we remember.' },
    ],
  },
  {
    id: 'lakedistrict', iso: 'GB', name: 'The Lake Fells', tz: 'Europe/London', region: 'Cumbria', lat: 54.45, lon: -3.05,
    landmark: 'lakecottage', game: 'stuckmud', scene: 'lakedistrict', games: ['stuckmud'],
    stories: [
      { title: 'Welcome to the fells', fact: 'A lake with rowing boats, fells, dry-stone walls, Herdwick sheep, slate cottages, daffodils and waterfalls.', lens: 'We row out early while the water is glass, and the lambs watch us from the walls.' },
    ],
    narration: [
      { id: 'lakedistrict-0', kind: 'welcome', title: 'Welcome to the fells', text: 'A lake with rowing boats, fells, dry-stone walls, Herdwick sheep, slate cottages, daffodils and waterfalls. We row out early while the water is glass, and the lambs watch us from the walls.' },
    ],
  },
  {
    id: 'paris', iso: 'FR', name: 'The Park by the Tower', tz: 'Europe/Paris', region: 'Paris', lat: 48.86, lon: 2.35,
    landmark: 'eiffel', game: 'soleil', scene: 'paris', games: ['soleil'],
    stories: [
      { title: 'Welcome to the lawn', fact: 'The Champ-de-Mars lawn spreads by the tower, with Haussmann buildings, a carousel, a bakery cart, chestnut trees and Seine boats.', lens: 'We save our coins for the carousel, then eat warm bread on the grass while the boats go by.' },
    ],
    narration: [
      { id: 'paris-0', kind: 'welcome', title: 'Welcome to the lawn', text: 'The Champ-de-Mars lawn spreads by the tower, with Haussmann buildings, a carousel, a bakery cart, chestnut trees and Seine boats. We save our coins for the carousel, then eat warm bread on the grass while the boats go by.' },
    ],
  },
  {
    id: 'provence', iso: 'FR', name: 'The Lavender Village', tz: 'Europe/Paris', region: 'Provence', lat: 43.95, lon: 4.53,
    landmark: 'pontdugard', game: 'petanque', scene: 'provence', games: ['petanque'],
    stories: [
      { title: 'Welcome to the rows', fact: 'Lavender rows, olive and plane trees, stone mas houses, an old Roman aqueduct, sunflowers and a boules court hum with cicadas.', lens: 'We pick lunch from the garden, then argue about whose boule sits closest till the cicadas win.' },
    ],
    narration: [
      { id: 'provence-0', kind: 'welcome', title: 'Welcome to the rows', text: 'Lavender rows, olive and plane trees, stone mas houses, an old Roman aqueduct, sunflowers and a boules court hum with cicadas. We pick lunch from the garden, then argue about whose boule sits closest till the cicadas win.' },
    ],
  },
  {
    id: 'montsaintmichel', iso: 'FR', name: 'The Tidal Island', tz: 'Europe/Paris', region: 'Normandy', lat: 48.58, lon: -1.42,
    landmark: 'montsaintmichel', game: 'marelle', scene: 'montsaintmichel', games: ['marelle'],
    stories: [
      { title: 'Welcome to the sands', fact: 'Tidal sand flats, salt meadow sheep, apple orchards, half-timbered houses, a causeway and gulls ring the island.', lens: 'We race the tide along the causeway, then share apples while the gulls shout over us.' },
    ],
    narration: [
      { id: 'montsaintmichel-0', kind: 'welcome', title: 'Welcome to the sands', text: 'Tidal sand flats, salt meadow sheep, apple orchards, half-timbered houses, a causeway and gulls ring the island. We race the tide along the causeway, then share apples while the gulls shout over us.' },
    ],
  },
  {
    id: 'sydney', iso: 'AU', name: 'The Harbour Park', tz: 'Australia/Sydney', region: 'Sydney', lat: -33.86, lon: 151.21,
    landmark: 'operahouse', game: 'brandy', scene: 'sydney', games: ['brandy'],
    stories: [
      { title: 'Welcome to the harbour', fact: 'Harbour water, ferries, Moreton Bay figs, jacaranda, sandstone, kookaburras and beach umbrellas line the park.', lens: 'We watch the ferries cross, then laugh with the kookaburras at our own jokes.' },
    ],
    narration: [
      { id: 'sydney-0', kind: 'welcome', title: 'Welcome to the harbour', text: 'Harbour water, ferries, Moreton Bay figs, jacaranda, sandstone, kookaburras and beach umbrellas line the park. We watch the ferries cross, then laugh with the kookaburras at our own jokes.' },
    ],
  },
  {
    id: 'uluru', iso: 'AU', name: 'The Red Centre', tz: 'Australia/Darwin', region: 'Northern Territory', lat: -25.6, lon: 131,
    landmark: 'uluru', game: 'kickthecan', scene: 'uluru', games: ['kickthecan'],
    stories: [
      { title: 'Welcome, from afar', fact: 'Red sand, spinifex, desert oaks, ghost gums, kangaroos and emus spread under desert night skies. The rock is viewed respectfully from the horizon only.', lens: 'We watch the colours change at dusk and keep our voices low, the way the rangers taught us.' },
    ],
    narration: [
      { id: 'uluru-0', kind: 'welcome', title: 'Welcome, from afar', text: 'Red sand, spinifex, desert oaks, ghost gums, kangaroos and emus spread under desert night skies. The rock is viewed respectfully from the horizon only. We watch the colours change at dusk and keep our voices low, the way the rangers taught us.' },
    ],
  },
  {
    id: 'whitsundays', iso: 'AU', name: 'The Reef Beach', tz: 'Australia/Brisbane', region: 'Queensland', lat: -20.28, lon: 148.98,
    landmark: 'reef', game: 'beachflags', scene: 'whitsundays', games: ['beachflags'],
    stories: [
      { title: 'Welcome to the silica', fact: 'White silica beach, turquoise sea, reef, sea turtles, palms and the red and yellow surf lifesaving flags.', lens: 'We swim between the flags, then count turtles from the tower at low tide.' },
    ],
    narration: [
      { id: 'whitsundays-0', kind: 'welcome', title: 'Welcome to the silica', text: 'White silica beach, turquoise sea, reef, sea turtles, palms and the red and yellow surf lifesaving flags. We swim between the flags, then count turtles from the tower at low tide.' },
    ],
  },
  {
    id: 'masada', iso: 'IL', name: 'The Dead Sea Shore', tz: 'Asia/Jerusalem', region: 'Masada', lat: 31.31, lon: 35.35,
    landmark: 'masada', game: 'masada', scene: 'masada', games: ['masada'],
    stories: [
      { title: 'Welcome to the salt shore', fact: 'Salt formations, the turquoise Dead Sea, desert cliffs, date palms, ibex and the Masada plateau.', lens: 'We float with a newspaper, then rinse off and share dates in the shade.' },
    ],
    narration: [
      { id: 'masada-0', kind: 'welcome', title: 'Welcome to the salt shore', text: 'Salt formations, the turquoise Dead Sea, desert cliffs, date palms, ibex and the Masada plateau. We float with a newspaper, then rinse off and share dates in the shade.' },
    ],
  },
  {
    id: 'telaviv', iso: 'IL', name: 'The White City Beach', tz: 'Asia/Jerusalem', region: 'Tel Aviv-Jaffa', lat: 32.07, lon: 34.77,
    landmark: 'whitecity', game: 'telaviv', scene: 'telaviv', games: ['telaviv'],
    stories: [
      { title: 'Welcome to the promenade', fact: 'Bauhaus white buildings, a beach promenade, matkot paddles, the Jaffa port, bougainvillea, ficus trees and bicycles.', lens: 'We rally the matkot ball till our arms ache, then ride home past the ficus trees.' },
    ],
    narration: [
      { id: 'telaviv-0', kind: 'welcome', title: 'Welcome to the promenade', text: 'Bauhaus white buildings, a beach promenade, matkot paddles, the Jaffa port, bougainvillea, ficus trees and bicycles. We rally the matkot ball till our arms ache, then ride home past the ficus trees.' },
    ],
  },
  {
    id: 'galilee', iso: 'IL', name: 'The Lake of Galilee', tz: 'Asia/Jerusalem', region: 'Galilee', lat: 32.82, lon: 35.58,
    landmark: 'galilee', game: 'dagmaluach', scene: 'galilee', games: ['dagmaluach'],
    stories: [
      { title: 'Welcome to the blue lake', fact: 'A blue lake with fishing boats, eucalyptus, banana groves, green hills, olive trees and storks.', lens: 'We wave the boats in at evening, then count storks till the light goes.' },
    ],
    narration: [
      { id: 'galilee-0', kind: 'welcome', title: 'Welcome to the blue lake', text: 'A blue lake with fishing boats, eucalyptus, banana groves, green hills, olive trees and storks. We wave the boats in at evening, then count storks till the light goes.' },
    ],
  },
  {
    id: 'giza', iso: 'EG', name: 'The Pyramid Plateau', tz: 'Africa/Cairo', region: 'Giza', lat: 29.98, lon: 31.13,
    landmark: 'pyramids', game: 'senet', scene: 'giza', games: ['senet'],
    stories: [
      { title: 'Welcome to the plateau', fact: 'Pyramids and the sphinx on the horizon, desert, camels, palms, a green Nile strip and lanterns.', lens: 'We ride out at golden hour, then drink sweet tea while the lanterns are lit.' },
    ],
    narration: [
      { id: 'giza-0', kind: 'welcome', title: 'Welcome to the plateau', text: 'Pyramids and the sphinx on the horizon, desert, camels, palms, a green Nile strip and lanterns. We ride out at golden hour, then drink sweet tea while the lanterns are lit.' },
    ],
  },
  {
    id: 'luxor', iso: 'EG', name: 'The Temple Avenue', tz: 'Africa/Cairo', region: 'Luxor', lat: 25.69, lon: 32.64,
    landmark: 'karnak', game: 'mancalaeg', scene: 'luxor', games: ['mancalaeg'],
    stories: [
      { title: 'Welcome to the avenue', fact: 'A sphinx avenue, carved columns, hot air balloons, feluccas, sugar cane and a mud-brick village.', lens: 'We drift over the fields at dawn, then play our stones in the shade by the river.' },
    ],
    narration: [
      { id: 'luxor-0', kind: 'welcome', title: 'Welcome to the avenue', text: 'A sphinx avenue, carved columns, hot air balloons, feluccas, sugar cane and a mud-brick village. We drift over the fields at dawn, then play our stones in the shade by the river.' },
    ],
  },
  {
    id: 'abusimbel', iso: 'EG', name: 'The Lakeside Temple', tz: 'Africa/Cairo', region: 'Abu Simbel', lat: 22.34, lon: 31.6,
    landmark: 'abusimbel', game: 'abusimbel', scene: 'abusimbel', games: ['abusimbel'],
    stories: [
      { title: 'Welcome to the lake', fact: 'Lake Nasser blue water, sandstone, Nubian painted houses, palms and birds.', lens: 'We paint our doorstep bright, then watch the birds settle over the lake.' },
    ],
    narration: [
      { id: 'abusimbel-0', kind: 'welcome', title: 'Welcome to the lake', text: 'Lake Nasser blue water, sandstone, Nubian painted houses, palms and birds. We paint our doorstep bright, then watch the birds settle over the lake.' },
    ],
  },
  {
    id: 'dubai', iso: 'AE', name: 'The Creek', tz: 'Asia/Dubai', region: 'Dubai', lat: 25.2, lon: 55.27,
    landmark: 'burjkhalifa', game: 'alghommaid', scene: 'dubai', games: ['alghommaid'],
    stories: [
      { title: 'Welcome to the creek', fact: 'Dubai Creek abra boats, wind towers, the souk, palms, dhows and the Burj Khalifa skyline far off.', lens: 'We cross by abra for a coin, then get lost in the souk on purpose.' },
    ],
    narration: [
      { id: 'dubai-0', kind: 'welcome', title: 'Welcome to the creek', text: 'Dubai Creek abra boats, wind towers, the souk, palms, dhows and the Burj Khalifa skyline far off. We cross by abra for a coin, then get lost in the souk on purpose.' },
    ],
  },
  {
    id: 'abudhabi', iso: 'AE', name: 'The Cultural Shore', tz: 'Asia/Dubai', region: 'Abu Dhabi', lat: 24.45, lon: 54.38,
    landmark: 'louvreabudhabi', game: 'abudhabi', scene: 'abudhabi', games: ['abudhabi'],
    stories: [
      { title: 'Welcome to the shore', fact: 'A lattice dome by the sea, mangroves, flamingos, white sand, date palms and falcons.', lens: 'We spot flamingos at low tide, then share dates under the palms.' },
    ],
    narration: [
      { id: 'abudhabi-0', kind: 'welcome', title: 'Welcome to the shore', text: 'A lattice dome by the sea, mangroves, flamingos, white sand, date palms and falcons. We spot flamingos at low tide, then share dates under the palms.' },
    ],
  },
  {
    id: 'liwa', iso: 'AE', name: 'The Great Dunes', tz: 'Asia/Dubai', region: 'Liwa', lat: 23.1, lon: 53.75,
    landmark: 'liwafort', game: 'liwa', scene: 'liwa', games: ['liwa'],
    stories: [
      { title: 'Welcome to the dunes', fact: 'Huge orange dunes, an oasis, date farms, a mud fort, camels, Arabian oryx and a starry dusk.', lens: 'We slide down the tall dune, then count stars from the fort wall.' },
    ],
    narration: [
      { id: 'liwa-0', kind: 'welcome', title: 'Welcome to the dunes', text: 'Huge orange dunes, an oasis, date farms, a mud fort, camels, Arabian oryx and a starry dusk. We slide down the tall dune, then count stars from the fort wall.' },
    ],
  },
  {
    id: 'karelia', iso: 'RU', name: 'The Birch Lake', tz: 'Europe/Moscow', region: 'Karelia', lat: 62.2, lon: 35.2,
    landmark: 'kizhi', game: 'gorodki', scene: 'karelia', games: ['gorodki'],
    stories: [
      { title: 'Summer means the lake', fact: 'Karelia is a land of lakes and pine forests, where summer cottages sit by the water and the nights stay light till late.', lens: 'Summer meant the lake. We swam till our lips turned blue, then warmed up in the sauna and jumped in again.' },
      { title: 'The silver pinecone', fact: 'The old churches of Kizhi island rise from pine logs in tiers of domes roofed with shimmering aspen shingles.', lens: 'We counted the domes from the boat, and our grandmother always said they looked like a pinecone made of silver.' },
      { title: 'Pinching the pies', fact: 'Karelian kalitki are small rye pies, often filled with potato or millet, pinched shut by hand.', lens: 'We helped pinch the edges shut, ours always lopsided, and ate them hot with butter while the grown-ups praised them anyway.' },
    ],
    narration: [
      { id: 'karelia-0', kind: 'welcome', title: 'Welcome to the birch lake', text: 'Birch woods, pine forests and a clear lake under the white northern nights. We row out at midnight and the sky is still light.' },
      { id: 'karelia-1', kind: 'beauty', title: 'Summer means the lake', text: 'Karelia is a land of lakes and pine forests, where summer cottages sit by the water and the nights stay light till late. Summer meant the lake. We swam till our lips turned blue, then warmed up in the sauna and jumped in again.' },
      { id: 'karelia-2', kind: 'history', title: 'The silver pinecone', text: 'The old churches of Kizhi island rise from pine logs in tiers of domes roofed with shimmering aspen shingles. We counted the domes from the boat, and our grandmother always said they looked like a pinecone made of silver.' },
      { id: 'karelia-3', kind: 'people', title: 'Pinching the pies', text: 'Karelian kalitki are small rye pies, often filled with potato or millet, pinched shut by hand. We helped pinch the edges shut, ours always lopsided, and ate them hot with butter while the grown-ups praised them anyway.' },
    ],
  },
  {
    id: 'moscow', iso: 'RU', name: 'The Old Courtyard', tz: 'Europe/Moscow', region: 'Moscow', lat: 55.8, lon: 37.6,
    landmark: 'stbasil', game: 'klassiki', scene: 'moscow', games: ['klassiki'],
    stories: [
      { title: 'Nine chapels in one', fact: 'Saint Basil cathedral joins nine chapels in swirling colours, raised in the 1500s.', lens: 'We counted the domes from the square, and everyone got a different number.' },
      { title: 'Lilac in May', fact: 'Courtyards across the city bloom with lilac for a few short weeks.', lens: 'We buried our faces in the lilac by our building, and came out sneezing and happy.' },
      { title: 'Tea that stays hot', fact: 'A samovar keeps water hot for hours, humming softly on the table.', lens: 'We took turns carrying the teapot round, very carefully, like it was a ceremony.' },
    ],
    narration: [
      { id: 'moscow-0', kind: 'welcome', title: 'Welcome to the courtyard', text: 'A quiet courtyard of lilac and lime trees, with painted domes above the roofs. We swing on the garden swing while the tram rings past.' },
      { id: 'moscow-1', kind: 'history', title: 'Nine chapels in one', text: 'Saint Basil cathedral joins nine chapels in swirling colours, raised in the 1500s. We counted the domes from the square, and everyone got a different number.' },
      { id: 'moscow-2', kind: 'beauty', title: 'Lilac in May', text: 'Courtyards across the city bloom with lilac for a few short weeks. We buried our faces in the lilac by our building, and came out sneezing and happy.' },
      { id: 'moscow-3', kind: 'people', title: 'Tea that stays hot', text: 'A samovar keeps water hot for hours, humming softly on the table. We took turns carrying the teapot round, very carefully, like it was a ceremony.' },
    ],
  },
  {
    id: 'baikal', iso: 'RU', name: 'The Deep Lake', tz: 'Asia/Irkutsk', region: 'Baikal, Siberia', lat: 52.8, lon: 106.5,
    landmark: 'shamanrock', game: 'kazaki', scene: 'baikal', games: ['kazaki'],
    stories: [
      { title: 'The deepest lake', fact: 'Baikal is the deepest lake on earth, holding a fifth of the unfrozen fresh water.', lens: 'We threw stones from the shingle beach, and our grandfather said the bottom was a mile below us.' },
      { title: 'Seals found nowhere else', fact: 'The nerpa seal lives only in this lake, far from any sea.', lens: 'We watched a nerpa sun on the rocks, and it watched us back without moving.' },
      { title: 'Ice that sings', fact: 'In winter the lake freezes in clear turquoise sheets that ring and crack in the cold.', lens: 'We lay on our bellies on the ice and peered down into the green deep below.' },
    ],
    narration: [
      { id: 'baikal-0', kind: 'welcome', title: 'Welcome to the deep lake', text: 'Vast blue water between snowy peaks, log cabins and larch woods on the shore. We walk the shingle beach and watch the seals.' },
      { id: 'baikal-1', kind: 'beauty', title: 'The deepest lake', text: 'Baikal is the deepest lake on earth, holding a fifth of the unfrozen fresh water. We threw stones from the shingle beach, and our grandfather said the bottom was a mile below us.' },
      { id: 'baikal-2', kind: 'beauty', title: 'Seals found nowhere else', text: 'The nerpa seal lives only in this lake, far from any sea. We watched a nerpa sun on the rocks, and it watched us back without moving.' },
      { id: 'baikal-3', kind: 'beauty', title: 'Ice that sings', text: 'In winter the lake freezes in clear turquoise sheets that ring and crack in the cold. We lay on our bellies on the ice and peered down into the green deep below.' },
    ],
  },
];
export const placeById = (id: string) => PLACES.find((p) => p.id === id);
/** Every narration line told at a place. Unknown ids tell nothing. */
export const narrationFor = (id: string): Narration[] => placeById(id)?.narration ?? [];
