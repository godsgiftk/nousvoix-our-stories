import type { Book } from '../types/platform';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_cameroon_storytellers_1796571090533.jpg';

export const CURATED_COVERS = [
  '/src/assets/images/cover_mount_fako_rain_1796571090683.jpg',
  '/src/assets/images/cover_bamenda_market_dawn_1796571091111.jpg',
  '/src/assets/images/cover_limbe_atlantic_tides_1796571091274.jpg',
  '/src/assets/images/cover_kumba_cocoa_grove_1796571091241.jpg',
] as const;

export const CURATED_BOOKS: Book[] = [
  {
    bookId: 'curated_mist_over_fako',
    title: 'Mist Over Fako',
    authorId: 'curated_house_buea',
    authorName: 'Njoku Emmanuel',
    genre: 'Highland Heritage',
    regionalCadence: 'Buea (Mount Fako)',
    language: 'Cameroonian Pidgin English (CamPE)',
    originalLanguage: 'English',
    synopsis:
      'High along the misty volcanic paths of Buea, a young apprentice learns how elders read the mountain rain, care for healing leaves, and keep community promises.',
    coverUrl: '/src/assets/images/cover_mount_fako_rain_1796571090683.jpg',
    chapterCount: 3,
    wordCount: 740,
    readTokenCost: 0.3,
    audioTokenCost: 0.6,
    safetyCleared: true,
    status: 'published',
    isCurated: true,
    chapters: [
      {
        id: 'ch_1',
        bookId: 'curated_mist_over_fako',
        chapterNumber: 1,
        title: 'The Morning Mist for Bokwango',
        wordCount: 255,
        originalText:
          'Before the sun climbed above the Great Mountain, small white clouds walked quietly across the zinc roofs of Bokwango. Young Mbella tied his rubber sandals and carried his grandfather’s woven satchel up the black stone path. Old Pa Elinge told him that the mountain never rushes the rain; whoever wants to know the forest must first learn how to listen when the leaves are still.',
        writtenAdaptation:
          'Before sun fit climb pass big Mount Fako, small white cloud don already waka softly for top zinc roof dem for Bokwango. Small Mbella tie yi leather sandal tight-tight, carry yi grandpa raffia bag, begin climb dat black volcanic stone road.\n\nOld Pa Elinge bin always tell yi say: "Pikin, mountain no di ever rush rain. Person wey want sabi bush, yi get for first learn how for quiet yi ear time wey leaf dem still di sleep." As dem reach near dat cold spring for Tole side, morning dew bin di shine like glass for top banana leaf. Mbella smile, because today na di first day wey yi go sabi name for every medicine root wey grow for Fako foot.',
        actorScript:
          '[warm, unhurried highland tone] Before sun fit climb pass big Mount Fako... small white cloud don already waka softly, for top zinc roof dem for Bokwango. [pause] Small Mbella tie yi leather sandal tight-tight... carry yi grandpa raffia bag... begin climb dat black volcanic stone road. [gentle, reflective shift] Old Pa Elinge bin always tell yi say — "Pikin... mountain no di ever rush rain. [pause] Person wey want sabi bush, yi get for first learn how for quiet yi ear, time wey leaf dem still di sleep." [brighter, hopeful warmth] As dem reach near dat cold spring for Tole side, morning dew bin di shine like glass for top banana leaf. Mbella smile... because today, na di first day wey yi go sabi name for every medicine root wey grow for Fako foot.',
        deliveryStyleSummary: 'Warm, unhurried Buea highland elder cadence with gentle morning calm.',
        culturalNotes: 'Uses classic Fako expressions ("for top", "tight-tight", "bin always tell") and Bakweri-region place anchors.',
      },
      {
        id: 'ch_2',
        bookId: 'curated_mist_over_fako',
        chapterNumber: 2,
        title: 'Three Leaves Under the Tea Shade',
        wordCount: 245,
        originalText:
          'Past the old tea estates, the air smelled of wet earth and crushed lemongrass. Pa Elinge knelt beside a broad green fern and showed Mbella how to cut only one stem while leaving three behind so next season would remain generous.',
        writtenAdaptation:
          'Pass Tole tea estate, breeze bin di smell fine wet soil and fresh fever-grass. Pa Elinge bend down near one wide green fern, show Mbella how for cut just one stem and leave three for back.\n\n"If you chop all today," Pa Elinge laugh softly, "wetin your small sister go meet tomorrow? Na patience di make soup sweet for pot." Mbella nod yi head, put dat single leaf inside yi bag with care, and feel proud say yi don begin understand di quiet law for mountain.',
        actorScript:
          '[calm, sensory storytelling] Pass Tole tea estate... breeze bin di smell fine wet soil, and fresh fever-grass. [pause] Pa Elinge bend down near one wide green fern... show Mbella how for cut just one stem, and leave three for back. [warm chuckle] "If you chop all today..." Pa Elinge laugh softly — "wetin your small sister go meet tomorrow? [emphatic, wise] Na patience di make soup sweet for pot." [soft resolution] Mbella nod yi head... put dat single leaf inside yi bag with care... and feel proud say yi don begin understand di quiet law for mountain.',
        deliveryStyleSummary: 'Gentle mentorship rhythm highlighting the proverb on stewardship.',
        culturalNotes: 'Adapts lemongrass to "fever-grass" and reinforces stewardship through an authentic CamPE proverb.',
      },
      {
        id: 'ch_3',
        bookId: 'curated_mist_over_fako',
        chapterNumber: 3,
        title: 'Lanterns When Rain Comot',
        wordCount: 240,
        originalText:
          'By late afternoon, warm tea boiled over wood smoke while thunder rolled gently across the valley. Neighbors gathered under the veranda, sharing roasted plantain and stories of the mountain.',
        writtenAdaptation:
          'Time wey evening begin fall, fine hot tea don di boil for fire-stone while far thunder di talk softly across valley. Neighbor dem gather under veranda, di chop roast plantain with plum, di share old tori about Mount Fako.\n\nMbella sit down quiet for wooden bench, watch rain wash dat red earth clean. Yi sabi now say true strength no di make noise—yi di grow slow like big iroko tree, and yi di feed plenty pikin.',
        actorScript:
          '[cozy evening hearth tone] Time wey evening begin fall... fine hot tea don di boil for fire-stone, while far thunder di talk softly across valley. [pause] Neighbor dem gather under veranda... di chop roast plantain with plum, di share old tori about Mount Fako. [reflective, serene] Mbella sit down quiet for wooden bench... watch rain wash dat red earth clean. [pause] Yi sabi now say true strength no di make noise — yi di grow slow like big iroko tree... and yi di feed plenty pikin.',
        deliveryStyleSummary: 'Cozy evening porch storytelling with unhurried reflective pauses.',
        culturalNotes: 'Centers community gathering ("roast plantain with plum", "fire-stone") in natural Anglophone CamPE.',
      },
    ],
  },
  {
    bookId: 'curated_morning_basket_mankon',
    title: 'Morning Basket for Mankon',
    authorId: 'curated_house_bamenda',
    authorName: 'Bih Clarisse Ndong',
    genre: 'Family & Craft',
    regionalCadence: 'Bamenda (Grassfields)',
    language: 'Cameroonian Pidgin English (CamPE)',
    originalLanguage: 'English',
    synopsis:
      'Along the red-earth footpaths descending toward Bamenda Main Market, young Nayah carries her grandmother’s woven raffia baskets and discovers how every stitch holds family memory.',
    coverUrl: '/src/assets/images/cover_bamenda_market_dawn_1796571091111.jpg',
    chapterCount: 2,
    wordCount: 510,
    readTokenCost: 0.2,
    audioTokenCost: 0.4,
    safetyCleared: true,
    status: 'published',
    isCurated: true,
    chapters: [
      {
        id: 'ch_1',
        bookId: 'curated_morning_basket_mankon',
        chapterNumber: 1,
        title: 'Red Road Before Cock Crow',
        wordCount: 260,
        originalText:
          'At five in the morning, the Grassfields hills held a cool silver light. Nayah balanced three woven raffia baskets cleanly while her grandmother walked beside her, tapping a polished walking stick along the damp red road.',
        writtenAdaptation:
          'For five o’clock morning time, Grassfields hill dem bin still hold cool silver light. Nayah balance three fine raffia basket for yi head steady-steady, while yi grand-mami waka for yi side, di knock polished walking-stick for top damp red road.\n\n"Look dat pattern for edge," Ma Ngum talk with small smile. "One person hand no fit tie bundle, Nayah. Every line for dis basket na one neighbor wey bin help we for farm last dry season." Nayah feel weight for yi head turn light, as sun begin show face behind Nkwen hill.',
        actorScript:
          '[crisp dawn Grassfields warmth] For five o’clock morning time... Grassfields hill dem bin still hold cool silver light. [pause] Nayah balance three fine raffia basket for yi head steady-steady... while yi grand-mami waka for yi side, di knock polished walking-stick for top damp red road. [proud elder smile] "Look dat pattern for edge," Ma Ngum talk with small smile. [emphatic] "One person hand no fit tie bundle, Nayah. Every line for dis basket, na one neighbor wey bin help we for farm last dry season." [uplifting pause] Nayah feel weight for yi head turn light... as sun begin show face behind Nkwen hill.',
        deliveryStyleSummary: 'Bright Grassfields dawn pacing with proud elder cadence.',
        culturalNotes: 'Incorporates the Grassfields proverb "One person hand no fit tie bundle" and Nkwen/Mankon geography.',
      },
      {
        id: 'ch_2',
        bookId: 'curated_morning_basket_mankon',
        chapterNumber: 2,
        title: 'Songs at the Market Corner',
        wordCount: 250,
        originalText:
          'By seven o’clock, Bamenda market hummed with greetings, laughter, and the crisp scent of fresh corn and groundnuts. Customers admired the tight weave of Ma Ngum’s baskets.',
        writtenAdaptation:
          'Reach seven o’clock, Bamenda market don full with fine morning greeting, laugh, and sweet smell for fresh corn with groundnut. Plenty mama dem stop for touch dat strong weave for Ma Ngum yi basket.\n\nNayah count every franc careful, put am inside small cloth purse, and write note for yi small exercise book. She promise herself say one day, she go teach town pikin dem how for weave fine raffia so dis work no go ever quench.',
        actorScript:
          '[lively, joyful market rhythm] Reach seven o’clock... Bamenda market don full with fine morning greeting, laugh, and sweet smell for fresh corn with groundnut! [pause] Plenty mama dem stop for touch dat strong weave for Ma Ngum yi basket. [warm, determined tone] Nayah count every franc careful... put am inside small cloth purse, and write note for yi small exercise book. She promise herself say one day... she go teach town pikin dem how for weave fine raffia, so dis work no go ever quench.',
        deliveryStyleSummary: 'Lively morning market warmth shifting to quiet determination.',
        culturalNotes: 'Uses authentic Bamenda market idioms ("no go ever quench", "plenty mama dem").',
      },
    ],
  },
  {
    bookId: 'curated_tides_black_sand',
    title: 'Tides of Black Sand',
    authorId: 'curated_house_limbe',
    authorName: 'Eposi Molua',
    genre: 'Coastal Chronicles',
    regionalCadence: 'Limbe (Coastal)',
    language: 'Cameroonian Pidgin English (CamPE)',
    originalLanguage: 'English',
    synopsis:
      'Along the volcanic black sands of Limbe, two cousins repair their father’s painted pirogue and learn how patience at sea mirrors kindness back on shore.',
    coverUrl: '/src/assets/images/cover_limbe_atlantic_tides_1796571091274.jpg',
    chapterCount: 2,
    wordCount: 495,
    readTokenCost: 0.2,
    audioTokenCost: 0.4,
    safetyCleared: true,
    status: 'published',
    isCurated: true,
    chapters: [
      {
        id: 'ch_1',
        bookId: 'curated_tides_black_sand',
        chapterNumber: 1,
        title: 'Painted Wood at Down Beach',
        wordCount: 250,
        originalText:
          'Evening waves washed gently against the dark volcanic sand of Down Beach in Limbe. Cousins Etutu and Ndive brushed bright blue paint along the hull of their wooden canoe while palm trees swayed behind them.',
        writtenAdaptation:
          'Evening water bin di wash softly for top black volcanic sand for Down Beach, Limbe. Cousin dem Etutu and Ndive bin di brush bright blue paint for side their wooden canoe while palm tree dem di dance slow for back.\n\n"Sea no di fear noise," Etutu tell yi cousin as yi wipe sweat. "Na canoe wey carpenter fix with clean heart di come back shore safe." Far out for Atlantic side, sunset turn sky like ripe bush mango, and everybody for beach begin sing small evening song.',
        actorScript:
          '[calm coastal wave rhythm] Evening water bin di wash softly... for top black volcanic sand for Down Beach, Limbe. [pause] Cousin dem Etutu and Ndive bin di brush bright blue paint for side their wooden canoe, while palm tree dem di dance slow for back. [steady, earnest voice] "Sea no di fear noise," Etutu tell yi cousin as yi wipe sweat. [pause] "Na canoe wey carpenter fix with clean heart... di come back shore safe." [warm twilight fade] Far out for Atlantic side, sunset turn sky like ripe bush mango... and everybody for beach begin sing small evening song.',
        deliveryStyleSummary: 'Rhythmic coastal Limbe storytelling paced like gentle Atlantic tide.',
        culturalNotes: 'Captures Limbe Down Beach atmosphere and coastal imagery ("ripe bush mango").',
      },
      {
        id: 'ch_2',
        bookId: 'curated_tides_black_sand',
        chapterNumber: 2,
        title: 'First Catch Shared for Quarter',
        wordCount: 245,
        originalText:
          'When the canoe returned at mid-morning, children cheered along the shore and elders received the first basket of silver fish.',
        writtenAdaptation:
          'Time wey canoe return for mid-morning, pikin dem clap hand along beach and old papa dem collect first basket for silver fish. No house for quarter sleep hungry dat day.\n\nEtutu look back for calm sea and sabi say blessing di multiply time wey person share am with open hand.',
        actorScript:
          '[joyful community celebration] Time wey canoe return for mid-morning... pikin dem clap hand along beach, and old papa dem collect first basket for silver fish! [pause] No house for quarter sleep hungry dat day. [warm, grateful close] Etutu look back for calm sea... and sabi say blessing di multiply, time wey person share am with open hand.',
        deliveryStyleSummary: 'Celebratory yet grounded coastal closing narration.',
        culturalNotes: 'Highlights "quarter" (neighborhood) sharing tradition in natural coastal CamPE.',
      },
    ],
  },
  {
    bookId: 'curated_golden_pod_ledger',
    title: 'The Golden Pod Ledger',
    authorId: 'curated_house_kumba',
    authorName: 'Tabi Kingsley',
    genre: 'Agrarian Prose',
    regionalCadence: 'Kumba (Meme)',
    language: 'Cameroonian Pidgin English (CamPE)',
    originalLanguage: 'English',
    synopsis:
      'In a shaded cocoa cooperative outside Kumba, a young bookkeeper turns careful numbers and honest cooperation into a village library for every child.',
    coverUrl: '/src/assets/images/cover_kumba_cocoa_grove_1796571091241.jpg',
    chapterCount: 2,
    wordCount: 505,
    readTokenCost: 0.2,
    audioTokenCost: 0.4,
    safetyCleared: true,
    status: 'published',
    isCurated: true,
    chapters: [
      {
        id: 'ch_1',
        bookId: 'curated_golden_pod_ledger',
        chapterNumber: 1,
        title: 'Shade Under the Cocoa Canopy',
        wordCount: 255,
        originalText:
          'Gold-ripe cocoa pods hung heavy along mossy branches outside Kumba. Every Saturday, farmers brought their clean dried beans to the cooperative scale where young Eyong kept the ledger.',
        writtenAdaptation:
          'Yellow-ripe cocoa pod dem bin hang heavy for mossy branch outside Kumba town. Every Saturday morning, farmer dem bring their clean dry bean for cooperative scale where young Eyong di keep record book.\n\n"Every single kilo count," Eyong talk as yi check scale needle clear-clear. "Time wey trust di inside book, everybody pocket di smile." Farmer dem clap and agree say part for dis harvest profit go buy storybook dem for village school.',
        actorScript:
          '[warm, steady Kumba cadence] Yellow-ripe cocoa pod dem bin hang heavy for mossy branch, outside Kumba town. [pause] Every Saturday morning... farmer dem bring their clean dry bean for cooperative scale, where young Eyong di keep record book. [clear, reassuring tone] "Every single kilo count," Eyong talk as yi check scale needle clear-clear. [emphatic] "Time wey trust di inside book... everybody pocket di smile." [cheerful lift] Farmer dem clap and agree say part for dis harvest profit, go buy storybook dem for village school!',
        deliveryStyleSummary: 'Clear, uplifting Meme division narration emphasizing fairness and education.',
        culturalNotes: 'Uses natural Meme/Kumba expressions ("clear-clear", "everybody pocket di smile").',
      },
      {
        id: 'ch_2',
        bookId: 'curated_golden_pod_ledger',
        chapterNumber: 2,
        title: 'Bookshelves Built from Harvest',
        wordCount: 250,
        originalText:
          'By December, wooden shelves stood tall in the community hall, filled with stories in English, French, and Cameroonian Pidgin for children to read aloud together.',
        writtenAdaptation:
          'Reach December, fine wooden shelf don stand tall inside community hall, full with book for English, French, and our own Cameroonian Pidgin. Every afternoon, pikin dem siddon for mat di read tori loud together.\n\nEyong close yi ledger with quiet joy. Cocoa bin feed body, and now story don begin feed mind.',
        actorScript:
          '[proud, heartwarming tone] Reach December... fine wooden shelf don stand tall inside community hall, full with book for English, French, and our own Cameroonian Pidgin! [pause] Every afternoon, pikin dem siddon for mat di read tori loud together. [gentle, resonant ending] Eyong close yi ledger with quiet joy... Cocoa bin feed body... and now, story don begin feed mind.',
        deliveryStyleSummary: 'Heartwarming conclusion honoring multilingual Cameroonian literacy.',
        culturalNotes: 'Celebrates Cameroon’s rich linguistic heritage in English, French, and CamPE.',
      },
    ],
  },
];
