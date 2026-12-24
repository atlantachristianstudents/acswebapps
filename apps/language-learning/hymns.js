// Hymn learning data + lawful sources.
// Built-in hymns are ORIGINAL practice hymns written for this app, aligned
// line-by-line across English + all seven languages, so vocabulary and
// sing-along work offline with no copyrighted lyrics bundled.
// Real hymnal hymns: hymnal.net terms forbid copying/scraping/republishing
// its lyrics or data in another app, so this app only LINKS OUT there
// (search by number/title; prefixes like f3 = French 3, c1 = Chinese 1).
// Songbase (songbase.life) is the catalog ACS Web Apps' Songbook/Show Songs
// already sync user-initiated; Hymns mode can sync that same catalog into
// this device's IndexedDB on tap and search it locally. Users can also
// paste/import hymns they have rights to use; imports stay on-device.
window.HYMN_SOURCES = {
  hymnalNet: "https://www.hymnal.net/",
  hymnalTerms: "https://www.hymnal.net/en/terms",
  songbaseApi: "https://songbase.life/api/v2/app_data",
  showSongs: "../show-songs/",
  songbook: "../songs/"
};
window.HYMN_DATA = [
  { id: "practice-1", number: "P1", kind: "practice",
    title: { en: "Morning Praise (practice)", fr: "Louange du matin", es: "Alabanza de la mañana", de: "Morgenlob", ko: "아침 찬송", zh: "清晨赞美", el: "Πρωινὴ αἴνεσις", he: "שִׁיר בֹּקֶר" },
    lines: {
      en: ["We praise the Lord in the morning light,", "His grace is new and His love is bright;", "We open our hearts and sing His name,", "Today and forever, He is the same."],
      fr: ["Nous louons le Seigneur au matin,", "Sa grâce est nouvelle, Son amour est grand ;", "Nous ouvrons nos cœurs et chantons Son nom,", "Aujourd'hui et toujours, Il est le même."],
      es: ["Alabamos al Señor en la mañana,", "Su gracia es nueva y grande Su amor;", "Abrimos el corazón y cantamos Su nombre,", "Hoy y por siempre, Él es el mismo."],
      de: ["Wir loben den Herrn am Morgenlicht,", "Seine Gnade ist neu, Seine Liebe ist groß;", "Wir öffnen das Herz und singen Seinen Namen,", "Heute und ewig bleibt Er derselbe."],
      ko: ["아침 빛 가운데 주님을 찬송해요,", "그분의 은혜는 새롭고 사랑은 커요;", "마음을 열고 그 이름을 노래해요,", "오늘도 영원히 그분은 같으세요."],
      zh: ["清晨我们赞美主，", "祂的恩典常新，祂的爱何等大；", "我们敞开心，歌唱祂的名，", "今日直到永远，祂永不改变。"],
      el: ["Αἰνοῦμεν τὸν κύριον τὸ πρωί,", "ἡ χάρις αὐτοῦ καινή, ἡ ἀγάπη μεγάλη·", "ἀνοίγομεν τὰς καρδίας καὶ ᾄδομεν τὸ ὄνομα αὐτοῦ,", "σήμερον καὶ εἰς τὸν αἰῶνα ὁ αὐτός ἐστιν."],
      he: ["נְהַלֵּל אֶת־יְהוָה בַּבֹּקֶר,", "חַסְדּוֹ חָדָשׁ וְאַהֲבָתוֹ גְּדוֹלָה;", "נִפְתַּח לִבֵּנוּ וְנָשִׁיר שְׁמוֹ,", "הַיּוֹם וּלְעוֹלָם הוּא הוּא."] } },
  { id: "practice-2", number: "P2", kind: "practice",
    title: { en: "Grace and Peace (practice)", fr: "Grâce et paix", es: "Gracia y paz", de: "Gnade und Friede", ko: "은혜와 평강", zh: "恩典与平安", el: "Χάρις καὶ εἰρήνη", he: "חֶסֶד וְשָׁלוֹם" },
    lines: {
      en: ["Grace and peace from God our Father,", "Life and light in Christ the Son;", "By the Spirit we are gathered,", "Many members, yet we are one."],
      fr: ["Grâce et paix de Dieu notre Père,", "Vie et lumière en Christ le Fils ;", "Par l'Esprit nous sommes rassemblés,", "Beaucoup de membres, mais nous sommes un."],
      es: ["Gracia y paz de Dios nuestro Padre,", "Vida y luz en Cristo el Hijo;", "Por el Espíritu somos reunidos,", "Muchos miembros, pero somos uno."],
      de: ["Gnade und Friede von Gott, dem Vater,", "Leben und Licht in Christus, dem Sohn;", "Durch den Geist sind wir versammelt,", "Viele Glieder, doch wir sind eins."],
      ko: ["하나님 아버지께 은혜와 평강,", "아들 그리스도 안에 생명과 빛;", "성령으로 우리는 모였어요,", "많은 지체지만 우리는 하나예요."],
      zh: ["恩典平安从父神而来，", "生命与光在子基督里；", "藉着圣灵我们聚集，", "肢体虽多，我们仍是一。"],
      el: ["Χάρις καὶ εἰρήνη ἀπὸ θεοῦ πατρός,", "ζωὴ καὶ φῶς ἐν Χριστῷ τῷ υἱῷ·", "διὰ τοῦ πνεύματος συνηγμένοι ἐσμέν,", "πολλὰ μέλη, ἀλλὰ ἓν ἐσμεν."],
      he: ["חֶסֶד וְשָׁלוֹם מֵאֵת אֱלֹהִים אָבִינוּ,", "חַיִּים וְאוֹר בַּמָּשִׁיחַ הַבֵּן;", "בְּרוּחַ נִקְבַּצְנוּ יַחַד,", "אֵבָרִים רַבִּים, אַךְ אֶחָד אֲנַחְנוּ."] } },
  { id: "practice-3", number: "P3", kind: "practice",
    title: { en: "Together in His Name (practice)", fr: "Ensemble en Son nom", es: "Juntos en Su nombre", de: "Zusammen in Seinem Namen", ko: "그 이름으로 함께", zh: "同聚祂名里", el: "Ὁμοῦ ἐν τῷ ὀνόματι αὐτοῦ", he: "יַחַד בִּשְׁמוֹ" },
    lines: {
      en: ["Together in His name we meet,", "Brothers and sisters, hearts made sweet;", "We pray and sing and share His word,", "Until every heart has heard."],
      fr: ["Ensemble en Son nom nous nous réunissons,", "Frères et sœurs, les cœurs pleins de douceur ;", "Nous prions, chantons, partageons Sa parole,", "Jusqu'à ce que chaque cœur entende."],
      es: ["Juntos en Su nombre nos reunimos,", "Hermanos y hermanas, corazones dulces;", "Oramos, cantamos, compartimos Su palabra,", "Hasta que todo corazón escuche."],
      de: ["Zusammen in Seinem Namen treffen wir uns,", "Brüder und Schwestern, Herzen voll Süße;", "Wir beten, singen, teilen Sein Wort,", "Bis jedes Herz es gehört hat."],
      ko: ["그 이름으로 우리는 함께 모여요,", "형제자매들, 마음이 달콤해요;", "기도하고 노래하며 말씀을 나눠요,", "모든 마음이 들을 때까지요."],
      zh: ["我们同聚在祂名里，", "弟兄姊妹，心中甘甜；", "我们祷告歌唱，分享祂的话，", "直到每颗心都听见。"],
      el: ["Ὁμοῦ ἐν τῷ ὀνόματι αὐτοῦ συναντώμεθα,", "ἀδελφοὶ καὶ ἀδελφαί, καρδίαι γλυκεῖαι·", "προσευχόμεθα, ᾄδομεν, μερίζομεν τὸν λόγον αὐτοῦ,", "ἕως πᾶσα καρδία ἀκούσῃ."],
      he: ["יַחַד בִּשְׁמוֹ נִתְאַסֵּף,", "אַחִים וַאֲחָיוֹת, לֵב מָתוֹק;", "נִתְפַּלֵּל, נָשִׁיר, נְחַלֵּק דְּבָרוֹ,", "עַד שֶׁכָּל־לֵב יִשְׁמַע."] } }
];
