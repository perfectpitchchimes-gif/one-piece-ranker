/* One Piece Story Arc Ranker (32 canonical arcs through Egghead, Ch. 1–1125)
   - Detailed bulleted story highlights for all 32 canonical arcs
   - Interactive "Arc Judge" card-by-card spotlight mode with sculpted wax-seal stamps & keyboard shortcuts
   - Persistent per-arc Pros & Cons notebook (preset Oda tags + custom text entries)
   - 4-Era Log Pose Voyage Map with per-sea completion meters & Captain's Favorite Saga medal
   - Drag-and-drop Tier Board, Binary-Insertion Arc Duel, and Pros/Cons-enriched Summary export
*/
(function (global) {
  'use strict';

  const NOTES_KEY = 'op-arc-proscons-v1';

  const QUICK_PROS = Object.freeze([
    'Peak Backstory',
    'All-Time Fights',
    'Huge Lore Bombs',
    'Emotional Climax',
    'Iconic Villain',
    'Crew Bonding',
    'Peak Comedy',
    'Unforgettable Setting'
  ]);

  const QUICK_CONS = Object.freeze([
    'Pacing Drag',
    'Fake-Out Deaths',
    'Too Short',
    'Weak Villain',
    'Setup Heavy',
    'Underused Straw Hats',
    'Recap / Bloated Cast',
    'Rushed Ending'
  ]);

  const ARCS = Object.freeze([
    {
      id: 'romance-dawn', order: 1, name: 'Romance Dawn', saga: 'East Blue', chapters: '1–7', chapterCount: 7, featuredCharId: 0,
      summary: "Luffy receives Shanks's straw hat, sets sail, and recruits Roronoa Zoro at Shells Town.",
      highlights: [
        'Shanks sacrifices his arm to save young Luffy and entrusts him with the Straw Hat.',
        'Luffy inspires Koby to stand up to Alvida and chase his dream of becoming a Marine.',
        'Roronoa Zoro is freed from Captain Axe-Hand Morgan and joins as Luffy’s first mate.'
      ]
    },
    {
      id: 'orange-town', order: 2, name: 'Orange Town', saga: 'East Blue', chapters: '8–21', chapterCount: 14, featuredCharId: 15,
      summary: "Luffy and Zoro team up with Nami to clash with Buggy the Clown and defend Chouchou's town.",
      highlights: [
        'Nami’s first appearance as a cunning pirate-robbing navigator.',
        'Chouchou’s fierce loyalty guarding his late owner’s pet food shop against Mohji and Richie.',
        'Luffy defeats Buggy the Clown, revealing Buggy’s past bond with Shanks.'
      ]
    },
    {
      id: 'syrup-village', order: 3, name: 'Syrup Village', saga: 'East Blue', chapters: '22–41', chapterCount: 20, featuredCharId: 25,
      summary: "The crew meets Usopp, foils Captain Kuro's plot against Kaya, and earns the Going Merry.",
      highlights: [
        'Usopp’s tall tales mask his quiet devotion to cheering up Kaya and defending his village.',
        'Butler Klahadore reveals himself as the ruthless Captain Kuro of the Black Cat Pirates.',
        'Kaya gifts the crew the Going Merry as Usopp officially joins as sniper.'
      ]
    },
    {
      id: 'baratie', order: 4, name: 'Baratie', saga: 'East Blue', chapters: '42–68', chapterCount: 27, featuredCharId: 36,
      summary: 'At the sea restaurant Baratie, Mihawk humbles Zoro, Don Krieg attacks, and Sanji joins the crew.',
      highlights: [
        'Dracule Mihawk slices Don Krieg’s galleon in half and delivers Zoro’s legendary scar and vow.',
        'Zeff and Sanji’s harrowing starvation flashback explains Sanji’s oath to feed anyone hungry.',
        'Luffy shatters Don Krieg’s armor through sheer grit; Sanji bows tearfully and joins as cook.'
      ]
    },
    {
      id: 'arlong-park', order: 5, name: 'Arlong Park', saga: 'East Blue', chapters: '69–95', chapterCount: 27, featuredCharId: 48,
      summary: 'The iconic walk to Arlong Park to free Cocoyasi Village and bring Nami home for good.',
      highlights: [
        'Bell-mère’s tragedy and Nami’s eight-year secret sacrifice to buy back Cocoyasi Village.',
        'Luffy places his Straw Hat on a weeping Nami and leads the iconic four-man Walk to Arlong Park.',
        'Luffy destroys Nami’s cartography room and brings Arlong Park crashing down around Arlong.'
      ]
    },
    {
      id: 'loguetown', order: 6, name: 'Loguetown', saga: 'East Blue', chapters: '96–100', chapterCount: 5, featuredCharId: 58,
      summary: "The town of the beginning and the end: Smoker, Buggy's execution platform, and Dragon's storm.",
      highlights: [
        'Zoro tests his luck against the cursed blade Sandai Kitetsu and meets Tashigi.',
        'Luffy smiles serenely on Gol D. Roger’s execution platform just before lightning strikes.',
        'Captain Smoker corners Luffy until the mysterious Monkey D. Dragon triggers a green gale.'
      ]
    },
    {
      id: 'reverse-mountain', order: 7, name: 'Reverse Mountain', saga: 'Alabasta', chapters: '101–105', chapterCount: 5, featuredCharId: 68,
      summary: 'Entering the Grand Line, meeting Crocus and Laboon, and making a promise to return.',
      highlights: [
        'The Going Merry rides the towering currents up Reverse Mountain into the Grand Line.',
        'Crocus reveals Laboon’s 50-year vigil waiting at Twin Cape for a pirate crew that never returned.',
        'Luffy paints his Jolly Roger on Laboon and swears a rematch once they circle the globe.'
      ]
    },
    {
      id: 'whisky-peak', order: 8, name: 'Whisky Peak', saga: 'Alabasta', chapters: '106–114', chapterCount: 9, featuredCharId: 74,
      summary: "Bounty hunter ambush by Baroque Works, Zoro's 100-man stand, and Vivi's true identity revealed.",
      highlights: [
        'The welcoming banquet town turns out to be a Baroque Works bounty hunter trap.',
        'Zoro single-handedly cuts through 100 Baroque Works agents under the moonlight.',
        'Miss Wednesday is revealed as Princess Nefertari Vivi, and Miss All Sunday (Robin) makes her ominous debut.'
      ]
    },
    {
      id: 'little-garden', order: 9, name: 'Little Garden', saga: 'Alabasta', chapters: '115–129', chapterCount: 15, featuredCharId: 79,
      summary: 'Prehistoric island of the century-long duel between Elbaf giants Dorry and Brogy.',
      highlights: [
        'Elbaf warriors Dorry and Brogy inspire Usopp’s dream of becoming a brave warrior of the sea.',
        'Mr. 3’s wax trap pushes the crew to the brink before Sanji’s slick "Mr. Prince" Den Den Mushi bluff.',
        'Dorry and Brogy unleash Hakoku Sovereignty to blast open a path through the Island Eater.'
      ]
    },
    {
      id: 'drum-island', order: 10, name: 'Drum Island', saga: 'Alabasta', chapters: '130–154', chapterCount: 25, featuredCharId: 87,
      summary: "Luffy climbs Drum Rockies for Nami, Hiriluk's cherry blossoms bloom, and Chopper joins.",
      highlights: [
        'Luffy scales sheer icy cliffs bare-handed carrying both Nami and Sanji to reach Doctor Kureha.',
        'Dr. Hiriluk’s unforgettable speech ("When does a man die?") and Chopper’s heartbreaking past.',
        'Luffy defends Hiriluk’s flag against Wapol, and pink sakura snow fills the winter sky as Chopper sails away.'
      ]
    },
    {
      id: 'alabasta', order: 11, name: 'Alabasta', saga: 'Alabasta', chapters: '155–217', chapterCount: 63, featuredCharId: 92,
      summary: "Desert civil war against Warlord Crocodile, Ace's debut, and the silent X-arm farewell to Vivi.",
      highlights: [
        'Portgas D. Ace’s debut and the first high-stakes clash against a Warlord of the Sea, Sir Crocodile.',
        'Zoro learns to cut steel against Mr. 1; Usopp & Chopper grit out an iconic comeback victory.',
        'Luffy’s blood-soaked final clash with Crocodile, the rain returning to Alubarna, and the raised X-mark farewell.'
      ]
    },
    {
      id: 'jaya', order: 12, name: 'Jaya', saga: 'Sky Island', chapters: '218–236', chapterCount: 19, featuredCharId: 131,
      summary: 'Mock Town, Blackbeard\'s "People\'s dreams never end!", Bellamy\'s one-punch KO, and the Knock Up Stream.',
      highlights: [
        'Luffy and Zoro refuse to fight Bellamy in Mock Town, echoing Shanks’s tavern lesson.',
        'Marshall D. Teach delivers the spine-tingling "People’s dreams never end!" speech in the street.',
        'Luffy drops Bellamy with a single devastating punch and rides the vertical Knock Up Stream into the sky.'
      ]
    },
    {
      id: 'skypiea', order: 13, name: 'Skypiea', saga: 'Sky Island', chapters: '237–302', chapterCount: 66, featuredCharId: 144,
      summary: "Adventure in the clouds, Noland and Kalgara's tragedy, and ringing the Golden Bell against Enel.",
      highlights: [
        'Pure romantic pirate adventure exploring Upper Yard, Dials, and the lost City of Gold, Shandora.',
        'Mont Blanc Noland and Kalgara’s 400-year friendship flashback — one of Oda’s finest tragedies.',
        'Luffy’s rubber immunity shocks "God" Enel and rings the Golden Bell so Cricket hears it below.'
      ]
    },
    {
      id: 'long-ring-long-land', order: 14, name: 'Long Ring Long Land', saga: 'Water 7', chapters: '303–321', chapterCount: 19, featuredCharId: 163,
      summary: 'The Davy Back Fight against the Foxy Pirates, Afro Luffy, and a chilling encounter with Admiral Aokiji.',
      highlights: [
        'Lighthearted pirate-game chaos including Donut Race, Zoro & Sanji’s Groggy Ring team-up, and Afro Luffy.',
        'Introduces the Davy Back Fight tradition from Pirate Island Hachinosu.',
        'Admiral Aokiji arrives and effortlessly freezes Robin and Luffy, shattering the crew’s sense of invincibility.'
      ]
    },
    {
      id: 'water-7', order: 15, name: 'Water 7', saga: 'Water 7', chapters: '322–374', chapterCount: 53, featuredCharId: 189,
      summary: "Shipwright city, the Going Merry's fate, Luffy vs. Usopp, CP9's betrayal, and the Sea Train chase.",
      highlights: [
        'Galley-La’s breathtaking canal metropolis and the heartbreaking verdict that the Going Merry cannot sail on.',
        'Luffy vs. Usopp — the rawest emotional fracture in Straw Hat history.',
        'The jaw-dropping CP9 undercover twist and Sanji’s daring solo infiltration aboard the Puffing Tom Sea Train.'
      ]
    },
    {
      id: 'enies-lobby', order: 16, name: 'Enies Lobby', saga: 'Water 7', chapters: '375–430', chapterCount: 56, featuredCharId: 93,
      summary: '"I want to live!", burning the World Government flag, Gear 2 & 3 vs. Rob Lucci, and Merry\'s farewell.',
      highlights: [
        'Sogeking shoots down the World Government flag as Robin cries "I want to live!" after Ohara’s tragic flashback.',
        'Career-defining power-ups: Luffy’s Gear 2 & Gear 3, Zoro’s Asura, Sanji’s Diable Jambe, and Monster Point.',
        'Luffy vs. Rob Lucci’s relentless climax, followed by the Going Merry’s tear-jerking Viking funeral at sea.'
      ]
    },
    {
      id: 'post-enies-lobby', order: 17, name: 'Post-Enies Lobby', saga: 'Water 7', chapters: '431–441', chapterCount: 11, featuredCharId: 202,
      summary: "Garp's visit, the Thousand Sunny's launch, Franky joining, and Shanks meeting Whitebeard.",
      highlights: [
        'Vice Admiral Garp drops bombshells about Dragon, the Four Emperors, and the New World.',
        'Franky builds the Thousand Sunny and joins; Usopp apologizes in tears to rejoin the crew.',
        'Shanks splits the sky clashing with Whitebeard, while Ace confronts Blackbeard on Banaro Island.'
      ]
    },
    {
      id: 'thriller-bark', order: 18, name: 'Thriller Bark', saga: 'Thriller Bark', chapters: '442–489', chapterCount: 48, featuredCharId: 228,
      summary: 'Gecko Moria\'s ghost ship, Binks\' Sake, Brook joining, and Zoro\'s unforgettable "Nothing happened."',
      highlights: [
        'Spooky slapstick comedy, Nightmare Luffy, and the entire crew uniting to take down Giant Oars.',
        'Brook’s heartbreaking Rumbar Pirates flashback, Binks’ Sake, and his shocking tie to Laboon.',
        'Bartholomew Kuma arrives and Zoro absorbs all of Luffy’s pain, declaring simply: "Nothing happened."'
      ]
    },
    {
      id: 'sabaody-archipelago', order: 19, name: 'Sabaody Archipelago', saga: 'Summit War', chapters: '490–513', chapterCount: 24, featuredCharId: 162,
      summary: 'The Eleven Supernovas, punching a Celestial Dragon, Silvers Rayleigh, and Kuma separating the crew.',
      highlights: [
        'Debut of the Eleven Supernovas (Law, Kid, Bonney, Bege, etc.) and Pirate King’s right-hand Silvers Rayleigh.',
        'Luffy punches Celestial Dragon Saint Charlos straight back into black-and-white manga ink.',
        'Admiral Kizaru, Sentomaru, and Kuma overwhelm the Straw Hats, scattering the entire crew in devastating defeat.'
      ]
    },
    {
      id: 'amazon-lily', order: 20, name: 'Amazon Lily', saga: 'Summit War', chapters: '514–524', chapterCount: 11, featuredCharId: 256,
      summary: "Luffy lands on the Kuja island, wins over Boa Hancock, and learns of Ace's impending execution.",
      highlights: [
        'First look at Haki mastery on an island of warrior women led by Pirate Empress Boa Hancock.',
        'Luffy’s selfless gesture shielding Sandersonia’s slave mark earns Hancock’s lifelong devotion.',
        'Luffy learns Ace is scheduled for execution at Marineford and resolves to break into Impel Down.'
      ]
    },
    {
      id: 'impel-down', order: 21, name: 'Impel Down', saga: 'Summit War', chapters: '525–549', chapterCount: 25, featuredCharId: 281,
      summary: 'Prison break through six levels of hell alongside Buggy, Crocodile, Jinbe, Ivankov, and Bon Clay.',
      highlights: [
        'Luffy descends six brutal prison levels, surviving Warden Magellan’s lethal venom through Ivankov’s miracle.',
        'An outrageous dream-team breakout with Buggy, Mr. 3, Crocodile, Jinbe, and the Revolutionary Newkamas.',
        'Bon Clay’s legendary sacrifice staying behind to open the Gates of Justice so Luffy can reach Ace.'
      ]
    },
    {
      id: 'marineford', order: 22, name: 'Marineford', saga: 'Summit War', chapters: '550–580', chapterCount: 31, featuredCharId: 287,
      summary: "The Summit War: Whitebeard's armada vs. the Marines, Ace's fall, Blackbeard's heist, and Shanks ending the war.",
      highlights: [
        'All-out clash of titans: Whitebeard’s fleet vs. the Three Admirals, Garp, Sengoku, and the Warlords.',
        'Ace’s tragic sacrifice protecting Luffy shatters Luffy’s spirit as Jinbe carries him to safety.',
        'Whitebeard dies standing ("The One Piece is real!"), Blackbeard steals two Devil Fruits, and Shanks halts the war.'
      ]
    },
    {
      id: 'post-war', order: 23, name: 'Post-War', saga: 'Summit War', chapters: '581–597', chapterCount: 17, featuredCharId: 279,
      summary: "Luffy, Ace, and Sabo's childhood flashback, 3D2Y, and the crew's two-year training pledge.",
      highlights: [
        'Jinbe helps a broken Luffy remember what he still has: his crew.',
        'The ASL brothers’ childhood flashback in Goa Kingdom introduces Sabo and the three sake cups.',
        'Luffy rings the Ox Bell sixteen times and broadcasts the secret "3D2Y" training message across the globe.'
      ]
    },
    {
      id: 'return-to-sabaody', order: 24, name: 'Return to Sabaody', saga: 'Fishman Island', chapters: '598–602', chapterCount: 5, featuredCharId: 280,
      summary: 'Two years later, the Straw Hats reunite stronger than ever and dive toward the New World.',
      highlights: [
        'Electric post-timeskip glow-ups and hilarious run-ins with the Fake Straw Hat Crew.',
        'Luffy casually one-shots a Pacifista ("Too slow") while Zoro and Sanji flex their new power.',
        'Rayleigh sheds a proud tear as the reunited crew coats the Sunny and dives 10,000 meters below the sea.'
      ]
    },
    {
      id: 'fish-man-island', order: 25, name: 'Fish-Man Island', saga: 'Fishman Island', chapters: '603–653', chapterCount: 51, featuredCharId: 362,
      summary: "Otohime and Fisher Tiger's history, Poseidon's secret, Hody Jones, and challenging Big Mom.",
      highlights: [
        'Fisher Tiger and Queen Otohime’s poignant dual flashback tackling prejudice and inherited hatred.',
        'Joy Boy’s Poneglyph apology and the reveal that Princess Shirahoshi is the Ancient Weapon Poseidon.',
        'Luffy knocks out 50,000 foes with Conqueror’s Haki, receives Jinbe’s blood transfusion, and challenges Big Mom.'
      ]
    },
    {
      id: 'punk-hazard', order: 26, name: 'Punk Hazard', saga: 'Dressrosa', chapters: '654–699', chapterCount: 46, featuredCharId: 244,
      summary: "Island of fire and ice, Caesar Clown's SMILE factory, and forging the Pirate Alliance with Trafalgar Law.",
      highlights: [
        'Aftermath of Akainu vs. Aokiji’s ten-day duel permanently split the island into fire and ice.',
        'Trafalgar Law slices the entire SAD laboratory mountain in half and forms an alliance to topple Kaidou.',
        'Introduces Kin’emon, Momonosuke, Caesar Clown’s underworld SMILE pipeline, and Kuzan saving Smoker.'
      ]
    },
    {
      id: 'dressrosa', order: 27, name: 'Dressrosa', saga: 'Dressrosa', chapters: '700–801', chapterCount: 102, featuredCharId: 327,
      summary: "Corrida Colosseum, Sabo's return, Corazon's tragedy, Gear 4 vs. Doflamingo, and the Straw Hat Grand Fleet.",
      highlights: [
        'Sabo returns alive to inherit Ace’s Flame-Flame Fruit; Admiral Fujitora shakes up Marine justice.',
        'Trafalgar Law & Corazon’s tear-jerking flashback and Señor Pink’s surprisingly tragic hard-boiled backstory.',
        'God Usopp awakens Observation Haki, Gear 4 Boundman crushes Doflamingo, and 5,600 pirates form the Grand Fleet.'
      ]
    },
    {
      id: 'zou', order: 28, name: 'Zou', saga: 'Four Emperors', chapters: '802–824', chapterCount: 23, featuredCharId: 466,
      summary: '"Raizo is safe!", the Mink Tribe\'s loyalty, Road Poneglyphs revealed, and the Ninja-Pirate-Mink-Samurai Alliance.',
      highlights: [
        'One of One Piece’s greatest plot twists: the Mink Tribe endured torture by Jack yet proudly declare "Raizo is safe!"',
        'Lore explosion: the four red Road Poneglyphs lead to Laugh Tale, and the Kozuki Clan carved them.',
        'Sanji is whisked away to Big Mom’s tea party as the crew splits between Whole Cake Island and Wano.'
      ]
    },
    {
      id: 'whole-cake-island', order: 29, name: 'Whole Cake Island', saga: 'Four Emperors', chapters: '825–902', chapterCount: 78, featuredCharId: 553,
      summary: 'Rescuing Sanji from Germa and Big Mom, Brook stealing the Poneglyph, and Luffy vs. Katakuri.',
      highlights: [
        'Sanji’s heartbreaking Germa 66 childhood and his rain-soaked breakdown: "I want to go back to the Sunny!"',
        'Brook’s legendary MVP run standing up to Big Mom ("Young lady!") and smuggling her Road Poneglyph rubbing.',
        'Luffy vs. Charlotte Katakuri — an all-time duel of mutual respect, Future Sight, and Gear 4 Snakeman.'
      ]
    },
    {
      id: 'levely', order: 30, name: 'Levely / Reverie', saga: 'Four Emperors', chapters: '903–908', chapterCount: 6, featuredCharId: 333,
      summary: 'Kings gather at Mary Geoise, the Revolutionaries infiltrate, and the mysterious Imu takes the Empty Throne.',
      highlights: [
        'Six chapters of pure world-building electricity reuniting Vivi, Shirahoshi, Rebecca, Koby, and Sabo.',
        'Shanks meets privately with the Five Elders; the Revolutionary Commanders infiltrate Mary Geoise.',
        'Chilling reveal of the giant frozen Straw Hat and Imu secretly sitting upon the Empty Throne.'
      ]
    },
    {
      id: 'wano-country', order: 31, name: 'Wano Country', saga: 'Four Emperors', chapters: '909–1057', chapterCount: 149, featuredCharId: 495,
      summary: "Kozuki Oden's legend, the Raid on Onigashima, Gear 5 Awakening, and toppling Kaidou and Big Mom.",
      highlights: [
        'Kozuki Oden’s unforgettable flashback alongside Whitebeard and Gol D. Roger’s voyage to Laugh Tale ("He laughed").',
        'Roof Piece: the Worst Generation vs. Two Emperors; Zoro’s King of Hell, Sanji’s Ifrit Jambe, and Law & Kid vs. Big Mom.',
        'The Drums of Liberation beat as Luffy awakens Gear 5 / Sun God Nika to topple Kaidou and liberate Wano.'
      ]
    },
    {
      id: 'egghead-island', order: 32, name: 'Egghead Island', saga: 'Final Saga', chapters: '1058–1104 (Ep. 1138)', chapterCount: 47, featuredCharId: 1233,
      summary: "Future Island Labophase, Vegapunk's six satellites, the Seraphim, global cutaways, Kuma's heartbreaking past, and Saint Saturn's arrival.",
      highlights: [
        'Dr. Vegapunk’s Future Island, his six Satellites, the Seraphim, and global cutaways (Shanks vs. Kid, Garp on Hachinosu, Cross Guild).',
        'Bartholomew Kuma & Ginny’s devastating life story — culminating in Kuma racing across the sea to save Bonney.',
        'Gear 5 Luffy vs. Rob Lucci and Admiral Kizaru, Saint Saturn’s ominous arrival on Egghead, and Kuma’s unforgettable punch.'
      ]
    },
    /* ---------- CANON MINI-ARCS & MANGA COVER STORY SERIALS (SPOILER-SAFE THROUGH CH. 1104) ---------- */
    {
      id: 'gaimon-island', order: 33, kind: 'mini', badge: 'Mini-Arc', name: 'Island of Rare Animals (Gaimon)', saga: 'East Blue', chapters: '22', chapterCount: 1, featuredCharId: 21,
      summary: 'Between Orange Town and Syrup Village, the crew lands on an island of bizarre creatures and meets Gaimon, a pirate stuck inside a treasure chest.',
      highlights: [
        'Gaimon has guarded five treasure chests atop a cliff for twenty years after getting wedged inside an empty chest.',
        'Luffy climbs up, discovers the chests are empty, and offers Gaimon a place on his crew.',
        'Gaimon declines to stay behind and protect the island’s rare animals, parting as Luffy’s friend.'
      ]
    },
    {
      id: 'buggy-crew-adventure', order: 34, kind: 'mini', badge: 'Cover Story', name: "Buggy's Crew Adventure Chronicles", saga: 'East Blue', chapters: '35–75', chapterCount: 28, featuredCharId: 15,
      summary: 'After Luffy sends Buggy flying, a shrunken Buggy wanders the East Blue, befriends Gaimon, allies with Alvida, and reclaims his crew.',
      highlights: [
        'Buggy washes up on the Island of Rare Animals and shares a drink with Gaimon.',
        'Richie accidentally becomes captain while Mohji and Cabaji duel over leadership of the crew.',
        'Buggy teams up with a Slip-Slip-transformed Alvida and rescues his crew from the Kumate Tribe.'
      ]
    },
    {
      id: 'diary-of-koby-meppo', order: 35, kind: 'mini', badge: 'Cover Story', name: 'Diary of Koby-Meppo', saga: 'East Blue', chapters: '83–119', chapterCount: 30, featuredCharId: 10,
      summary: 'Chore boys Koby and Helmeppo stand up to an escaping Axe-Hand Morgan and earn brutal personal training under Vice Admiral Garp.',
      highlights: [
        'Morgan slashes Vice Admiral Garp in his sleep and takes his own son Helmeppo hostage.',
        'Koby blocks a Marine cannon to save Helmeppo, prompting Garp to recruit both boys to Marine HQ.',
        'Rigorous day-and-night training transforms Koby and Helmeppo from chore boys into true Marines.'
      ]
    },
    {
      id: 'jango-dance-paradise', order: 36, kind: 'mini', badge: 'Cover Story', name: "Jango's Dance Paradise", saga: 'Alabasta', chapters: '126–172', chapterCount: 37, featuredCharId: 28,
      summary: 'Left behind after Syrup Village, hypnotist Jango enters a dance contest, befriends Marine Fullbody, and enlists under Captain Hina.',
      highlights: [
        'Jango and Fullbody bond at Mirrorball Island’s dance competition before realizing they are pirate and Marine.',
        'Together they drive off the Tulip Pirates, and Fullbody takes a demotion to spare Jango from execution.',
        'Both fall head over heels for Captain Hina and join her Marine division.'
      ]
    },
    {
      id: 'hatchan-sea-floor-stroll', order: 37, kind: 'mini', badge: 'Cover Story', name: "Hatchan's Sea-Floor Stroll", saga: 'Alabasta', chapters: '182–228', chapterCount: 40, featuredCharId: 49,
      summary: 'Escaping Marine custody, Hatchan crosses the sea floor, rescues mermaid Camie and Pappag, and opens his floating takoyaki stand.',
      highlights: [
        'Hatchan gives away food and treasure to hungry sea creatures along his underwater journey.',
        'He rescues Camie and Pappag from the Macro Pirates and earns the respect of a starving catfish village.',
        'With Octopako’s rejection behind him, Hatchan launches his dream business: Takoyaki 8.'
      ]
    },
    {
      id: 'wapol-omnivorous-hurrah', order: 38, kind: 'mini', badge: 'Cover Story', name: "Wapol's Omnivorous Hurrah", saga: 'Sky Island', chapters: '236–262', chapterCount: 23, featuredCharId: 84,
      summary: 'Exiled and broke after Drum Island, Wapol eats street junk, invents Wapometal toys, and builds a new kingdom from scratch.',
      highlights: [
        'A homeless Wapol turns garbage into toys for local kids using his Munch-Munch Fruit.',
        'His toys accidentally forge the miraculous shape-memory alloy Wapometal, making him a tycoon.',
        'Wapol marries Miss Universe and is later recognized by the World Government as King of Evil Black Drum.'
      ]
    },
    {
      id: 'ace-blackbeard-search', order: 39, kind: 'mini', badge: 'Cover Story', name: "Ace's Great Blackbeard Search", saga: 'Sky Island', chapters: '272–305', chapterCount: 29, featuredCharId: 279,
      summary: 'Hunting Teach across Paradise, Ace mistakes a lookalike doctor for Blackbeard, helps milkmaid Moda, and infiltrates Marine Base G-2.',
      highlights: [
        'Ace punches Dr. Blackbeard by mistake and gets thrown into a river before Moda rescues him.',
        'Disguised as a Marine officer, Ace sneaks into G-2, eats their cafeteria dry, and steals Blackbeard intel.',
        'Before escaping, Ace delivers Moda’s letter to Vice Admiral Comil and secures milk supplies for her family.'
      ]
    },
    {
      id: 'gedatsu-blue-sea-life', order: 40, kind: 'mini', badge: 'Cover Story', name: "Gedatsu's Accidental Blue-Sea Life", saga: 'Water 7', chapters: '314–348', chapterCount: 32, featuredCharId: 149,
      summary: 'Surviving a 10,000-meter fall from Skypiea, absent-minded former Priest Gedatsu digs a hot-spring resort connected straight to Alabasta.',
      highlights: [
        'Gedatsu teams up with Goro, Kohza’s uncle, to search for hot springs on Ukkari Island.',
        'After befriending the Earth Boss mole and Forest Boss monkey, their tunnel pops out in Alabasta’s Yuba.',
        'King Cobra, Vivi, and Kohza become the first royal guests at Ukkari Hot-Spring Island.'
      ]
    },
    {
      id: 'goldenweek-baroque-works', order: 41, kind: 'mini', badge: 'Cover Story', name: 'Miss Goldenweek’s "Operation: Meet Baroque Works"', saga: 'Water 7', chapters: '359–413', chapterCount: 42, featuredCharId: 82,
      summary: 'Miss Goldenweek, Mr. 5, and Miss Valentine break into a Marine prison to rescue their Baroque Works partners and start a new life.',
      highlights: [
        'Miss Goldenweek uses Colors Trap on Marines and even forces Crocodile to show his dream of being Pirate King.',
        'Crocodile and Mr. 1 refuse to escape and stay behind, while Mr. 2 and Mr. 3 are recaptured and sent to Impel Down.',
        'The freed officer agents reunite with Paula and open the New Spiders Cafe together.'
      ]
    },
    {
      id: 'enel-space-operations', order: 42, kind: 'mini', badge: 'Cover Story', name: "Enel's Great Space Operations", saga: 'Thriller Bark', chapters: '428–474', chapterCount: 38, featuredCharId: 144,
      summary: 'Enel reaches the Moon aboard the Maxim, defeats Space Pirates, recharges ancient Automata, and uncovers the lost origin of the Sky Peoples.',
      highlights: [
        'Enel zaps Spacey and his fellow Automata back to life while casually obliterating the Space Pirates.',
        'Deep beneath the lunar surface lies Bilca, an ancient underground city powered by Enel’s lightning.',
        'Ancient wall murals reveal winged ancestors of Skypieans, Shandians, and Birkans originally flew from the Moon to the Blue Planet.'
      ]
    },
    {
      id: 'cp9-independent-report', order: 43, kind: 'mini', badge: 'Cover Story', name: "CP9's Independent Report", saga: 'Summit War', chapters: '491–528', chapterCount: 33, featuredCharId: 181,
      summary: 'Fleeing Enies Lobby as fugitives, CP9 busks in St. Poplar to pay for Rob Lucci’s medical care, returns home, and vows revenge on Spandam.',
      highlights: [
        'Blueno pulls the unconscious agents out through an Air Door and they walk the sea train tracks to St. Poplar.',
        'Kaku, Jabra, Kumadori, and Kalifa put on street shows and clean streets to pay for Lucci’s hospital bill.',
        'After smashing Captain Very Good’s pursuit squad on their home island, Lucci calls Spandam promising they will return.'
      ]
    },
    {
      id: 'straw-hat-separation', order: 44, kind: 'mini', badge: 'Cover Story', name: "Straw Hat's Separation Serial", saga: 'Summit War', chapters: '543–560', chapterCount: 16, featuredCharId: 217,
      summary: 'Tracks each scattered Straw Hat across the globe after Bartholomew Kuma sends them flying from Sabaody Archipelago.',
      highlights: [
        'Sanji flees Kamabakka Kingdom, Robin endures Tequila Wolf before Revolutionary liberation, and Franky lands in Karakuri’s winter lab.',
        'Usopp battles giant insects on the Boin Archipelago, Chopper mediates on Torino Kingdom, and Nami studies weather on Weatheria.',
        'Brook is worshipped as Satan on Namakura Island while Zoro recovers with Perona on Mihawk’s Kuraigana Island.'
      ]
    },
    {
      id: 'chapter-zero-strong-world', order: 45, kind: 'mini', badge: 'Canon Special', name: 'Chapter 0: Strong World (20 Years Ago)', saga: 'Summit War', chapters: '0', chapterCount: 1, featuredCharId: 161,
      summary: 'Oda’s canonical historical prologue chronicling the Edd War, Roger’s execution era, and Golden Lion Shiki’s breakout from Impel Down.',
      highlights: [
        'Gol D. Roger refuses Shiki’s alliance at the Edd War, where a sudden freak storm sinks half of Shiki’s armada.',
        'Enraged by Roger’s capture, Shiki raids Marineford solo and fights both Garp and Sengoku, leveling half the base.',
        'Shiki severs his own legs to become the first prisoner in history to escape Impel Down, glimpsing young Shanks, Mihawk, Crocodile, and Dragon.'
      ]
    },
    {
      id: 'decks-of-the-world', order: 46, kind: 'mini', badge: 'Cover Story', name: 'From the Decks of the World', saga: 'Fishman Island', chapters: '613–668', chapterCount: 48, featuredCharId: 6,
      summary: 'Two years after the Summit War, every friend and rival from Foosha Village to Twin Cape reacts to news of the Straw Hats’ return.',
      highlights: [
        'Makino cradles a baby in Foosha Village; Kaya studies medicine; Zeff and the Baratie expand with sister ships.',
        'Vivi, Dalton, Gan Fall, Iceburg, and Galley-La celebrate the news while Crocus shares a drink with a mysterious cloaked visitor.',
        'Reveals Ace and Whitebeard’s graves in the New World with three sake cups resting at Ace’s stone.'
      ]
    },
    {
      id: 'caribou-new-world', order: 47, kind: 'mini', badge: 'Cover Story', name: "Caribou's Kehihihihi in the New World", saga: 'Dressrosa', chapters: '674–731', chapterCount: 46, featuredCharId: 345,
      summary: 'Washed up on one of Kaidou’s winter islands, Caribou is mistaken for revolutionary Gaburu, wrecks a weapons factory, and is captured by X Drake.',
      highlights: [
        'An elderly woman nurses Caribou back to health believing he is her late rebel grandson, Gaburu.',
        'Caribou unintentionally leads a workers’ uprising and swallows Iron Boy Scotch’s weapons factory whole.',
        'X Drake arrives in his Allosaurus form, defeats Caribou, and hauls him straight toward Wano.'
      ]
    },
    {
      id: 'jinbe-solo-journey', order: 48, kind: 'mini', badge: 'Cover Story', name: 'Solo Journey of Jinbe, Knight of the Sea', saga: 'Dressrosa', chapters: '751–785', chapterCount: 28, featuredCharId: 280,
      summary: 'Sailing back toward Luffy, Jinbe helps a lost Sea Kitten, confronts Wadatsumi over sunken ruins, and recovers a Poneglyph.',
      highlights: [
        'Jinbe tracks down the culprit throwing ruined buildings onto a coastal town — a remorseful Wadatsumi.',
        'Jinbe scolds Wadatsumi, returns the ruins to the Sea Beasts, and recruits Wadatsumi as a traveling companion.',
        'Among the sunken ruins, Jinbe uncovers a Poneglyph and carries it with him toward Whole Cake Island.'
      ]
    },
    {
      id: 'decks-500-million-man', order: 49, kind: 'mini', badge: 'Cover Story', name: 'From the Decks of the World: The 500,000,000 Man Arc', saga: 'Four Emperors', chapters: '805–838', chapterCount: 25, featuredCharId: 1,
      summary: 'Across the Four Seas and Grand Line, allies react to the Straw Hats’ skyrocketing post-Dressrosa bounties — including God Usopp and Sanji’s "Only Alive" poster.',
      highlights: [
        'Foosha Village, Syrup Village, Cocoyasi Village, and Baratie toast the crew’s massive new bounties.',
        'Boa Hancock drapes an enormous Luffy poster across Amazon Lily while Dressrosa unveils statues of Luffy, Usopp, and Kyros.',
        'Shanks reads the newspaper smiling at a wedding on a ruined island.'
      ]
    },
    {
      id: 'straw-hat-grand-fleet', order: 50, kind: 'mini', badge: 'Cover Story', name: 'The Stories of the Self-Proclaimed Straw Hat Grand Fleet', saga: 'Four Emperors', chapters: '864–919', chapterCount: 45, featuredCharId: 420,
      summary: 'Checks in on all seven Grand Fleet captains after Dressrosa as they make waves across the New World in Luffy’s name.',
      highlights: [
        'Bartolomeo peddles Straw Hat merch on an island under Shanks’s protection and brazenly burns the Red-Hair flag.',
        'Cavendish boasts of his past, Sai breaks off his arranged marriage for Baby 5, and Ideo ends a thousand-year war.',
        'Leo guards King Riku to the Levely, Hajrudin leaves Buggy’s Delivery with the New Giant Warrior Pirates, and Orlumbus quits the Standing Kingdom.'
      ]
    },
    {
      id: 'bege-oh-my-family', order: 51, kind: 'mini', badge: 'Cover Story', name: '"Gang" Bege\'s Oh My Family', saga: 'Four Emperors', chapters: '948–994', chapterCount: 37, featuredCharId: 247,
      summary: 'After escaping Whole Cake Island, Capone Bege and Chiffon sail to Dressrosa to reunite Chiffon with Lola and discover Pound survived.',
      highlights: [
        'The Fire Tank Pirates liberate Dressrosa from the Germ Pirates and rescue Lola from Marines.',
        'Lola marries Gotti while Pound washes ashore and finally proves to both twin daughters that he is their father.',
        'The reunited family sails away safely from the Marines aboard the Nostra Castello.'
      ]
    },
    {
      id: 'germa-66-excursion', order: 52, kind: 'mini', badge: 'Cover Story', name: "Germa 66's Ahh... An Emotionless Excursion", saga: 'Final Saga', chapters: '1035–1078', chapterCount: 34, featuredCharId: 531,
      summary: 'Germa 66 raids Whole Cake Island to free Niji and Yonji, crossing paths with Caesar Clown and Blackbeard’s invasion of Totto Land.',
      highlights: [
        'Ichiji and Reiju storm Chocolat Town, clash with Oven and Katakuri, and break Niji and Yonji out of Mont-d’Or’s book.',
        'Kuzan and Van Augur freeze Cracker, invade Totto Land, and abduct Charlotte Pudding.',
        'Caesar Clown escapes with Germa, triggering a flashback to MADS and a new alliance with Judge: NEO MADS.'
      ]
    }
  ]);

  const MAIN_ARCS = Object.freeze(ARCS.filter(a => a.kind !== 'mini'));
  const MINI_ARCS = Object.freeze(ARCS.filter(a => a.kind === 'mini'));
  const ARC_BY_ID = Object.fromEntries(ARCS.map(a => [a.id, a]));
  const ARC_IDS = new Set(ARCS.map(a => a.id));
  const TIERS = ['S', 'A', 'B', 'C', 'D', 'F', '?'];
  const COMPARE_TIERS = ['S', 'A', 'B', 'C', 'D', 'F'];

  function loadArcNotes() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(NOTES_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveArcNotes(notes) {
    try {
      if (global.localStorage) global.localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch {}
  }

  function validate(rawAssignments, rawOrders) {
    const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    const arcAssignments = {};
    if (rawAssignments !== undefined) {
      if (!isObj(rawAssignments)) throw new Error('Invalid arc assignments.');
      for (const [id, tier] of Object.entries(rawAssignments)) {
        if (!ARC_IDS.has(id) || !TIERS.includes(tier)) throw new Error('An arc assignment contains an unknown arc or tier.');
        arcAssignments[id] = tier;
      }
    }
    const arcTierOrders = {};
    if (rawOrders !== undefined) {
      if (!isObj(rawOrders)) throw new Error('Invalid arc tier ordering.');
      for (const [tier, arr] of Object.entries(rawOrders)) {
        if (!TIERS.includes(tier)) throw new Error('Unknown tier in arc ordering.');
        if (!Array.isArray(arr) || arr.some(id => !ARC_IDS.has(id)) || new Set(arr).size !== arr.length) {
          throw new Error('Invalid or duplicate arc IDs in arc ordering.');
        }
        arcTierOrders[tier] = arr.filter(id => arcAssignments[id] === tier);
      }
    }
    return { arcAssignments, arcTierOrders };
  }

  function getOrderedArcsInTier(assignments, tierOrders, tier) {
    const inTier = ARCS.filter(a => assignments[a.id] === tier);
    const byId = new Map(inTier.map(a => [a.id, a]));
    const order = (tierOrders && tierOrders[tier]) || [];
    const out = [];
    const seen = new Set();
    for (const id of order) {
      if (byId.has(id) && !seen.has(id)) {
        out.push(byId.get(id));
        seen.add(id);
      }
    }
    for (const a of inTier) {
      if (!seen.has(a.id)) {
        out.push(a);
        seen.add(a.id);
      }
    }
    return out;
  }

  function moveArc(assignments, tierOrders, arcId, targetTier, beforeId) {
    const prevTier = assignments[arcId] || null;
    const nextAssignments = { ...assignments };
    if (targetTier === null) delete nextAssignments[arcId];
    else nextAssignments[arcId] = targetTier;

    const nextOrders = { ...tierOrders };
    if (prevTier && Array.isArray(nextOrders[prevTier])) {
      nextOrders[prevTier] = nextOrders[prevTier].filter(id => id !== arcId);
    }
    if (targetTier !== null && targetTier !== '?') {
      const current = getOrderedArcsInTier(nextAssignments, nextOrders, targetTier)
        .map(a => a.id)
        .filter(id => id !== arcId);
      if (beforeId && current.includes(beforeId)) {
        current.splice(current.indexOf(beforeId), 0, arcId);
      } else {
        current.push(arcId);
      }
      nextOrders[targetTier] = current;
    }
    return { arcAssignments: nextAssignments, arcTierOrders: nextOrders };
  }

  /* ---------- Reusable Pros & Cons Editor Component ---------- */
  function ProsConsEditor({ arcId, note, onAddItem, onRemoveItem, compact = false }) {
    const React = global.React;
    const e = React.createElement;
    const { useState } = React;
    const [proInput, setProInput] = useState('');
    const [conInput, setConInput] = useState('');

    const pros = (note && Array.isArray(note.pros)) ? note.pros : [];
    const cons = (note && Array.isArray(note.cons)) ? note.cons : [];

    const submitPro = ev => {
      ev.preventDefault();
      const val = proInput.trim();
      if (!val) return;
      onAddItem(arcId, 'pros', val);
      setProInput('');
    };

    const submitCon = ev => {
      ev.preventDefault();
      const val = conInput.trim();
      if (!val) return;
      onAddItem(arcId, 'cons', val);
      setConInput('');
    };

    return e('div', { className: 'gl-proscons' + (compact ? ' is-compact' : '') },
      e('div', { className: 'gl-proscons-col is-pro' },
        e('div', { className: 'gl-proscons-title' }, `＋ Pros (${pros.length})`),
        pros.length > 0 && e('ul', { className: 'gl-proscons-list' },
          pros.map((text, idx) => e('li', { key: idx },
            e('span', null, text),
            e('button', {
              type: 'button',
              className: 'gl-proscons-del',
              'aria-label': `Remove pro: ${text}`,
              onClick: () => onRemoveItem(arcId, 'pros', idx)
            }, '×')
          ))
        ),
        e('form', { className: 'gl-proscons-form', onSubmit: submitPro },
          e('input', {
            type: 'text',
            maxLength: 140,
            placeholder: 'Add a pro (e.g. peak backstory)…',
            'aria-label': 'Add arc pro',
            value: proInput,
            onChange: ev => setProInput(ev.target.value)
          }),
          e('button', { type: 'submit', disabled: !proInput.trim() }, 'Add')
        ),
        !compact && e('div', { className: 'gl-quick-chips', 'aria-label': 'Quick pro tags' },
          QUICK_PROS.filter(tag => !pros.includes(tag)).slice(0, 6).map(tag =>
            e('button', {
              key: tag,
              type: 'button',
              className: 'gl-quick-chip is-pro',
              onClick: () => onAddItem(arcId, 'pros', tag)
            }, `+ ${tag}`)
          )
        )
      ),

      e('div', { className: 'gl-proscons-col is-con' },
        e('div', { className: 'gl-proscons-title' }, `－ Cons (${cons.length})`),
        cons.length > 0 && e('ul', { className: 'gl-proscons-list' },
          cons.map((text, idx) => e('li', { key: idx },
            e('span', null, text),
            e('button', {
              type: 'button',
              className: 'gl-proscons-del',
              'aria-label': `Remove con: ${text}`,
              onClick: () => onRemoveItem(arcId, 'cons', idx)
            }, '×')
          ))
        ),
        e('form', { className: 'gl-proscons-form', onSubmit: submitCon },
          e('input', {
            type: 'text',
            maxLength: 140,
            placeholder: 'Add a con (e.g. pacing drag)…',
            'aria-label': 'Add arc con',
            value: conInput,
            onChange: ev => setConInput(ev.target.value)
          }),
          e('button', { type: 'submit', disabled: !conInput.trim() }, 'Add')
        ),
        !compact && e('div', { className: 'gl-quick-chips', 'aria-label': 'Quick con tags' },
          QUICK_CONS.filter(tag => !cons.includes(tag)).slice(0, 6).map(tag =>
            e('button', {
              key: tag,
              type: 'button',
              className: 'gl-quick-chip is-con',
              onClick: () => onAddItem(arcId, 'cons', tag)
            }, `+ ${tag}`)
          )
        )
      )
    );
  }

  function ArcRankerView({ arcAssignments, arcTierOrders, onChangeArcs, charactersById, tierInfo, sagaColors, PortraitComponent }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useMemo, useEffect, useCallback } = React;

    const rankedCount = Object.keys(arcAssignments).length;
    const [subView, setSubView] = useState(() => (rankedCount < ARCS.length ? 'judge' : 'board'));
    const [arcScope, setArcScope] = useState('all'); // 'all' | 'main' | 'mini'
    const [sagaFilter, setSagaFilter] = useState('All');
    const [dragId, setDragId] = useState(null);
    const [dragOverTier, setDragOverTier] = useState(null);
    const [dragOverArcId, setDragOverArcId] = useState(null);
    const [editingArc, setEditingArc] = useState(null);
    const [copyNotice, setCopyNotice] = useState('');
    const [duelState, setDuelState] = useState(null);

    // Pros & Cons persistent notebook
    const [arcNotes, setArcNotes] = useState(() => loadArcNotes());
    const [openNotesArcId, setOpenNotesArcId] = useState(null);

    // Arc Judge spotlight queue state
    const [judgeCursor, setJudgeCursor] = useState(0);
    const [skippedArcIds, setSkippedArcIds] = useState(() => new Set());
    const [verdictFlash, setVerdictFlash] = useState(null);

    const scopedArcs = useMemo(() => {
      if (arcScope === 'main') return MAIN_ARCS;
      if (arcScope === 'mini') return MINI_ARCS;
      return ARCS;
    }, [arcScope]);
    const scopedRankedCount = useMemo(
      () => scopedArcs.filter(a => Boolean(arcAssignments[a.id])).length,
      [scopedArcs, arcAssignments]
    );

    const addArcNoteItem = useCallback((arcId, kind, rawText) => {
      const text = String(rawText || '').trim().slice(0, 140);
      if (!text) return;
      setArcNotes(prev => {
        const cur = prev[arcId] || { pros: [], cons: [] };
        const arr = Array.isArray(cur[kind]) ? cur[kind] : [];
        if (arr.includes(text) || arr.length >= 12) return prev;
        const next = { ...prev, [arcId]: { ...cur, [kind]: [...arr, text] } };
        saveArcNotes(next);
        return next;
      });
    }, []);

    const removeArcNoteItem = useCallback((arcId, kind, idx) => {
      setArcNotes(prev => {
        const cur = prev[arcId];
        if (!cur || !Array.isArray(cur[kind])) return prev;
        const nextArr = cur[kind].filter((_, i) => i !== idx);
        const next = { ...prev, [arcId]: { ...cur, [kind]: nextArr } };
        saveArcNotes(next);
        return next;
      });
    }, []);

    const sagas = useMemo(() => ['All', ...new Set(ARCS.map(a => a.saga))], []);
    const unrankedArcs = useMemo(
      () => scopedArcs.filter(a => !arcAssignments[a.id] && (sagaFilter === 'All' || a.saga === sagaFilter)),
      [scopedArcs, arcAssignments, sagaFilter]
    );

    const judgeQueue = useMemo(() => {
      const pending = scopedArcs.filter(a => !arcAssignments[a.id] && !skippedArcIds.has(a.id));
      if (pending.length > 0) return pending;
      return scopedArcs.filter(a => !arcAssignments[a.id]);
    }, [scopedArcs, arcAssignments, skippedArcIds]);

    const currentJudgeArc = judgeQueue.length > 0 ? judgeQueue[judgeCursor % judgeQueue.length] : null;

    const getSagaBg = saga => {
      const raw = sagaColors && sagaColors[saga];
      return Array.isArray(raw) ? raw[1] : (raw || '#26535f');
    };

    const handleMove = useCallback((arcId, targetTier, beforeId = null) => {
      const next = moveArc(arcAssignments, arcTierOrders, arcId, targetTier, beforeId);
      onChangeArcs(next.arcAssignments, next.arcTierOrders);
    }, [arcAssignments, arcTierOrders, onChangeArcs]);

    const gradeJudgeArc = useCallback((arc, tier) => {
      if (!arc) return;
      handleMove(arc.id, tier, null);
      setVerdictFlash({ arcName: arc.name, tier, at: Date.now() });
      if (tier === 'S') global.GrandLineUI?.audio?.playClashImpact?.();
      else global.GrandLineUI?.audio?.playPageFlip?.();
      setTimeout(() => {
        setVerdictFlash(cur => (cur && Date.now() - cur.at >= 950 ? null : cur));
      }, 1000);
    }, [handleMove]);

    // Keyboard shortcuts in Arc Judge mode
    useEffect(() => {
      if (subView !== 'judge' || !currentJudgeArc || editingArc) return;
      const onKey = ev => {
        if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey) return;
        if (ev.target && ev.target.closest && ev.target.closest('input,select,textarea,button')) return;
        const k = ev.key.toUpperCase();
        if (['S', 'A', 'B', 'C', 'D', 'F'].includes(k)) {
          ev.preventDefault();
          gradeJudgeArc(currentJudgeArc, k);
        } else if (ev.key === '?') {
          ev.preventDefault();
          gradeJudgeArc(currentJudgeArc, '?');
        } else if (ev.key === 'ArrowRight' || ev.key === ' ') {
          ev.preventDefault();
          setSkippedArcIds(prev => new Set(prev).add(currentJudgeArc.id));
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [subView, currentJudgeArc, editingArc, gradeJudgeArc]);

    const startDuel = tier => {
      const inTier = ARCS.filter(a => arcAssignments[a.id] === tier);
      if (inTier.length < 2) return;
      const placed = (arcTierOrders[tier] || []).filter(id => arcAssignments[id] === tier);
      let seedPlaced = placed.length > 0 ? placed : [inTier[0].id];
      let pending = inTier.map(a => a.id).filter(id => !seedPlaced.includes(id));
      if (pending.length === 0) {
        seedPlaced = [inTier[0].id];
        pending = inTier.slice(1).map(a => a.id);
      }
      onChangeArcs(arcAssignments, { ...arcTierOrders, [tier]: seedPlaced });
      setDuelState({
        tier,
        placed: seedPlaced,
        pending,
        candidateId: pending[0],
        low: 0,
        high: seedPlaced.length - 1,
        mid: Math.floor((seedPlaced.length - 1) / 2)
      });
    };

    const pickWinner = useCallback(winner => {
      if (!duelState) return;
      const { tier, placed, pending, candidateId, low, high, mid } = duelState;
      const nextLow = winner === 'candidate' ? low : mid + 1;
      const nextHigh = winner === 'candidate' ? mid - 1 : high;
      if (nextLow > nextHigh) {
        const nextPlaced = [...placed];
        nextPlaced.splice(nextLow, 0, candidateId);
        const nextPending = pending.slice(1);
        onChangeArcs(arcAssignments, { ...arcTierOrders, [tier]: nextPlaced });
        if (nextPending.length === 0) {
          setDuelState(null);
        } else {
          setDuelState({
            tier,
            placed: nextPlaced,
            pending: nextPending,
            candidateId: nextPending[0],
            low: 0,
            high: nextPlaced.length - 1,
            mid: Math.floor((nextPlaced.length - 1) / 2)
          });
        }
      } else {
        setDuelState({ ...duelState, low: nextLow, high: nextHigh, mid: Math.floor((nextLow + nextHigh) / 2) });
      }
    }, [duelState, arcAssignments, arcTierOrders, onChangeArcs]);

    useEffect(() => {
      if (subView !== 'duel' || !duelState) return;
      const onKey = ev => {
        if (ev.target && ev.target.closest && ev.target.closest('input,select,textarea,button')) return;
        if (ev.key === 'ArrowLeft' || ev.key === '1') { ev.preventDefault(); pickWinner('placed'); }
        else if (ev.key === 'ArrowRight' || ev.key === '2') { ev.preventDefault(); pickWinner('candidate'); }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, [subView, duelState, pickWinner]);

    const summaryText = useMemo(() => {
      const lines = [`One Piece Story Arc Ranking (${rankedCount}/${ARCS.length} ranked · Ep. 1138 / Ch. 1104)`, ''];
      for (const t of COMPARE_TIERS) {
        const items = getOrderedArcsInTier(arcAssignments, arcTierOrders, t);
        if (!items.length) continue;
        lines.push(`[${t} Tier — ${(tierInfo[t] && tierInfo[t].label) || t}]`);
        items.forEach((a, i) => {
          lines.push(`  ${i + 1}. ${a.name} (Ch. ${a.chapters})`);
          const note = arcNotes[a.id];
          if (note?.pros?.length) lines.push(`     + Pros: ${note.pros.join('; ')}`);
          if (note?.cons?.length) lines.push(`     - Cons: ${note.cons.join('; ')}`);
        });
        lines.push('');
      }
      return lines.join('\n').trim();
    }, [arcAssignments, arcTierOrders, arcNotes, rankedCount, tierInfo]);

    const renderHighlights = arc => {
      const bullets = Array.isArray(arc.highlights) ? arc.highlights : [];
      if (!bullets.length) return e('p', { style: { margin: 0, fontFamily: 'var(--gl-serif)', fontSize: 15 } }, arc.summary);
      return e('ul', { className: 'gl-arc-bullets' },
        bullets.map((line, i) => e('li', { key: i }, line))
      );
    };

    const renderNoteBadge = arcId => {
      const n = arcNotes[arcId];
      const pCount = n?.pros?.length || 0;
      const cCount = n?.cons?.length || 0;
      if (!pCount && !cCount) return null;
      return e('span', { className: 'gl-note-count-pill' },
        pCount > 0 && e('span', { className: 'is-pro' }, `+${pCount}`),
        pCount > 0 && cCount > 0 && ' · ',
        cCount > 0 && e('span', { className: 'is-con' }, `−${cCount}`)
      );
    };

    const renderKindBadge = arc => {
      if (arc.kind !== 'mini') return null;
      return e('span', {
        className: 'opx-mini-badge',
        style: {
          display: 'inline-block',
          padding: '2px 7px',
          borderRadius: 3,
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: '0.07em',
          textTransform: 'uppercase',
          background: '#6e4e1f',
          color: '#fff4d6',
          border: '1px solid rgba(255, 232, 175, 0.35)'
        }
      }, arc.badge || 'Mini-Arc');
    };

    const renderScopeBar = () => e('div', {
      className: 'gl-arc-scope-bar',
      role: 'group',
      'aria-label': 'Filter main arcs and canon mini-arcs',
      style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14, alignItems: 'center' }
    },
      [
        ['all', `All Canon (${ARCS.length})`],
        ['main', `Main Arcs (${MAIN_ARCS.length})`],
        ['mini', `Mini-Arcs & Cover Stories (${MINI_ARCS.length})`]
      ].map(([val, label]) => e('button', {
        key: val,
        type: 'button',
        'aria-pressed': arcScope === val,
        onClick: () => { setArcScope(val); setJudgeCursor(0); },
        style: {
          minHeight: 32,
          padding: '4px 11px',
          borderRadius: 99,
          fontSize: 12,
          fontWeight: 600,
          border: '1px solid var(--gl-rule, rgba(145,114,64,0.45))',
          background: arcScope === val ? '#b34636' : 'transparent',
          color: arcScope === val ? '#fff5de' : 'inherit'
        }
      }, label))
    );

    return e('section', { className: 'opx-workspace opx-workspace--arcs', 'aria-label': 'Story Arc Ranker' },
      e('header', { className: 'opx-header' },
        e('div', null,
          e('div', { className: 'opx-folio-kicker' }, 'LOG POSE VOYAGE CHART · EP. 1138 / CH. 1104'),
          e('h2', null, 'Story Arcs'),
          e('p', { className: 'opx-sub' }, `Grade all ${MAIN_ARCS.length} canonical story arcs plus ${MINI_ARCS.length} canon mini-arcs & cover stories through Egghead Island, log your Pros & Cons, and chart your Grand Line voyage. ${rankedCount}/${ARCS.length} charted.`)
        ),
        e('div', { className: 'opx-tabs', role: 'tablist', 'aria-label': 'Arc ranker views' },
          [['judge', 'Arc Judge'], ['board', 'Tier Board'], ['map', 'Voyage Map'], ['duel', 'Arc Duel'], ['share', 'Summary']].map(([k, lbl]) =>
            e('button', {
              key: k,
              type: 'button',
              role: 'tab',
              'aria-selected': subView === k,
              onClick: () => { if (k !== 'duel') setDuelState(null); setSubView(k); }
            }, lbl)
          )
        )
      ),

      (subView === 'judge' || subView === 'board' || subView === 'map') && renderScopeBar(),

      /* ---------- 1. INTERACTIVE ARC JUDGE SPOTLIGHT MODE ---------- */
      subView === 'judge' && e('div', { className: 'gl-arc-judge' },
        e('div', { className: 'gl-arc-judge-progress' },
          e('div', { className: 'gl-arc-judge-progress-copy' },
            e('strong', null, `${scopedRankedCount} / ${scopedArcs.length} ${arcScope === 'mini' ? 'Mini-Arcs & Cover Stories' : arcScope === 'main' ? 'Main Story Arcs' : 'Story Arcs & Mini-Arcs'} Judged`),
            e('span', null, currentJudgeArc ? `Up next: #${currentJudgeArc.order} ${currentJudgeArc.name}` : 'Every arc in this filter is charted!')
          ),
          e('div', { className: 'gl-sea-meter-bar' },
            e('span', { style: { width: `${Math.round((scopedRankedCount / Math.max(1, scopedArcs.length)) * 100)}%` } })
          )
        ),

        verdictFlash && e('div', {
          key: verdictFlash.at,
          className: 'gl-arc-verdict-toast' + (verdictFlash.tier === 'S' ? ' is-emperor' : ''),
          role: 'status'
        }, `Stamped ${verdictFlash.arcName} → ${verdictFlash.tier === '?' ? 'Don’t Care' : `Tier ${verdictFlash.tier}`}!`),

        !currentJudgeArc
          ? e('div', { className: 'opx-card', style: { textAlign: 'center', padding: 32 } },
              e('h3', { style: { fontFamily: 'var(--gl-display)', fontSize: 34, margin: '0 0 8px' } }, `All ${scopedArcs.length} ${arcScope === 'mini' ? 'Mini-Arcs' : arcScope === 'main' ? 'Main Arcs' : 'Canonical Arcs & Mini-Arcs'} Charted!`),
              e('p', { style: { margin: '0 0 18px', fontSize: 16 } }, 'Your Log Pose has charted every arc in this filter. Refine head-to-head standings in Arc Duel or share your Pros & Cons Summary!'),
              e('div', { style: { display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' } },
                e('button', { type: 'button', className: 'opx-comm-btn', onClick: () => setSubView('board') }, 'Open Tier Board'),
                e('button', { type: 'button', className: 'opx-comm-btn', onClick: () => setSubView('duel') }, 'Start Arc Duel'),
                e('button', { type: 'button', className: 'opx-comm-btn', onClick: () => setSubView('map') }, 'View Voyage Map')
              )
            )
          : (() => {
              const arc = currentJudgeArc;
              const fc = charactersById[arc.featuredCharId];
              const maxCh = 149;
              return e('article', { key: arc.id, className: 'gl-arc-spotlight' },
                e('div', { className: 'gl-arc-spotlight-hero' },
                  e('div', { className: 'gl-arc-spotlight-art', 'data-poster-frame': true },
                    fc && e(PortraitComponent, { char: fc, size: 210, rounded: 6 })
                  ),
                  e('div', { className: 'gl-arc-spotlight-info' },
                    e('div', { className: 'gl-arc-spotlight-badges' },
                      e('span', { className: 'opx-route-order' }, arc.kind === 'mini' ? `MINI-ARC #${arc.order - MAIN_ARCS.length}` : `ARC #${arc.order} OF ${MAIN_ARCS.length}`),
                      renderKindBadge(arc),
                      e('span', { className: 'opx-pill', style: { background: getSagaBg(arc.saga) } }, `${arc.saga} Saga`),
                      e('span', { className: 'gl-fact-chip' }, arc.badge === 'Cover Story' ? `Covers Ch. ${arc.chapters} · ${arc.chapterCount} parts` : `Ch. ${arc.chapters} · ${arc.chapterCount} ch.`)
                    ),
                    e('h3', { className: 'gl-arc-spotlight-title' }, arc.name),
                    e('p', { className: 'gl-arc-spotlight-lead' }, arc.summary),
                    e('div', { className: 'opx-chapter-bar', title: `${arc.chapterCount} chapters (relative to Wano’s 149)` },
                      e('span', { style: { width: `${Math.max(8, Math.round((arc.chapterCount / maxCh) * 100))}%` } })
                    ),
                    e('div', { className: 'gl-arc-highlights-box' },
                      e('strong', { className: 'gl-arc-highlights-label' }, 'KEY STORY HIGHLIGHTS'),
                      renderHighlights(arc)
                    )
                  )
                ),

                e('div', { className: 'gl-arc-judge-verdict' },
                  e('div', { className: 'gl-arc-verdict-head' },
                    e('strong', null, 'STAMP YOUR VERDICT'),
                    e('small', null, 'Keys: S A B C D F · ? = Don’t care · Space / → = Skip')
                  ),
                  e('div', { className: 'gl-arc-stamp-grid' },
                    COMPARE_TIERS.map(t => e('button', {
                      key: t,
                      type: 'button',
                      className: `verdict-stamp verdict-${t}`,
                      title: `${t} — ${(tierInfo[t] && tierInfo[t].label) || t}`,
                      onClick: () => gradeJudgeArc(arc, t)
                    },
                      e('span', { className: 'gl-arc-stamp-letter' }, t),
                      e('small', { className: 'gl-arc-stamp-sub' }, (tierInfo[t] && tierInfo[t].label) || '')
                    ))
                  ),
                  e('div', { className: 'gl-arc-verdict-secondary' },
                    e('button', {
                      type: 'button',
                      onClick: () => {
                        setSkippedArcIds(prev => new Set(prev).add(arc.id));
                        setJudgeCursor(c => c + 1);
                      }
                    }, 'Skip for later →'),
                    e('button', {
                      type: 'button',
                      onClick: () => gradeJudgeArc(arc, '?')
                    }, 'Haven’t read / Don’t care (?)'),
                    judgeQueue.length > 1 && e('button', {
                      type: 'button',
                      className: 'gl-btn-with-icon',
                      onClick: () => setJudgeCursor(Math.floor(Math.random() * judgeQueue.length))
                    },
                      e('img', { src: 'assets/ui-icons/dice.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 17, height: 17 } }),
                      e('span', null, 'Random Unranked Arc')
                    )
                  )
                ),

                e('div', { className: 'gl-arc-proscons-section' },
                  e('div', { className: 'gl-arc-verdict-head' },
                    e('strong', null, 'YOUR ARC PROS & CONS LOGBOOK'),
                    e('small', null, 'Saved automatically in your browser & included in Summary export')
                  ),
                  e(ProsConsEditor, {
                    arcId: arc.id,
                    note: arcNotes[arc.id],
                    onAddItem: addArcNoteItem,
                    onRemoveItem: removeArcNoteItem
                  })
                )
              );
            })()
      ),

      /* ---------- 2. VOYAGE MAP TIMELINE (4 GRAND ERAS) ---------- */
      subView === 'map' && (() => {
        const TIER_SCORE = { S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
        const sagaStats = {};
        for (const arc of ARCS) {
          const t = arcAssignments[arc.id];
          if (!t || !TIER_SCORE[t]) continue;
          if (!sagaStats[arc.saga]) sagaStats[arc.saga] = { saga: arc.saga, sum: 0, count: 0, sCount: 0 };
          sagaStats[arc.saga].sum += TIER_SCORE[t];
          sagaStats[arc.saga].count += 1;
          if (t === 'S') sagaStats[arc.saga].sCount += 1;
        }
        const rankedSagas = Object.values(sagaStats)
          .map(s => ({ ...s, avg: s.sum / s.count }))
          .sort((a, b) => b.avg - a.avg || b.count - a.count || b.sCount - a.sCount);
        const favSaga = rankedSagas[0] || null;
        const avgToLetter = v => (v >= 5.5 ? 'S' : v >= 4.5 ? 'A' : v >= 3.5 ? 'B' : v >= 2.5 ? 'C' : v >= 1.5 ? 'D' : 'F');

        const ERAS = [
          { title: 'East Blue Sea', sub: 'Chapters 1–100 · Where the Straw Hat crew sets sail', filter: a => a.kind !== 'mini' && ['East Blue'].includes(a.saga) },
          { title: 'Grand Line · Paradise', sub: 'Chapters 101–597 · Alabasta through the Summit War', filter: a => a.kind !== 'mini' && ['Alabasta', 'Sky Island', 'Water 7', 'Thriller Bark', 'Summit War'].includes(a.saga) },
          { title: 'Grand Line · New World', sub: 'Chapters 598–1057 · Fish-Man Island through Wano Country', filter: a => a.kind !== 'mini' && ['Fishman Island', 'Dressrosa', 'Four Emperors'].includes(a.saga) },
          { title: 'Final Saga · Egghead', sub: 'Ep. 1138 / Ch. 1104 · Future Island, Kuma’s Past & Saint Saturn’s Arrival', filter: a => a.kind !== 'mini' && ['Final Saga'].includes(a.saga) },
          { title: 'Canon Mini-Arcs & Cover Stories', sub: 'Gaimon, Chapter 0 & all 18 canonical Manga Cover Page Serials through Ch. 1078', filter: a => a.kind === 'mini' }
        ].filter(era => scopedArcs.some(era.filter));

        return e('div', { className: 'opx-voyage-map' },
          e('div', { className: 'gl-voyage-summary' },
            e('div', { className: 'gl-sea-meters' },
              ERAS.map(era => {
                const eraArcs = scopedArcs.filter(era.filter);
                const done = eraArcs.filter(a => Boolean(arcAssignments[a.id])).length;
                const pct = eraArcs.length ? Math.round((done / eraArcs.length) * 100) : 0;
                return e('div', { key: era.title, className: 'gl-sea-meter' },
                  e('div', { className: 'gl-sea-meter-top' },
                    e('strong', null, era.title.replace('Grand Line · ', '')),
                    e('span', null, `${done}/${eraArcs.length}`)
                  ),
                  e('div', { className: 'gl-sea-meter-bar' },
                    e('span', { style: { width: `${pct}%` } })
                  )
                );
              })
            ),
            favSaga && e('div', { className: 'gl-fav-saga-banner', role: 'status' },
              e('span', { className: 'gl-fav-saga-medal', 'aria-hidden': true }, '★'),
              e('div', { className: 'gl-fav-saga-copy' },
                e('small', null, 'CAPTAIN’S FAVORITE SAGA'),
                e('strong', null, `${favSaga.saga} Saga`),
                e('span', null, `Avg Tier ${avgToLetter(favSaga.avg)} (${favSaga.avg.toFixed(2)}/6) across ${favSaga.count} ranked arc${favSaga.count === 1 ? '' : 's'}${favSaga.sCount ? ` · ${favSaga.sCount} S-Tier` : ''}`)
              )
            )
          ),
          ERAS.map(era => {
            const eraArcs = scopedArcs.filter(era.filter);
            const doneCount = eraArcs.filter(a => Boolean(arcAssignments[a.id])).length;
            const maxCh = 149;
            return e('section', { key: era.title, className: 'opx-voyage-era' },
              e('div', { className: 'opx-voyage-era-head' },
                e('h3', null, era.title),
                e('span', null, `${doneCount}/${eraArcs.length} charted · ${era.sub}`)
              ),
              e('div', { className: 'opx-voyage-route' },
                eraArcs.map(arc => {
                  const fc = charactersById[arc.featuredCharId];
                  const curTier = arcAssignments[arc.id];
                  const tInfo = curTier && tierInfo[curTier];
                  const notesOpen = openNotesArcId === arc.id;
                  const n = arcNotes[arc.id];
                  const noteTotal = (n?.pros?.length || 0) + (n?.cons?.length || 0);
                  return e('article', { key: arc.id, className: 'opx-route-node' },
                    e('div', { className: 'opx-route-node-top' },
                      fc && e(PortraitComponent, { char: fc, size: 52, rounded: 4 }),
                      e('div', { style: { flex: 1, minWidth: 0 } },
                        e('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 } },
                          e('span', { className: 'opx-route-order' }, arc.kind === 'mini' ? `M${arc.order - MAIN_ARCS.length}` : '#' + arc.order),
                          renderKindBadge(arc),
                          e('span', { className: 'opx-pill', style: { background: getSagaBg(arc.saga) } }, arc.saga),
                          curTier && e('span', { className: 'opx-tier-badge', style: { background: tInfo?.bg || '#555', color: tInfo?.text || '#fff', fontSize: 11, padding: '1px 7px', minWidth: 22 } }, curTier),
                          renderNoteBadge(arc.id)
                        ),
                        e('h4', { style: { margin: '2px 0', fontFamily: 'var(--gl-display)', fontSize: 22, fontWeight: 400, lineHeight: 1.08 } }, arc.name),
                        e('small', { style: { fontFamily: 'var(--gl-stamp)', fontSize: 10.5, opacity: 0.78 } }, `Ch. ${arc.chapters} · ${arc.chapterCount} ch.`)
                      )
                    ),
                    e('div', { className: 'opx-chapter-bar', title: `${arc.chapterCount} chapters` },
                      e('span', { style: { width: `${Math.max(8, Math.round((arc.chapterCount / maxCh) * 100))}%` } })
                    ),
                    renderHighlights(arc),
                    e('div', { className: 'gl-card-notes-bar' },
                      e('button', {
                        type: 'button',
                        className: 'gl-notes-toggle' + (notesOpen ? ' is-open' : ''),
                        'aria-expanded': notesOpen,
                        onClick: () => setOpenNotesArcId(notesOpen ? null : arc.id)
                      }, notesOpen ? 'Hide Pros & Cons ▲' : noteTotal > 0 ? `Edit Pros & Cons (${noteTotal}) ▼` : '+ Add Pros & Cons ▼')
                    ),
                    notesOpen && e(ProsConsEditor, {
                      arcId: arc.id,
                      note: arcNotes[arc.id],
                      onAddItem: addArcNoteItem,
                      onRemoveItem: removeArcNoteItem,
                      compact: true
                    }),
                    e('div', { className: 'opx-tier-btns' },
                      TIERS.map(t => e('button', {
                        key: t,
                        type: 'button',
                        'aria-pressed': curTier === t,
                        style: {
                          background: (tierInfo[t] && tierInfo[t].bg) || '#666',
                          color: (tierInfo[t] && tierInfo[t].text) || '#fff',
                          outline: curTier === t ? '2px solid var(--gl-ink)' : undefined,
                          outlineOffset: curTier === t ? '1px' : undefined
                        },
                        onClick: () => handleMove(arc.id, t, null)
                      }, t))
                    )
                  );
                })
              )
            );
          })
        );
      })(),

      /* ---------- 3. DRAG-AND-DROP TIER BOARD ---------- */
      subView === 'board' && e(React.Fragment, null,
        e('div', { className: 'opx-board' },
          TIERS.map(t => {
            const items = getOrderedArcsInTier(arcAssignments, arcTierOrders, t);
            const info = tierInfo[t] || { bg: '#666', text: '#fff', label: t };
            return e('div', {
              key: t,
              className: 'opx-tier' + (dragOverTier === t ? ' is-over' : ''),
              onDragOver: ev => { ev.preventDefault(); if (dragOverTier !== t) setDragOverTier(t); },
              onDragLeave: ev => { if (!ev.currentTarget.contains(ev.relatedTarget)) { setDragOverTier(p => p === t ? null : p); setDragOverArcId(null); } },
              onDrop: ev => { ev.preventDefault(); if (dragId) handleMove(dragId, t, null); setDragId(null); setDragOverTier(null); setDragOverArcId(null); }
            },
              e('div', { className: 'opx-tier-label', style: { background: info.bg, color: info.text } },
                e('strong', null, t),
                e('span', null, items.length)
              ),
              e('div', { className: 'opx-tier-grid' },
                items.length === 0 && e('span', { className: 'opx-tier-empty' }, dragId ? 'Drop arc here' : '—'),
                items.map((arc, idx) => {
                  const fc = charactersById[arc.featuredCharId];
                  const n = arcNotes[arc.id];
                  const pC = n?.pros?.length || 0;
                  const cC = n?.cons?.length || 0;
                  return e('div', {
                    key: arc.id,
                    className: 'opx-arc-chip' + (dragId === arc.id ? ' is-dragging' : '') + (dragOverArcId === arc.id && dragId !== arc.id ? ' is-insert-before' : ''),
                    draggable: true,
                    onDragStart: ev => { setDragId(arc.id); ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', arc.id); },
                    onDragEnd: () => { setDragId(null); setDragOverTier(null); setDragOverArcId(null); },
                    onDragOver: ev => { ev.preventDefault(); ev.stopPropagation(); setDragOverTier(t); setDragOverArcId(arc.id); },
                    onDrop: ev => { ev.preventDefault(); ev.stopPropagation(); if (dragId && dragId !== arc.id) handleMove(dragId, t, arc.id); setDragId(null); setDragOverTier(null); setDragOverArcId(null); }
                  },
                    e('button', { type: 'button', className: 'opx-arc-chip-btn', onClick: () => setEditingArc(arc) },
                      fc && e(PortraitComponent, { char: fc, size: 44, rounded: 4 }),
                      e('span', { className: 'opx-arc-chip-copy' },
                        e('strong', null, (t !== '?' ? `#${idx + 1} ` : '') + arc.name),
                        e('small', null, `Ch. ${arc.chapters} · ${arc.saga}${(pC || cC) ? ` · +${pC}/−${cC}` : ''}`)
                      )
                    )
                  );
                })
              )
            );
          })
        ),

        e('div', { className: 'opx-pool' },
          e('div', { className: 'opx-pool-top' },
            e('h3', null, `Unranked Arcs (${unrankedArcs.length})`),
            e('label', null, 'Saga ',
              e('select', { value: sagaFilter, onChange: ev => setSagaFilter(ev.target.value) },
                sagas.map(s => e('option', { key: s, value: s }, s))
              )
            )
          ),
          unrankedArcs.length === 0
            ? e('p', { className: 'opx-empty' }, rankedCount === ARCS.length ? `All ${ARCS.length} arcs ranked! Refine order in Arc Duel or publish in Community.` : 'No unranked arcs in this saga.')
            : e('div', { className: 'opx-arc-grid' },
                unrankedArcs.map(arc => {
                  const fc = charactersById[arc.featuredCharId];
                  const notesOpen = openNotesArcId === arc.id;
                  const n = arcNotes[arc.id];
                  const noteTotal = (n?.pros?.length || 0) + (n?.cons?.length || 0);
                  return e('article', {
                    key: arc.id,
                    className: 'opx-arc-card',
                    draggable: true,
                    onDragStart: ev => { setDragId(arc.id); ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', arc.id); },
                    onDragEnd: () => { setDragId(null); setDragOverTier(null); }
                  },
                    e('div', { className: 'opx-arc-card-head' },
                      fc && e(PortraitComponent, { char: fc, size: 58, rounded: 4 }),
                      e('div', { style: { flex: 1, minWidth: 0 } },
                        e('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                          renderKindBadge(arc),
                          e('span', { className: 'opx-pill', style: { background: getSagaBg(arc.saga) } }, arc.saga),
                          renderNoteBadge(arc.id)
                        ),
                        e('h4', null, `${arc.kind === 'mini' ? `M${arc.order - MAIN_ARCS.length}` : arc.order}. ${arc.name}`),
                        e('small', null, arc.badge === 'Cover Story' ? `Covers Ch. ${arc.chapters} (${arc.chapterCount} parts)` : `Chapters ${arc.chapters} (${arc.chapterCount} ch.)`)
                      )
                    ),
                    renderHighlights(arc),
                    e('div', { className: 'gl-card-notes-bar' },
                      e('button', {
                        type: 'button',
                        className: 'gl-notes-toggle' + (notesOpen ? ' is-open' : ''),
                        'aria-expanded': notesOpen,
                        onClick: () => setOpenNotesArcId(notesOpen ? null : arc.id)
                      }, notesOpen ? 'Hide Pros & Cons ▲' : noteTotal > 0 ? `Edit Pros & Cons (${noteTotal}) ▼` : '+ Add Pros & Cons ▼')
                    ),
                    notesOpen && e(ProsConsEditor, {
                      arcId: arc.id,
                      note: arcNotes[arc.id],
                      onAddItem: addArcNoteItem,
                      onRemoveItem: removeArcNoteItem,
                      compact: true
                    }),
                    e('div', { className: 'opx-tier-btns' },
                      TIERS.map(t => e('button', {
                        key: t,
                        type: 'button',
                        style: { background: (tierInfo[t] && tierInfo[t].bg) || '#666', color: (tierInfo[t] && tierInfo[t].text) || '#fff' },
                        onClick: () => handleMove(arc.id, t, null)
                      }, t))
                    )
                  );
                })
              )
        )
      ),

      /* ---------- 4. HEAD-TO-HEAD ARC DUEL ---------- */
      subView === 'duel' && e('div', { className: 'opx-card' },
        !duelState
          ? e(React.Fragment, null,
              e('h3', null, 'Head-to-Head Arc Duel'),
              e('p', null, 'Pick any tier with 2+ arcs to order them #1 to #N via binary insertion duels.'),
              e('div', { className: 'opx-duel-tiers' },
                COMPARE_TIERS.map(t => {
                  const count = ARCS.filter(a => arcAssignments[a.id] === t).length;
                  const info = tierInfo[t] || { bg: '#666', text: '#fff' };
                  return e('button', {
                    key: t,
                    type: 'button',
                    disabled: count < 2,
                    style: { background: info.bg, color: info.text },
                    onClick: () => startDuel(t)
                  }, e('strong', null, t), e('span', null, `${count} arcs`));
                })
              )
            )
          : (() => {
              const leftArc = ARC_BY_ID[duelState.placed[duelState.mid]];
              const rightArc = ARC_BY_ID[duelState.candidateId];
              return e(React.Fragment, null,
                e('div', { className: 'opx-duel-head' },
                  e('h3', null, `Which ${duelState.tier}-Tier Arc is better?`),
                  e('button', { type: 'button', onClick: () => setDuelState(null) }, 'Stop')
                ),
                e('p', { className: 'opx-duel-meta' }, `Placed ${duelState.placed.length} of ${duelState.placed.length + duelState.pending.length} · Keys: ←/1 or →/2`),
                e('div', { className: 'opx-duel-pair' },
                  [{ arc: leftArc, side: 'placed', cta: 'Pick Left (← / 1)' }, { arc: rightArc, side: 'candidate', cta: 'Pick Right (→ / 2)' }].map(({ arc, side, cta }) => {
                    const fc = charactersById[arc.featuredCharId];
                    const n = arcNotes[arc.id];
                    return e('button', { key: arc.id, type: 'button', className: 'opx-duel-choice', onClick: () => pickWinner(side) },
                      fc && e(PortraitComponent, { char: fc, size: 112, rounded: 6 }),
                      e('span', { className: 'opx-pill', style: { background: getSagaBg(arc.saga) } }, `${arc.saga} · Ch. ${arc.chapters}`),
                      e('h4', null, arc.name),
                      renderHighlights(arc),
                      (n?.pros?.length || n?.cons?.length) > 0 && e('div', { className: 'gl-duel-notes-preview' },
                        n.pros?.length > 0 && e('span', { className: 'is-pro' }, `Pros: ${n.pros.slice(0, 2).join(', ')}`),
                        n.cons?.length > 0 && e('span', { className: 'is-con' }, `Cons: ${n.cons.slice(0, 2).join(', ')}`)
                      ),
                      e('span', { className: 'opx-duel-cta' }, cta)
                    );
                  })
                )
              );
            })()
      ),

      /* ---------- 5. SHAREABLE SUMMARY (WITH PROS & CONS) ---------- */
      subView === 'share' && e('div', { className: 'opx-card' },
        e('h3', null, 'Your Story Arc Ranking & Notes'),
        e('textarea', { readOnly: true, rows: 16, value: summaryText, 'aria-label': 'Story arc ranking summary' }),
        e('div', { className: 'opx-share-row' },
          e('button', {
            type: 'button',
            onClick: async () => {
              try { await navigator.clipboard.writeText(summaryText); setCopyNotice('Copied arc ranking & Pros/Cons!'); }
              catch { setCopyNotice('Select and copy from the box above.'); }
            }
          }, 'Copy Summary'),
          copyNotice && e('span', { role: 'status' }, copyNotice)
        )
      ),

      /* ---------- ARC EDIT & PROS/CONS MODAL ---------- */
      editingArc && e('div', { className: 'opx-modal-bg', role: 'dialog', 'aria-modal': 'true', onClick: () => setEditingArc(null) },
        e('div', { className: 'opx-modal gl-arc-modal', onClick: ev => ev.stopPropagation() },
          e('div', { className: 'opx-modal-head' },
            charactersById[editingArc.featuredCharId] && e(PortraitComponent, { char: charactersById[editingArc.featuredCharId], size: 76, rounded: 4 }),
            e('div', { style: { flex: 1 } },
              e('small', null, `${editingArc.saga} · Chapters ${editingArc.chapters} (${editingArc.chapterCount} ch.)`),
              e('h3', null, editingArc.name),
              renderHighlights(editingArc)
            ),
            e('button', { type: 'button', onClick: () => setEditingArc(null), 'aria-label': 'Close' }, '✕')
          ),
          e(ProsConsEditor, {
            arcId: editingArc.id,
            note: arcNotes[editingArc.id],
            onAddItem: addArcNoteItem,
            onRemoveItem: removeArcNoteItem
          }),
          e('div', { className: 'opx-tier-btns', style: { marginTop: 14 } },
            TIERS.map(t => e('button', {
              key: t,
              type: 'button',
              style: { background: (tierInfo[t] && tierInfo[t].bg) || '#666', color: (tierInfo[t] && tierInfo[t].text) || '#fff' },
              onClick: () => { handleMove(editingArc.id, t, null); setEditingArc(null); }
            }, t))
          ),
          e('div', { className: 'opx-modal-foot' },
            e('button', { type: 'button', className: 'is-danger', onClick: () => { handleMove(editingArc.id, null, null); setEditingArc(null); } }, 'Return to unranked')
          )
        )
      )
    );
  }

  global.ArcRanker = Object.freeze({
    ARCS,
    MAIN_ARCS,
    MINI_ARCS,
    ARC_BY_ID,
    ARC_IDS,
    validate,
    getOrderedArcsInTier,
    moveArc,
    View: ArcRankerView
  });
})(typeof window !== 'undefined' ? window : globalThis);
