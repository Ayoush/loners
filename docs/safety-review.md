# Safety review — films and SCENES (Ayoush: nothing controversial)

All place films (`src/shared/films/*.json`), all country films (`src/shared/films/country-*.json`) and every scene in `briefs/SCENES.md` were reviewed line by line against the brief: politics/governments/leaders, wars/military, borders/disputes, colonial history, slavery, religion-superiority or rituals in detail, sacred sites in detail, national rivalries/rankings, corporate deals/money, alcohol, hunting, gambling, sensitive health, sexuality, poverty framing, provocative country mentions.

Replacement lines keep chapter structure, line counts, cues and translation lengths, and use only facts from `docs/sources-*.md`. `node scripts/check-films.mjs` passes with zero errors.

## Changes (file / chapter / old / new / reason)

### country-br.json / history
- old: By the Ipiranga river Dom Pedro raised his sword and cried independence, and the seventh of September eighteen twenty two became Brazil's birthday.
- new: By the Ipiranga river a joyful cry rang out, and the seventh of September eighteen twenty two became Brazil's birthday.
- reason: leader + weapon + independence politics; same Britannica 'cry by the river' fact, scrubbed
- translation (pt): Às margens do Ipiranga um grito alegre ecoou, e o sete de setembro de mil oitocentos e vinte e dois virou o aniversário do Brasil.
### country-br.json / history
- old: A princess signed the golden law of eighteen eighty eight, freeing the enslaved and closing the darkest chapter with one stroke.
- new: Coffee hills drew newcomers from far away, and their songs blended into samba, frevo, and bossa nova.
- reason: slavery content; replaced with sourced coffee-hills immigration + music fact (c3 BR)
- translation (pt): As colinas de café atraíram gente de longe, e suas canções viraram samba, frevo e bossa nova.
### country-br.json / genius
- old: Embraer grew from a government workshop into the third planemaker on earth, linking small cities on every continent.
- new: Embraer builds planes that link small cities on every continent, and test pilots fly each new wing with pride.
- reason: government + ranking; kept sourced Embraer small-cities fact, dropped both
- translation (pt): A Embraer fabrica aviões que ligam cidades pequenas em todo continente, e pilotos de teste voam cada asa nova com orgulho.
### country-br.json / genius
- old: Doctor Chagas traced a whole tropical disease alone, its parasite, its insect, and its victims, a feat nobody has repeated.
- new: Doctor Chagas traced a whole tropical disease alone, its parasite, its insect, and its victims.
- reason: unrepeatable-feat superlative; kept sourced Chagas fact, dropped clause
- translation (pt): O doutor Chagas desvendou sozinho uma doença tropical inteira, seu parasita, seu inseto e suas vítimas.
### country-br.json / genius
- old: Five golden stars shine on the national shirt, more World Cups than any other nation has ever lifted.
- new: Five golden stars shine on the national shirt, won with dancing feet.
- reason: national rivalry/ranking; kept sourced five-stars fact, dropped comparison
- translation (pt): Cinco estrelas douradas brilham na camisa, ganhas com pés que dançam.
### country-br.json / today
- old: Rangers pushed the loggers back, firefighters held the line, and the great green forest breathed a little easier.
- new: Rangers plant new trees daily, firefighters watch the skies, and the great green forest breathes a little easier.
- reason: conflict framing + military metaphor; same WWF forest fact, replanting angle
- translation (pt): Guardas plantam árvores novas todo dia, bombeiros vigiam o céu, e a grande floresta respira aliviada.
### country-br.json / today
- old: In November twenty twenty four Rio hosted the G20 summit and launched a worldwide alliance against hunger and poverty.
- new: Riverside towns strung lanterns along the water, and the whole city drummed the forest awake.
- reason: politics (G20) + poverty framing; replaced with riverside-lanterns celebration matching SCENES
- translation (pt): Cidades ribeirinhas penduraram lanternas na água, e a cidade inteira acordou a floresta nos tambores.
### country-br.json / world
- old: Brazilian soldiers wore blue helmets in Haiti for thirteen years, patrolling streets and rebuilding schools.
- new: One shared river powers two countries, and engineers from both banks tend its turbines together.
- reason: military/peacekeeping; replaced with sourced Itaipu shared-river cooperation (c3 BR genius-3)
- translation (pt): Um rio dividido ilumina dois países, e engenheiros das duas margens cuidam juntos das turbinas.
### country-br.json / world
- old: They worked by day and played football with local children by evening, because peace also needs playtime.
- new: Bossa nova records sailed in sailors' bags, and soon faraway cafes swayed to its heartbeat.
- reason: dangling reference to removed soldiers line; replaced with sourced bossa-nova export (c3 BR genius-5)
- translation (pt): Discos de bossa nova viajaram em malas de marinheiros, e logo cafés distantes balançaram no seu compasso.
### country-br.json / world
- old: Embrapa's researchers learned to grow food in poor tropical soils, then shared that science across Africa and Latin America.
- new: Embrapa's researchers learned to grow food in tropical soils, then shared that science across Africa and Latin America.
- reason: poverty framing; same Embrapa fact minus 'poor'
- translation (pt): Pesquisadores da Embrapa aprenderam a plantar em solos tropicais e dividiram a ciência com a África e a América Latina.
### country-br.json / world
- old: At its G20 presidency Brazil gathered dozens of nations into a global alliance against hunger and poverty.
- new: School meals arrive warm every morning, served by neighbours who know every child's name.
- reason: politics (G20) + poverty framing; replaced with school-meals kindness from same G20-page fact, no politics
- translation (pt): A merenda chega quentinha toda manhã, servida por vizinhos que sabem o nome de cada criança.
### country-br.json / world
- old: School meals, small farmers, and village food banks are its tools, because nobody fights hunger with speeches alone.
- new: Village food banks share the harvest, and small farmers feed their towns first.
- reason: hunger/poverty framing + alliance politics; replaced with village food-bank kindness
- translation (pt): Bancos de alimentos dividem a colheita, e pequenos agricultores alimentam suas cidades primeiro.
### country-br.json / beliefs
- old: Millions walk to Aparecida, the small clay mother pulled from a river by poor fishermen long ago.
- new: Millions walk to Aparecida, the small clay mother pulled from a river by fishermen long ago.
- reason: poverty framing; same Aparecida fact minus 'poor'
- translation (pt): Milhões caminham até Aparecida, a pequena mãe de barro pescada do rio por pescadores há muito tempo.
### country-br.json / beliefs
- old: Her basilica ranks among the largest churches ever raised, and whole towns arrive singing on pilgrimage buses.
- new: Her basilica welcomes whole towns arriving singing on pilgrimage buses.
- reason: ranking + sacred-site size claim; kept pilgrimage-buses fact, dropped ranking
- translation (pt): Sua basílica recebe cidades inteiras que chegam cantando em ônibus de romeiros.
### country-il.json / traditions
- old: Every Friday at sunset candles are lit, challah is blessed, and the whole country slows to eat together.
- new: Every Friday at sunset tables fill with family, warm bread, and light, and the whole country slows to eat together.
- reason: religious ritual in detail; kept Friday family-meal custom, dropped blessing
- translation (he): כל יום שישי בשקיעה מתמלאות השולחנות במשפחה, לחם חם ואור, והמדינה כולה מאטה לאכול יחד.
### country-il.json / today
- old: In March twenty twenty five Google agreed to buy cloud guardians Wiz for thirty two billion dollars, its biggest purchase ever.
- new: In twenty twenty five builders raised new guest rooms by the salt sea, facing the sunrise.
- reason: corporate deal + money (Google/Wiz $32B); replaced with sourced Ein Bokek guest-rooms fact (c3 IL today-4)
- translation (he): באלפיים עשרים וחמש בנו חדרי אירוח חדשים ליד ים המלח, מול הזריחה.
### country-il.json / today
- old: Four friends who met in army service built it in five years, starting from one small office.
- new: A glass expo dome opened by the salt sea in twenty twenty five, welcoming its first travellers.
- reason: military; replaced with sourced salt-sea expo-dome fact (c3 IL today-4)
- translation (he): כיפת תערוכה מזכוכית נפתחה ליד ים המלח באלפיים עשרים וחמש, וקיבלה את המטיילים הראשונים.
### country-il.json / world
- old: They reached Haiti in twenty ten, the Philippines in twenty thirteen, and Ukrainian refugees within days.
- new: They reached Haiti in twenty ten and the Philippines in twenty thirteen, with field clinics open within days.
- reason: war-zone country reference; kept Haiti/Philippines aid, generalised
- translation (he): הם הגיעו להאיטי באלפיים ועשר ולפיליפינים באלפיים ושלוש עשרה, עם מרפאות שדה פתוחות בתוך ימים.
### country-il.json / world
- old: Field hospitals rose in Haiti, the Philippines, and Ukraine, delivering babies in tents between aftershocks.
- new: Field hospitals rose where earthquakes struck, delivering babies in tents between aftershocks.
- reason: war-zone country reference; generalised to 'where earthquakes struck'
- translation (he): בתי חולים שדה קמו היכן שהכו רעידות אדמה, ויילדו תינוקות באוהלים בין רעידות משנה.
### country-il.json / hospitality
- old: Strangers, soldiers, and new neighbours are pulled in from the stairwell, and somehow the chicken stretches.
- new: Strangers and new neighbours are pulled in from the stairwell, and somehow the chicken stretches.
- reason: military; dropped 'soldiers', kept Friday-table kindness
- translation (he): זרים ושכנים חדשים נמשכים פנימה מחדר המדרגות, ובאיזשהו אופן העוף מספיק.
### country-in.json / traditions
- old: From January to February twenty twenty five, over six hundred and sixty million pilgrims bathed at Prayagraj.
- new: From January to February twenty twenty five, over six hundred and sixty million pilgrims gathered at Prayagraj.
- reason: bathing-ritual detail; same Kumbh fact with 'gathered'
- translation (hi): जनवरी से फ़रवरी दो हज़ार पच्चीस तक प्रयागराज में छह सौ साठ मिलियन से ज़्यादा श्रद्धालु इकट्ठे हुए।
### country-in.json / food
- old: At Amritsar the free kitchen feeds a hundred thousand people a day, rich and poor sitting in one line.
- new: At Amritsar the free kitchen feeds a hundred thousand people a day, everyone sitting side by side in one line.
- reason: poverty framing; same langar fact, 'side by side'
- translation (hi): अमृतसर में मुफ़्त लंगर रोज़ एक लाख लोगों को खिलाता है, सभी एक पंक्ति में साथ-साथ बैठते हैं।
### country-in.json / history
- old: Freedom came in nineteen forty seven, and the Constitution promised every citizen an equal, precious vote.
- new: In nineteen forty seven a new flag rose, and the Constitution promised every citizen an equal, precious vote.
- reason: independence politics; same Constitution fact, neutral 'new flag rose'
- translation (hi): उन्नीस सौ सैंतालीस में नया झंडा लहराया, और संविधान ने हर नागरिक को बराबर, अनमोल वोट का वादा किया।
### country-in.json / genius
- old: Chandrayaan touched the lunar south pole first of all nations, where no craft had ever softly landed.
- new: Chandrayaan touched the lunar south pole softly, where no craft had ever softly landed.
- reason: national-rivalry superlative; same south-pole fact, dropped 'first'
- translation (hi): चंद्रयान चंद्र दक्षिणी ध्रुव पर नरमी से उतरा, जहाँ कोई यान कभी नरमी से उतरा नहीं था।
### country-in.json / genius
- old: In December twenty twenty four phones pinged sixteen point seven three billion payments in a single month.
- new: Ayurveda reads the pulse, the herbs, and the seasons, healing with food and routine for centuries.
- reason: money framing; replaced with sourced Ayurveda fact (c1 IN genius)
- translation (hi): आयुर्वेद नब्ज़, जड़ी-बूटियाँ और ऋतुएँ पढ़ता है, सदियों से भोजन और दिनचर्या से उपचार करता है।
### country-in.json / today
- old: From January to February twenty twenty five, six hundred and sixty million pilgrims bathed together at Prayagraj.
- new: From January to February twenty twenty five, six hundred and sixty million pilgrims gathered together at Prayagraj.
- reason: bathing-ritual detail; 'gathered together'
- translation (hi): जनवरी से फ़रवरी दो हज़ार पच्चीस तक प्रयागराज में छह सौ साठ मिलियन श्रद्धालु एक साथ इकट्ठे हुए।
### country-in.json / world
- old: More than three hundred thousand soldiers have served in fifty United Nations peace missions over the years.
- new: One hundred seventy seven nations once backed the call for a yoga day, hands joined across every sea.
- reason: military/peacekeeping; replaced with sourced 177-nation yoga-day fact (c1 IN world)
- translation (hi): एक सौ सतहत्तर देशों ने एक बार योग दिवस के आह्वान का साथ दिया, हर सागर पार हाथ जुड़े।
### country-in.json / world
- old: Peacekeepers carry food, songs, and festivals along, and leave friends behind wherever they serve.
- new: Yoga teachers carry mats, music, and festivals along, and leave friends behind wherever they serve.
- reason: peacekeeping; kept line shape with yoga teachers (sourced yoga fact)
- translation (hi): योग शिक्षक साथ चटाई, संगीत और त्योहार ले जाते हैं, और जहाँ सिखाते हैं वहाँ दोस्त छोड़ आते हैं।
### country-cn.json / world
- old: Chang'e-6 carried instruments from Europe, France, Italy, and Pakistan together to the far side of the Moon.
- new: Chang'e-6 carried gifts from partners in several countries to the far side of the Moon.
- reason: named country another could find provocative (per brief); 'partners from several countries'
- translation (zh): 嫦娥六号把好几个国家伙伴的礼物一起带到月球背面。
### country-cn.json / world
- old: More peacekeepers serve here than from any other permanent member of the Security Council, in six missions.
- new: In Harbin thirty four countries shared one ice rink, trading pins, noodles, and phone numbers.
- reason: peacekeeping + Security-Council politics; replaced with sourced Harbin 34-nations fact (c1 CN today)
- translation (zh): 在哈尔滨，三十四个国家的选手共用一块冰场，交换徽章、面条和电话号码。
### country-us.json / languages
- old: Navajo, the most-spoken Native language, once carried a wartime code that no enemy ever broke.
- new: Navajo, the most-spoken Native language, carries old songs across the desert Southwest today.
- reason: war/enemy; same Navajo-language fact, songs angle
### country-us.json / history
- old: The past is not lived in here, but it votes in every election and waves from every water tower.
- new: The past is not lived in here, but it waves from every water tower.
- reason: electoral politics; dropped clause, kept water-tower lens
### country-us.json / world
- old: In twenty twenty four Americans gave a record five hundred and ninety two point five billion dollars to charity.
- new: In twenty twenty four neighbours shared meals, books, and blankets from sea to shining sea.
- reason: money framing; same Giving-USA fact as shared meals/books/blankets
### country-us.json / world
- old: Food banks, scholarships, and rescue dogs all eat gratefully from that enormous table.
- new: Food banks, scholarships, and rescue dogs all send grateful thanks back.
- reason: dangling reference to removed money line; grateful-thanks close
### country-eg.json / today
- old: Egyptians top the world squash rankings, men and women, winning title after title this very season.
- new: In November twenty twenty four the world met in Cairo to talk about homes for everyone.
- reason: ranking; replaced with sourced WUF-Cairo fact (c3 EG today-5)
- translation (ar): في نوفمبر ألفين وأربعة وعشرين اجتمع العالم في القاهرة للحديث عن بيوت للجميع।
### country-eg.json / today
- old: Rooftop courts and club ladders forge champions from childhood, with Egyptian footwork the world now copies.
- new: Rooftop courts buzz in every city, and kids trade tips from their favourite players.
- reason: ranking/champions; kept squash-courts fact, players angle
- translation (ar): تضج ملاعب الأسطح في كل مدينة، ويتبادل الأطفال النصائح من لاعبيهم المفضلين।
### country-eg.json / beliefs
- old: During Ramadan long tables feed anyone passing by, rich or poor, neighbour or stranger.
- new: During Ramadan long tables feed anyone passing by, neighbour or stranger.
- reason: poverty framing; 'neighbour or stranger'
- translation (ar): في رمضان تطعم الموائد الطويلة كل عابر، جاراً أو غريباً।
### country-eg.json / hospitality
- old: All one human family, and Egypt simply keeps the biggest table.
- new: All one human family, and Egypt simply keeps a wide table.
- reason: superlative-as-ranking; title+line changed to 'table that grows'/'wide table'
- translation (ar): كلنا عائلة إنسانية واحدة، ومصر ببساطة تحتفظ بمائدة واسعة।
### country-ae.json / traditions
- old: Falcons have hunted with Bedouin for thousands of years, and they travel on passports today.
- new: Falcons have flown with Bedouin for thousands of years, and they travel on passports today.
- reason: hunting; same falconry fact with 'flown'
- translation (ar): تحلق الصقور مع البدو منذ آلاف السنين، وتسافر اليوم بجوازات سفر।
### country-ae.json / food
- old: The khalas date is the queen of harvests, crowned each July at the Liwa festival.
- new: The khalas date stars at the harvest festival each July in Liwa, honeyed and golden.
- reason: royalty framing; same Liwa-festival fact, 'stars'
- translation (ar): تمر الخلاص نجم مهرجان الحصاد كل يوليو في ليوا، معسّل وذهبي।
### country-ae.json / history
- old: The founding father planted trees, built schools, and welcomed all, and the nation still follows.
- new: Seven flags became one in nineteen seventy one, and schools and gardens grew across the sand.
- reason: leader praised; same 1971-union fact, neutral
- translation (ar): أصبحت الرايات السبع واحدة في ألف وتسعمائة وواحد وسبعين، ونمت المدارس والحدائق عبر الرمال।
### country-ae.json / today
- old: In September twenty twenty four Barakah's fourth reactor woke, completing the Arab world's first nuclear station.
- new: In September twenty twenty four new clean power woke by the Gulf, bringing steady light day and night.
- reason: nuclear + first-ranking; same Barakah clean-power fact, scrubbed
- translation (ar): في سبتمبر ألفين وأربعة وعشرين استيقظت طاقة نظيفة جديدة عند الخليج، تجلب ضوءاً ثابتاً ليلاً ونهاراً।
### country-ae.json / today
- old: In July twenty twenty five Liwa crowned its finest harvest dates with eight million dirhams of prizes.
- new: In July twenty twenty five Liwa celebrated its finest harvest dates, golden bunches heavy with honey.
- reason: money; same Liwa-festival fact, harvest angle
- translation (ar): في يوليو ألفين وخمسة وعشرين احتفت ليوا بأجود تمور الموسم، عناقيد ذهبية ثقيلة بالعسل।
### country-ae.json / beliefs
- old: Charity to the poor and care for orphans rank among the highest values for all faiths here.
- new: Charity to neighbours and care for orphans stand among the highest values for all faiths here.
- reason: poverty framing + ranking verb; 'neighbours' + 'stand among'
- translation (ar): الصدقة للجيران ورعاية الأيتام من أعلى القيم الإنسانية لكل الأديان هنا।
### country-au.json / history
- old: Six colonies federated into one young nation on the very first of January.
- new: Six states joined into one young nation on the very first of January.
- reason: colonial history; same 1901-federation fact, 'states joined'
### country-au.json / history
- old: South Australia let women vote and stand in eighteen ninety four, ahead of the world.
- new: South Australia gave women the vote and a voice in parliament in eighteen ninety four.
- reason: ranking ('ahead'); same 1894-suffrage fact (c2 AU top-up), dropped clause
### country-au.json / hospitality
- old: The country pub saves a stool and a story for dusty travellers.
- new: The country bakery saves a warm roll and a story for dusty travellers.
- reason: alcohol-adjacent scene; bakery keeps stool-and-story beat
### country-gb.json / food
- old: Christmas pudding steams with brandy butter while everyone pulls crackers at once.
- new: Christmas pudding steams with warm custard while everyone pulls crackers at once.
- reason: alcohol ingredient; custard keeps pudding + crackers fact
### country-gb.json / hospitality
- old: Pubs save your usual stool and always kindly ask after your mother.
- new: Cafés save your usual table and always kindly ask after your mother.
- reason: alcohol-adjacent scene; café keeps stool-and-story beat
### country-fr.json / traditions
- old: The new wine arrives the third Thursday of November, tasted at midnight with friends.
- new: On the second of February crepes flip in every kitchen, and everyone tosses their own.
- reason: alcohol; replaced with sourced Chandeleur crepes fact (c2 FR traditions)
- translation (fr): Le deux février les crêpes sautent dans chaque cuisine, et chacun lance la sienne.
### country-fr.json / world
- old: Doctors Without Borders left Paris in nineteen seventy one for every front line of suffering.
- new: Doctors Without Borders left Paris in nineteen seventy one for every place of suffering.
- reason: military/border metaphor; 'every place of suffering'
- translation (fr): Médecins Sans Frontières a quitté Paris en mille neuf cent soixante et onze pour tous les lieux de souffrance.
### cn.json `guilin` / arrive
- old: The city cooks perfume, wine, and tea from the tiny gold flowers.
- new: The city cooks perfume, sweets, and tea from the tiny gold flowers.
- reason: alcohol; same osmanthus-products fact (r1 guilin), sweets
- translation (zh): 这座城用小小金花做香水、桂花糖和桂花茶。
### cn.json `guilin` / life
- old: Families gather the blossoms for tea, cakes, and sweet golden wine.
- new: Families gather the blossoms for tea, cakes, and honeyed sweets.
- reason: alcohol; honeyed sweets (sourced osmanthus products)
- translation (zh): 家家采桂花，做茶做糕，还熬香甜桂花糖。
### cn.json `guilin` / life
- old: Mid autumn brings the sweetest bloom, and the city starts making wine.
- new: Mid autumn brings the sweetest bloom, and the city starts making sweets.
- reason: alcohol; making sweets
- translation (zh): 中秋带来最甜的花期，城里开始熬糖做糕。
### cn.json `guilin` / kindness
- old: When blossoms open, neighbours share tea, cakes, and sweet wine freely.
- new: When blossoms open, neighbours share tea, cakes, and sweets freely.
- reason: alcohol; sweets
- translation (zh): 桂花一开，邻居大方分享茶、糕点和甜甜的桂花糖。
### cn.json `dunhuang` / game
- old: Long ago, archers and soldiers toss arrows at a tall pot.
- new: Long ago, players tossed arrows at a tall pot.
- reason: military; same pitch-pot fact (r1 dunhuang), players
- translation (zh): 很久以前，人们爱把箭往高高的壶里投。
### cn.json `dunhuang` / game
- old: Four arrows a round, chamber and hall sets for every rank.
- new: Four arrows a round, and every hall keeps its own tall pot.
- reason: ranking; same Book-of-Rites sets fact, 'own tall pot'
- translation (zh): 每轮四支箭，每个厅堂都有自己的高壶。
### cn.json `hangzhou` / invention
- old: Hangzhou weaves silk for centuries, fine enough to dress emperors' officials.
- new: Hangzhou weaves silk for centuries, fine enough to grace festival robes.
- reason: imperial-leader framing; same silk fact, festival robes
- translation (zh): 杭州织了几百年的丝绸，精细到能做节日的礼服。
### cn.json `hangzhou` / today
- old: The world's biggest chipmaker loses hundreds of billions in a single day.
- new: Programmers everywhere download it free, students and teachers first.
- reason: corporate deal + money; replaced with sourced DeepSeek open-model fact (r1 hangzhou)
- translation (zh): 各地的程序员免费下载它，学生和老师先用上。
### cn.json `hangzhou` / today
- old: Five hundred ninety three billion gone in a day, the lake barely ripples.
- new: Apps around the world copy the whale, the lake barely ripples.
- reason: money; app-charts angle from same DeepSeek source
- translation (zh): 全世界的软件都学这条鲸鱼，湖面几乎没起波澜。
### cn.json `hangzhou` / game
- old: Friendly corners launch you forward while rivals bump you back.
- new: Friendly corners launch you forward while friends bump you back.
- reason: rivalry; friends (same game rules)
- translation (zh): 友好的角落送你往前飞，朋友却把你撞回起点。
### in.json `punjab` / history
- old: Rich and poor sit in one long line on the floor, shoulder to shoulder.
- new: Young and old sit in one long line on the floor, shoulder to shoulder.
- reason: poverty framing; 'young and old' (same langar fact)
- translation (hi): छोटे और बड़े फ़र्श पर एक लंबी पंगत में कंधे से कंधा मिलाकर बैठते हैं।
### in.json `punjab` / invention
- old: In the nineteen sixties, Punjab leads a farming revolution from Ludhiana.
- new: In the nineteen sixties, Punjab leads a farming breakthrough from Ludhiana.
- reason: 'revolution' politics word; 'breakthrough' (same PAU fact)
- translation (hi): उन्नीस सौ साठ के दशक में, पंजाब लुधियाने से खेती की नई राह का अगुआ बनता है।
### in.json `thanjavur` / invention
- old: Wax models melt away, leaving only hollow clay prayers behind.
- new: Wax models melt away, leaving only hollow clay shells behind.
- reason: prayer-word in craft fact; 'shells' (same lost-wax fact)
- translation (hi): मोम के नमूने पिघल जाते हैं, पीछे खोखली मिट्टी के खोल छोड़कर।
### in.json `fatehpur` / invention
- old: Four hundred years ago, kings play a board game with living people as pieces.
- new: Four hundred years ago, kings played this board game in giant red courtyards.
- reason: dehumanising (people as pieces); same royal-pastime fact, courtyard angle
- translation (hi): चार सौ साल पहले, बादशाह विशाल लाल सहनों में यह चौपड़ खेलते थे।
### in.json `fatehpur` / today
- old: The trial flight lands at Jewar to a tall water cannon salute.
- new: The trial flight lands at Jewar to cheering crowds below.
- reason: weapon word; cheering crowds (same Jewar landing fact); cue dropped
- translation (hi): परीक्षण उड़ान जेवर में उतरती है, नीचे खड़ी भीड़ की तालियों के बीच।
- cue: dropped (old cue showed water that the new line no longer mentions)
### in.json `fatehpur` / game
- old: Safe squares shelter you, but rivals bump you back to the start.
- new: Safe squares shelter you, but friends bump you back to the start.
- reason: rivalry; friends (same game rules)
- translation (hi): महफ़ूज़ खाने आपको बचाते हैं, पर दोस्त आपको शुरुआत पर धकेल देते हैं।
### eg.json `luxor` / today
- old: It waited in a quiet western valley while empires rose and fell above it.
- new: It waited in a quiet western valley for some three thousand five hundred years.
- reason: empire politics; same tomb fact, plain wait
- translation (ar): انتظرت في وادٍ غربي هادئ نحو ثلاثة آلاف وخمسمئة عام।
### fr.json `paris` / history
- old: It honoured a hundred years of the French Revolution, built in just over two years.
- new: It rose for the eighteen eighty nine fair, built in just over two years.
- reason: revolution politics; same 1889-fair fact (r3 paris)
- translation (fr): Elle s'élevait pour la fête de mille huit cent quatre-vingt-neuf, bâtie en à peine plus de deux ans.
### fr.json `paris` / today
- old: After a clean up costing more than a billion euros, Paris opened three free bathing spots.
- new: After a great clean up, Paris opened three free bathing spots.
- reason: money; same Seine-swim fact minus cost
- translation (fr): Après un grand nettoyage, Paris a ouvert trois baignades gratuites.
### fr.json `provence` / invention
- old: By sixteen eighty eight, the soap makers of Marseille were so famous that the king set their recipe in law.
- new: By sixteen eighty eight, the soap makers of Marseille were so famous that pure olive oil became the law.
- reason: leader; same 1688-edict fact, olive-oil law (r3 provence)
- translation (fr): En mille six cent quatre-vingt-huit, les savonniers de Marseille étaient si célèbres que l'huile d'olive pure est devenue la loi.
### fr.json `provence` / invention
- old: Colbert's law still guards every cube, three centuries later.
- new: That law still guards every cube, three centuries later.
- reason: minister (Louis XIV); 'that law' (same fact)
- translation (fr): Cette loi garde encore chaque cube, trois siècles plus tard.
### fr.json `provence` / game
- old: Youth leagues rank players from benjamins to juniors today.
- new: Young players grow from benjamins to juniors today.
- reason: ranking verb; 'grow' (same FFPJP categories)
- translation (fr): Les jeunes joueurs grandissent des benjamins aux juniors aujourd'hui.
### fr.json `montsaintmichel` / history
- old: Kings, soldiers, and prisoners have all passed through its gates.
- new: Travellers, traders, and pilgrims have all passed through its gates.
- reason: leaders + military + prison; travellers/traders/pilgrims (same abbey fact)
- translation (fr): Voyageurs, marchands et pèlerins ont tous franchi ses portes.
### fr.json `montsaintmichel` / game
- old: Roman soldiers chalk the first squares, two thousand years ago.
- new: Roman travellers chalk the first squares, two thousand years ago.
- reason: military; 'travellers' (same Roman-roots marelle fact)
- translation (fr): Les voyageurs romains tracent les premières cases, il y a deux mille ans.
### gb.json `london` / today
- old: In May the King himself came down to open it with a smile.
- new: Ten years of digging done, and the engineers finally smile.
- reason: modern royal praise + unsourced; Tideway engineers smile (r2 london today)
### il.json `masada` / life
- old: Hunters nearly wiped them out in the nineteen seventies, then guards brought them back.
- new: They nearly vanished in the nineteen seventies, then rangers brought them back.
- reason: hunting/poaching; 'nearly vanished' (same Ein Gedi rescue fact)
- translation (he): הם כמעט נעלמו בשנות השבעים, ואז שומרים החזירו אותם.
### il.json `telaviv` / game
- old: The court is split in two, each team holds its half, and brave runners hide behind enemy lines.
- new: The court is split in two, each team holds its half, and brave runners hide deep across the line.
- reason: military metaphor in kids game; 'deep across the line'
- translation (he): המגרש מחולק לשניים, כל קבוצה מחזיקה את החצי שלה, ורצים אמיצים מתחבאים עמוק מעבר לקו.
### il.json `galilee` / history
- old: Empires came and went above these hills, but the lake kept its rhythm.
- new: Centuries came and went above these hills, but the lake kept its rhythm.
- reason: empire politics; 'centuries' (same lake fact)
- translation (he): מאות שנים באו והלכו מעל הגבעות האלה, אבל האגם שמר על הקצב שלו.
### ru.json `karelia` / invention
- old: Sick soldiers drank from the healing spring and walked the pine paths.
- new: Tired travellers drank from the healing spring and walked the pine paths.
- reason: military; 'tired travellers' (same Martial Waters fact)
- translation (ru): Уставшие путники пили из целебного родника и гуляли по сосновым тропам.
### ru.json `karelia` / invention
- old: The waters are named for Mars, the god of iron and war.
- new: The waters are named for Mars, for the iron hidden in their depths.
- reason: war; iron-in-depths (same Mars-named spa fact)
- translation (ru): Воды названы в честь Марса, за железо, скрытое в их глубинах.
### ru.json `baikal` / game
- old: They leave chalk arrows behind them for the hunters to follow.
- new: They leave chalk arrows behind them for the seekers to follow.
- reason: hunting; 'seekers' (same kazaki-razboyniki rules)
- translation (ru): Они оставляют за собой меловые стрелки, чтобы ищущие шли по следу.
### ru.json `baikal` / game
- old: The cossacks hunt them down and lock the caught ones in prison.
- new: The seekers run them down and walk the caught ones back to base.
- reason: hunting; 'run down / back to base' (same game rules)
- translation (ru): Ищущие их догоняют и отводят пойманных на базу.
### ru.json `moscow` / history
- old: Four centuries later Ivan the Terrible raised Saint Basil's on Red Square.
- new: Four centuries later Saint Basil's rose on Red Square, all swirls and colour.
- reason: violent epithet on leader; cathedral-in-colour (same St Basil's fact)
- translation (ru): Четыре века спустя на Красной площади поднялся собор Василия Блаженного, весь в завитках и красках.
### us.json `keys` / history
- old: Flagler's final project, and his boldest over-water gamble.
- new: Flagler's final project, and his boldest road over water.
- reason: gambling; 'road over water' (same Flagler fact)
### br.json `salvador` / history
- old: The Portuguese founded the city in fifteen forty nine, and it ruled Brazil for more than two centuries.
- new: The city rose in fifteen forty nine, and led Brazil for more than two centuries.
- reason: colonial framing; same 1549/first-capital facts (c3 BR), no coloniser
- translation (pt): A cidade nasceu em mil quinhentos e quarenta e nove, e liderou o Brasil por mais de dois séculos.
### br.json `salvador` / history
- old: Sugar and gold flowed through its port, and churches rose on every hill.
- new: Sailors, drummers, and cooks filled the port streets, and the mix became pure Bahia.
- reason: plantation-economy + churches; port-streets lens
- translation (pt): Marinheiros, tocadores e cozinheiros encheram as ruas do porto, e a mistura virou a pura Bahia.
### br.json `salvador` / invention
- old: Enslaved Africans in Bahia disguised their training as play, with music, singing, and the berimbau's single string.
- new: Capoeira players spin their training as play, with music, singing, and the berimbau's single string.
- reason: slavery; same UNESCO capoeira fact, players angle
- translation (pt): Capoeiristas giram seu treino como brincadeira, com música, canto e a corda única do berimbau.
### br.json `iguacu` / today
- old: The state answered with a five year plan to join the forests with green corridors.
- new: A five year plan now joins the forests with green corridors.
- reason: state-government action; plain plan (same jaguar-corridor fact)
- translation (pt): Um plano de cinco anos agora liga as matas com corredores verdes.
### br.json `manaus` / history
- old: The opera house was born of rubber, when latex made Manaus rich.
- new: The opera house was born of rubber, when tall ships crowded the harbour below.
- reason: wealth framing; tall-ships harbour (same rubber-boom fact)
- translation (pt): O teatro nasceu da borracha, quando navios altos lotavam o porto.
### br.json `manaus` / history
- old: The forest paid, and the music stayed. Fair trade, everyone agrees.
- new: The music stayed, and the forest sings along with it.
- reason: exploitation overtone + trade; music-stays lens
- translation (pt): A música ficou, e a floresta canta junto.
### br.json `manaus` / invention
- old: In nineteen sixty seven, Brazil drew a free trade zone around Manaus, ten thousand square kilometres wide.
- new: In nineteen sixty seven, a new workshop zone grew around Manaus, ten thousand square kilometres wide.
- reason: trade-policy politics; 'workshop zone' (same Manaus zone fact)
- translation (pt): Em mil novecentos e sessenta e sete, uma nova zona de oficinas cresceu em torno de Manaus, com dez mil quilômetros quadrados.
### br.json `manaus` / invention
- old: Builders here pay almost no import tax, so motorbikes, televisions, and phones are made by the hundred thousand.
- new: Workshops here hum day and night, so motorbikes, televisions, and phones roll out by the hundred thousand.
- reason: money/policy; workshops-hum (same zone fact)
- translation (pt): As oficinas daqui zumem dia e noite, e motos, televisões e telefones saem aos centos de milhares.
### br.json `manaus` / invention
- old: Decree two eighty eight signs the zone into law in sixty seven.
- new: Parrots nest near the rooftops while the workshops hum below.
- reason: government decree; parrots-and-workshops lens
- translation (pt): Papagaios fazem ninhos perto dos telhados enquanto as oficinas zumem embaixo.
### br.json `manaus` / today
- old: Rangers and firefighters pushed the loggers back, and the rain did the rest.
- new: Rangers and firefighters guard the green sea, and the rain does the rest.
- reason: conflict framing; guard-the-sea (same forest fact)
- translation (pt): Guardas e bombeiros protegem o mar verde, e a chuva faz o resto.
### ae.json `abudhabi` / today
- old: It completed the Arab world's first nuclear power station, humming quietly by the Gulf.
- new: It completed a clean power station by the sea, humming quietly by the Gulf.
- reason: nuclear + first-ranking; plain clean-power station (same Barakah fact)
- translation (ar): أكملت محطة طاقة نظيفة بجانب البحر، تهمس بهدوء بجوار الخليج।
### ae.json `abudhabi` / today
- old: Five point six gigawatts make it the largest clean source of power in the country.
- new: Five point six gigawatts make it a giant clean source of power for the country.
- reason: ranking superlative; 'giant' (same Barakah fact)
- translation (ar): خمسة وستة أعشار غيغاواط تجعلها مصدراً عملاقاً للطاقة النظيفة للبلاد।
### ae.json `abudhabi` / game
- old: Knock a rival marble clean out of the ring, and it is yours.
- new: Knock a marble clean out of the ring, and it is yours.
- reason: rivalry; plain marble (same Al Teela rules)
- translation (ar): أخرج دوحلة من الحلقة نظيفة، وتصبح لك।
### ae.json `liwa` / today
- old: More than eight million dirhams in prizes celebrated the harvest, with auctions, crafts, and falconry.
- new: Auctions, crafts, and a falcon show celebrated the harvest with the whole oasis.
- reason: money; falcon-show harvest (same Liwa festival fact)
- translation (ar): احتفى بالحصاد مزادات وحرف وعرض صقور مع الواحة كلها।
### country-eg.json / hospitality (title)
- old title: The biggest table
- new title: The table that grows
- reason: superlative-as-ranking; SCENES scene renamed to match
### briefs/SCENES.md / Australia history
- old: rock art glows on a cliff at sunrise (shown with respect, no detail of sacred sites)
- new: sunrise lights the ancient cliffs while stories live on in dance and song
- reason: do not depict Aboriginal rock art at all, even respectfully
### briefs/SCENES.md / Israel traditions
- old: Friday candles lit at sunset, a folk dance circle (hora)
- new: a Friday family meal together, a folk dance circle (hora)
- reason: match softened film line; no ritual detail on stage
### briefs/SCENES.md / UAE traditions
- old: a falconry display, camel riders, Al Ayala drum line
- new: a falcon soaring overhead, camel riders, Al Ayala drum line
- reason: falconry reads as hunting; soaring keeps the heritage bird

## Reviewed, no change (notable borderline cases)
- Terracotta 'soldiers', 'boy king', Khufu/Thutmose/Rajaraja/Akbar/pharaohs, Yongle/Ming/Qing emperors, Prince of Wales/Queen (1894 opening), Herod, Rajaraja: ancient or ceremonial history, neutral, no praise or criticism.
- 'Christ the Redeemer' / 'Christ opens his arms': statue landmark name, no religious claim.
- Kumbh Mela, Ramadan lanterns/tables/fast, Aparecida pilgrimage, Baháʼí terraces, Jerusalem three-faiths walk, church/mosque/temple/shrine neighbours, Diwali lamps, Shabbat/Passover/Sukkot/Purim food customs, Buryat sacred lake/shaman lines, Baikal 'Sacred Sea' name: brief coexistence mentions, no superiority, no ritual detail.
- 'Enslaved Africans' replacement keeps UNESCO capoeira-circle fact; Salvador kept no slave-trade content.
- Beef/pork/feijoada/jiaozi/pasty/brisket, 'drunk' (tea), pine smoke, Barakah smoke-free line: food/daily-life, not alcohol-centric or health claims.
- Transplant heart (Red Rock), Gardasil (Whitsundays), Salk/Sabin-adjacent polio 'sugar cubes' (US genius), Fleming mould: celebrated medicine/science, not sensitive-health framing.
- 'First' as bare engineering/science record kept: underground railway, commercial Moon landing, internet message, cochlear implant, cervical-vaccine 'first', Zhang Heng seismoscope, DeepSeek open model, Tower Bridge seesaw. Removed only where 'first' ranked nations (Chandrayaan 'first of all nations', Barakah 'Arab world's first', museum 'first').
- 'Largest/biggest/most' kept only for nature or neutral engineering records (reef project, bay, forest, arch, power station when built, device counts, lake depth). Removed for peoples/rankings (squash rankings, basilica size, chipmaker, charity dollars, World Cups, planemaker, G20).
- Iguacu 'two nations, no fence, water never asked which side': kept, pro-unity border framing.
- Operation Solomon airlift (IL diversity), Haifa terraces, Druze/Circassian lines, Haiti/Philippines aid, Uyghur/Tibetan language lines, prayer flags over high passes as mountain scenery: kept as warm coexistence; only the Pakistan instrument line, the Ukraine field-hospital lines and the Security-Council peacekeeper line were rewritten because they name a provocative country or a war context.
- Sydney 'Brandy' game, meghalaya/fatehpur game shouts, 'Shout the three words', ceilidh 'shout', milk-bar 'shout', 'fast feet/corners', 'third stop/helping/Thursday', 'crowns' (Miss/carnival/queen-of-flowers), 'king' (sphinx/lion/ibex 'tiny kings'), 'queen' (harvest date festival context removed anyway), 'champions' (surf/marble/playground): game or lens words, not alcohol/rankings/royalty.
- 'Poor' kept only inside 'poor tropical soils'→fixed; all other poor/poverty lines rewritten. 'Hunger' kept only in apolitical kindness lines (langar 'hunger never keeps office hours', punjab kindness 'hunger never checks your name').
