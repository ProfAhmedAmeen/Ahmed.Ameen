/* Citation Finder — suggests which of Ahmed Ameen's works a researcher can cite, and where.
   Step 1: title / topic / abstract  ->  relevant works (Scopus-indexed first) with the section and a sentence to cite.
   Step 2: full draft (paste or .docx/.txt)  ->  the exact sentences where each work fits, with the citation inserted.
   Everything runs in the visitor's browser: no text is sent anywhere. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ------------------------------------------------------------------ UI strings
  const STR = {
    en: {
      nav_finder: "Cite Finder", cf_cta: "Find what to cite in your paper",
      cf_kicker: "For researchers · free tool", cf_title: "Writing a paper? Find what to cite, and exactly where",
      cf_lead: "Enter your research topic, title or abstract. You get the most relevant peer-reviewed studies to cite, Scopus-indexed first, with the section where each one fits and a ready sentence with its citation. Then paste your full draft to see the exact sentences where each citation belongs.",
      cf_privacy: "Private by design: your text is analysed inside your own browser and is never uploaded or stored.",
      cf_step1: "Your topic", cf_step2: "Your draft", cf_step3: "Cite with confidence",
      cf_l_title: "Working title", cf_ph_title: "e.g. Ottoman mosques and their inscriptions in Thrace",
      cf_l_abs: "Topic or abstract", cf_ph_abs: "Paste your abstract, research questions or a short description of your study (English or Arabic)…",
      cf_l_kw: "Keywords (optional)", cf_ph_kw: "e.g. waqf, madrasa, Cairo, inscriptions",
      cf_go: "Suggest studies to cite", cf_example: "Try an example", cf_skip: "Already have a full draft? Go straight to step 2",
      cf_need: "Please write a title, a topic or an abstract first (at least a few words).",
      cf_res_title: "Studies to cite in your paper", cf_scopus_h: "Scopus-indexed studies", cf_other_h: "Further relevant studies",
      cf_other_note: "Fewer than three Scopus-indexed studies match your topic closely, so these are suggested as well.",
      cf_none: "No close match yet. Add a few specific keywords (a place, a period, a building type or a method) and try again, or browse the full list of publications.",
      cf_where: "Where to cite", cf_why: "Matches your text on", cf_sentence: "Suggested sentence",
      cf_copy_sent: "Copy sentence", cf_copy_ref: "Copy reference (APA)", cf_formats: "Other formats",
      cf_d_title: "Step 2 · Paste your complete draft", cf_d_lead: "Paste the full text, or upload a .docx or .txt file. You will see each sentence where one of these studies supports your argument, the citation to add, and a supporting sentence you may use.",
      cf_ph_draft: "Paste your draft here (introduction, literature review, discussion…)", cf_upload: "Upload .docx / .txt",
      cf_analyse: "Show me where to cite", cf_d_need: "Paste a draft of at least a few sentences first.",
      cf_d_res: "Where to cite in your draft", cf_d_sum: "{n} places to cite {w} studies ({s} Scopus-indexed).",
      cf_d_none: "No sentence in this draft matches the studies closely enough. Step 1 above still lists studies relevant to your topic.",
      cf_add: "Add", cf_support: "Supporting sentence you may add", cf_loc_para: "paragraph", cf_loc_sent: "sentence",
      cf_copy_draft: "Copy draft with citations", cf_copy_refs: "Copy reference list (APA)", cf_dl: "Download annotated draft (.txt)",
      cf_refs_h: "References to add", cf_file_err: "This file could not be read. Please paste the text instead.",
      cf_sec_bg: "Introduction or literature review", cf_sec_method: "Methods", cf_sec_disc: "Discussion",
      cf_generic: "For a related study, see", cf_strong: "Strong match", cf_good: "Good match", cf_copied: "Copied"
    },
    ar: {
      nav_finder: "اقتراح الاستشهادات", cf_cta: "اعرف ما تستشهد به في بحثك",
      cf_kicker: "للباحثين · أداة مجانية", cf_title: "تكتب بحثًا؟ اعرف ما تستشهد به وأين تضعه بالضبط",
      cf_lead: "اكتب موضوع بحثك أو عنوانه أو ملخصه، لتحصل على أقرب الدراسات المحكّمة إليه، بدءًا بالمفهرسة في Scopus، مع القسم الذي يناسب كل دراسة وجملة جاهزة بإحالتها. ثم الصق مسودتك كاملة لترى الجمل التي يُستحسن أن تضع عندها كل إحالة.",
      cf_privacy: "خصوصية تامة: يُحلَّل نصك داخل متصفحك فقط، ولا يُرفع إلى أي خادم ولا يُحفظ.",
      cf_step1: "موضوعك", cf_step2: "مسودتك", cf_step3: "استشهد بثقة",
      cf_l_title: "عنوان البحث", cf_ph_title: "مثال: المساجد العثمانية ونقوشها في تراقيا",
      cf_l_abs: "الموضوع أو الملخص", cf_ph_abs: "الصق ملخص بحثك أو أسئلته أو وصفًا موجزًا لدراستك (بالعربية أو الإنجليزية)…",
      cf_l_kw: "الكلمات المفتاحية (اختياري)", cf_ph_kw: "مثال: الوقف، المدارس، القاهرة، النقوش",
      cf_go: "اقترح دراسات للاستشهاد", cf_example: "جرّب مثالًا", cf_skip: "لديك مسودة كاملة؟ انتقل مباشرة إلى الخطوة الثانية",
      cf_need: "اكتب عنوانًا أو موضوعًا أو ملخصًا أولًا (بضع كلمات على الأقل).",
      cf_res_title: "دراسات تستشهد بها في بحثك", cf_scopus_h: "دراسات مفهرسة في Scopus", cf_other_h: "دراسات أخرى ذات صلة",
      cf_other_note: "عدد الدراسات المفهرسة في Scopus القريبة من موضوعك أقل من ثلاث، لذلك نقترح هذه أيضًا.",
      cf_none: "لا توجد مطابقة قريبة بعد. أضف كلمات مفتاحية محددة (مكانًا أو عصرًا أو نوع مبنى أو منهجًا) وأعد المحاولة، أو تصفح قائمة المنشورات كاملة.",
      cf_where: "أين تستشهد بها", cf_why: "تتفق مع نصك في", cf_sentence: "جملة مقترحة",
      cf_copy_sent: "انسخ الجملة", cf_copy_ref: "انسخ المرجع (APA)", cf_formats: "صيغ أخرى",
      cf_d_title: "الخطوة الثانية · الصق مسودتك كاملة", cf_d_lead: "الصق النص كاملًا أو ارفع ملف ‎.docx‎ أو ‎.txt‎، لترى كل جملة تدعمها إحدى هذه الدراسات، والإحالة التي تضيفها، وجملة داعمة يمكنك استخدامها.",
      cf_ph_draft: "الصق مسودتك هنا (المقدمة، الدراسات السابقة، المناقشة…)", cf_upload: "ارفع ملف ‎.docx‎ / ‎.txt‎",
      cf_analyse: "أرني أين أستشهد", cf_d_need: "الصق مسودة من بضع جمل على الأقل أولًا.",
      cf_d_res: "مواضع الاستشهاد في مسودتك", cf_d_sum: "{n} موضعًا للاستشهاد بـ {w} دراسة ({s} منها في Scopus).",
      cf_d_none: "لا توجد في هذه المسودة جملة قريبة بما يكفي من هذه الدراسات. وما زالت الخطوة الأولى أعلاه تعرض الدراسات ذات الصلة بموضوعك.",
      cf_add: "أضف", cf_support: "جملة داعمة يمكنك إضافتها", cf_loc_para: "الفقرة", cf_loc_sent: "الجملة",
      cf_copy_draft: "انسخ المسودة مع الإحالات", cf_copy_refs: "انسخ قائمة المراجع (APA)", cf_dl: "نزّل المسودة مع الملاحظات (‎.txt‎)",
      cf_refs_h: "مراجع تضيفها", cf_file_err: "تعذرت قراءة هذا الملف. الصق النص بدلًا من ذلك.",
      cf_sec_bg: "المقدمة أو الدراسات السابقة", cf_sec_method: "المنهج", cf_sec_disc: "المناقشة",
      cf_generic: "للاستزادة، انظر", cf_strong: "تطابق قوي", cf_good: "تطابق جيد", cf_copied: "تم النسخ"
    },
    el: {
      nav_finder: "Εύρεση παραπομπών", cf_cta: "Βρείτε τι να παραθέσετε στη μελέτη σας",
      cf_kicker: "Για ερευνητές · δωρεάν εργαλείο", cf_title: "Γράφετε μελέτη; Βρείτε τι να παραθέσετε και πού ακριβώς",
      cf_lead: "Γράψτε το θέμα, τον τίτλο ή την περίληψη της έρευνάς σας. Θα δείτε τις πιο σχετικές μελέτες, πρώτα όσες ευρετηριάζονται στο Scopus, την ενότητα όπου ταιριάζει η καθεμία και έτοιμη πρόταση με την παραπομπή. Έπειτα επικολλήστε ολόκληρο το κείμενό σας για να δείτε τις ακριβείς προτάσεις όπου ανήκει κάθε παραπομπή.",
      cf_privacy: "Απόλυτο απόρρητο: το κείμενό σας αναλύεται μόνο μέσα στον περιηγητή σας και δεν αποστέλλεται ούτε αποθηκεύεται.",
      cf_step1: "Το θέμα σας", cf_step2: "Το κείμενό σας", cf_step3: "Παραπομπές με σιγουριά",
      cf_l_title: "Τίτλος εργασίας", cf_ph_title: "π.χ. Οθωμανικά τεμένη και οι επιγραφές τους στη Θράκη",
      cf_l_abs: "Θέμα ή περίληψη", cf_ph_abs: "Επικολλήστε την περίληψη, τα ερευνητικά ερωτήματα ή μια σύντομη περιγραφή (αγγλικά ή αραβικά)…",
      cf_l_kw: "Λέξεις-κλειδιά (προαιρετικά)", cf_ph_kw: "π.χ. waqf, madrasa, Cairo, inscriptions",
      cf_go: "Προτείνετε μελέτες", cf_example: "Δοκιμάστε ένα παράδειγμα", cf_skip: "Έχετε ήδη πλήρες κείμενο; Πηγαίνετε κατευθείαν στο βήμα 2",
      cf_need: "Γράψτε πρώτα έναν τίτλο, ένα θέμα ή μια περίληψη (τουλάχιστον λίγες λέξεις).",
      cf_res_title: "Μελέτες για παραπομπή", cf_scopus_h: "Μελέτες στο Scopus", cf_other_h: "Άλλες σχετικές μελέτες",
      cf_other_note: "Λιγότερες από τρεις μελέτες του Scopus ταιριάζουν στενά με το θέμα σας, γι' αυτό προτείνονται και αυτές.",
      cf_none: "Δεν βρέθηκε στενή αντιστοιχία. Προσθέστε συγκεκριμένες λέξεις-κλειδιά (τόπο, περίοδο, τύπο κτιρίου ή μέθοδο) ή δείτε όλες τις δημοσιεύσεις.",
      cf_where: "Πού να την παραθέσετε", cf_why: "Ταιριάζει στο κείμενό σας σε", cf_sentence: "Προτεινόμενη πρόταση",
      cf_copy_sent: "Αντιγραφή πρότασης", cf_copy_ref: "Αντιγραφή αναφοράς (APA)", cf_formats: "Άλλες μορφές",
      cf_d_title: "Βήμα 2 · Επικολλήστε ολόκληρο το κείμενο", cf_d_lead: "Επικολλήστε το κείμενο ή ανεβάστε αρχείο .docx ή .txt για να δείτε κάθε πρόταση που στηρίζει μία από αυτές τις μελέτες, την παραπομπή και μια υποστηρικτική πρόταση.",
      cf_ph_draft: "Επικολλήστε εδώ το κείμενό σας…", cf_upload: "Ανέβασμα .docx / .txt",
      cf_analyse: "Δείξτε μου πού να παραθέσω", cf_d_need: "Επικολλήστε πρώτα ένα κείμενο λίγων προτάσεων.",
      cf_d_res: "Πού να βάλετε παραπομπές", cf_d_sum: "{n} σημεία για παραπομπή σε {w} μελέτες ({s} στο Scopus).",
      cf_d_none: "Καμία πρόταση του κειμένου δεν ταιριάζει αρκετά. Το βήμα 1 εξακολουθεί να δείχνει μελέτες σχετικές με το θέμα σας.",
      cf_add: "Προσθέστε", cf_support: "Υποστηρικτική πρόταση", cf_loc_para: "παράγραφος", cf_loc_sent: "πρόταση",
      cf_copy_draft: "Αντιγραφή κειμένου με παραπομπές", cf_copy_refs: "Αντιγραφή βιβλιογραφίας (APA)", cf_dl: "Λήψη σχολιασμένου κειμένου (.txt)",
      cf_refs_h: "Βιβλιογραφία προς προσθήκη", cf_file_err: "Το αρχείο δεν διαβάστηκε. Επικολλήστε το κείμενο.",
      cf_sec_bg: "Εισαγωγή ή βιβλιογραφική επισκόπηση", cf_sec_method: "Μεθοδολογία", cf_sec_disc: "Συζήτηση",
      cf_generic: "Βλ. σχετικά", cf_strong: "Ισχυρή αντιστοιχία", cf_good: "Καλή αντιστοιχία", cf_copied: "Αντιγράφηκε"
    }
  };

  // ------------------------------------------------------------------ text normalisation
  const norm = (s) => String(s || "").replace(/[ʿʾ’‘'`´ʼ]/g, "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/ـ/g, "").replace(/[آأإٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const AR = /[؀-ۿ]/;
  const arStem = (w) => {
    if (w.length > 4) for (const pre of ["وال", "بال", "كال", "فال", "لل", "ال"]) if (w.startsWith(pre) && w.length - pre.length >= 3) { w = w.slice(pre.length); break; }
    if (w.length > 5) for (const suf of ["ات", "ون", "ين", "يه", "ها"]) if (w.endsWith(suf)) { w = w.slice(0, -suf.length); break; }
    if (w.length > 4 && /[هي]$/.test(w)) w = w.slice(0, -1);
    return w;
  };
  const enStem = (w) => {
    if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
    if (w.length > 4 && /(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
    return w;
  };
  const STOP = new Set((
    "the a an and or of in on at to for from by with as is are was were be been being this that these those it its their there which who whom whose into than then also such not no nor but can may might will would should could has have had do does did about over under between within without during through upon our we they he she his her them us i my me you your one two three first second some more most other others each any all both very much many well how what when where why while however therefore thus hence although though because since via per et al eg ie etc fig figure table section chapter page pp vol paper study studies research article articles analysis approach based case aim aims present presents show shows shown result results conclusion introduction discussion method methods data new using use used work works author authors today yet only long often several make made stand still even just like known since among across around early late large small great main major important" +
    " في من على الى عن مع هذا هذه ذلك تلك التي الذي الذين و او ثم كما كان كانت يكون تكون بين حتى عند كل بعض اي لا ما لم لن قد هو هي هم هن نحن ان انه انها ضمن خلال حول منذ عبر لدي غير الي علي ايضا وقد فقد كذلك لذلك حيث اذ اذا لكن بل التي اللذين هناك هنا مدي دراسه الدراسه بحث البحث هدف يهدف تهدف المقال الورقه منهج نتايج"
  ).split(" ").map(norm));
  function tokens(text) {
    const out = [];
    for (const w of norm(text).split(" ")) {
      if (w.length < 2 || /^\d+$/.test(w) || STOP.has(w)) continue;
      const s = AR.test(w) ? arStem(w) : enStem(w);
      if (s.length >= 2 && !STOP.has(s)) out.push([s, w]);
    }
    return out;
  }

  // ------------------------------------------------------------------ bilingual concepts
  // id | English variants | Arabic variants  (matched on stemmed text, so plural/definite forms are covered)
  const CONCEPTS = `mosque|mosque,masjid,cami,camii,jami,jamia|مسجد,مساجد,جامع,جوامع
madrasa|madrasa,madrasah,madrassa,medrese,medresa,college of law|مدرسه,مدارس
waqf|waqf,awqaf,vakif,vakf,endowment,pious foundation,waqfiyya,vakfiye,waqf deed|وقف,اوقاف,وقفيه,وقفيات,حجه وقف,محبس
inscription|inscription,epigraphy,epigraphic,epigraph,kitabe,graffiti|نقش,نقوش,كتابات,كتابه اثريه,كتابات اثريه,علم النقوش
foundinscr|foundation inscription,dedicatory inscription,building inscription,construction text|نقش تاسيسي,نقش انشايي,نصوص انشاء,نقوش انشاييه
quran|quran,koran,quranic,verse,verses|قران,قراني,قرانيه,ايه,ايات,سوره
calligraphy|calligraphy,calligraphic,script,thuluth,naskh,kufic,celi|خط,خطوط,خطاط,الثلث,النسخ,الكوفي
colour|colour,color,colours,colors,polychrome,red,pigment|لون,الوان,الاحمر,ملون
ottoman|ottoman,osmanli,turkish|عثماني,عثمانيه,عثمانيين,الدوله العثمانيه,الترك
greece|greece,greek,hellenic,hellas|يونان,اليونان,يوناني
balkans|balkan,balkans,rumelia,southeast europe,south eastern europe|بلقان,البلقان,الروملي
thrace|thrace,didymoteicho,didymoteichon,dimetoka,komotini,xanthi,edirne|تراقيا,ديموتيكا,ادرنه
macedonia|macedonia,serres,drama,kavala,thessaloniki,salonica|مقدونيا,سيرس,دراما,قوله,سالونيك,ثيسالونيكي
crete|crete,ierapetra,chania,rethymno,heraklion|كريت,اقريطش
athens|athens,acropolis|اثينا,الاكروبول
lesbos|lesbos,mytilene,midilli|لسبوس,ميتيليني,مدللي
mamluk|mamluk,mamlouk,mameluke|مملوك,مماليك,مملوكي,المماليك
ayyubid|ayyubid,ayyubids,saladin,salah al din|ايوبي,ايوبيه,الايوبيين,صلاح الدين
seljuq|seljuq,seljuk,saljuq,buyid|سلجوق,سلاجقه,سلجوقي,البويهيين
ghaznavid|ghaznavid,ghazni,mahmud of ghazni,sabuktakin,sebuktigin|غزنوي,الغزنويين,سبكتكين,محمود الغزنوي
mongol|mongol,mongols,ilkhanid,ilkhanate,chagatai,chaghatayid,timurid|مغول,المغول,ايلخاني,الايلخانيين,جغتاي
byzantine|byzantine,byzantium,post byzantine|بيزنطي,بيزنطيه,البيزنطيين
christian|church,churches,basilica,coptic,early christian,monastery,convent,liturgy|كنيسه,كنايس,بازيليكا,قبطي,قبطيه,دير,اديره,طقوس
cairo|cairo,fustat,qahira|القاهره,الفسطاط,قاهره
alexandria|alexandria|الاسكندريه
damascus|damascus|دمشق,الشام
egypt|egypt,egyptian|مصر,مصري,مصريه
syria|syria,levant,bilad al sham|سوريا,سوريه,بلاد الشام
libya|libya,ghadames,tripoli|ليبيا,غدامس,طرابلس
gulf|uae,emirates,united arab emirates,gulf,arabian peninsula,fujairah,oman,sharjah|الامارات,الخليج,الجزيره العربيه,الفجيره,عمان
china|china,chinese,quanzhou,zayton|الصين,صيني,تشوانتشو
iran|iran,persia,persian,khurasan,nishapur,tabriz|ايران,فارس,خراسان,نيسابور,تبريز
centralasia|central asia,transoxiana,bukhara,samarkand|اسيا الوسطي,ما وراء النهر,بخاري,سمرقند
africa|africa,african,west africa,sahel|افريقيا,افريقي,غرب افريقيا
manuscript|manuscript,manuscripts,codex,colophon|مخطوط,مخطوطات,مخطوطه
amulet|amulet,talisman,talismanic,amuletic,magic|تميمه,تمايم,طلسم,طلاسم,حجاب,السحر
material|spectroscopy,ftir,raman,xrf,sem,pigment,ink,dye,paper,material analysis,characterisation,characterization|تحليل طيفي,الاحبار,حبر,اصباغ,صبغات,الورق,تحليل المواد
conservation|conservation,restoration,preservation,conservator,deterioration|ترميم,صيانه,حفظ,تلف
numismatics|coin,coins,coinage,numismatic,numismatics,dinar,dirham,mint,mints|نقود,مسكوكات,عمله,دينار,دنانير,درهم,دراهم,دار الضرب,سكه
traveller|traveller,traveler,travellers,travelers,travel account,evliya,celebi,seyahatname|رحاله,الرحاله,رحلات,اوليا جلبي,سياحتنامه
house|house,houses,residence,residential,domestic,dwelling,vernacular|بيت,بيوت,منزل,منازل,سكني,العمارة السكنيه,دور
palace|palace,palaces|قصر,قصور
market|bedesten,bezistan,market,bazaar,covered market,commercial,trade,caravanserai,khan|بدستان,سوق,اسواق,تجاري,تجاره,خان,وكاله
patronage|patron,patrons,patronage,founder,founders,sponsor|منشي,المنشي,منشييه,راعي,رعايه
chronology|dating,date,chronology,chronological|تاريخ الانشاء,تاريخ,تاريخيه,التاريخ
plan|plan,layout,typology,ground plan,planning|تخطيط,مسقط,طراز
minaret|minaret,minarets|ميذنه,ماذن,ميذنه
urban|urban,city,cities,town,towns,topography,urbanism|عمران,عمراني,مدينه,مدن,خطط
documents|archive,archival,archives,document,documents,court records,sijill,defter|ارشيف,وثايق,وثيقه,سجلات,سجلات المحاكم,دفاتر
historiography|historiography,chronicle,chronicles,historian,historians|حوليات,مورخ,مورخون,التاريخ الاسلامي,كتب التاريخ
transmission|transmission,audition,samaat,ijaza,hadith|سماعات,سماع,اجازه,اجازات,الحديث,روايه
tourism|tourism,tourist,tourists,visitor,destination|سياحه,سياحي,سياح,زوار,الوجهات
robotics|robot,robots,robotics,artificial intelligence,automation|روبوت,روبوتات,الذكاء الاصطناعي,اتمته
law|law,legislation,legal,regulation|قانون,تشريع,تشريعات,قانوني
quantitative|quantitative,statistics,statistical,inventory,survival|كمي,احصاء,احصايي,حصر
reuse|reuse,conversion,converted,adaptive reuse|اعاده استخدام,تحويل
multilingual|bilingual,trilingual,multilingual|ثنايي اللغه,ثلاثي اللغه,متعدد اللغات
titles|title,titles,rank,ranks,protocol,blazon|لقب,القاب,رتب,رنوك
heritage|heritage,monument,monuments,antiquities,archaeology,archaeological|تراث,اثار,اثري,اثريه,معالم
architecture|architecture,architectural,building,buildings|عماره,معماري,معماريه,مباني,مبني,منشات`;
  const CONC = CONCEPTS.trim().split("\n").map((line) => {
    const [id, en, ar] = line.split("|");
    const vars = [...en.split(","), ...(ar || "").split(",")].map((v) => tokens(v).map((x) => x[0]).join(" ")).filter(Boolean);
    return { id, label: { en: en.split(",")[0], ar: (ar || "").split(",")[0] }, vars: [...new Set(vars)] };
  });
  const CONC_BY_ID = Object.fromEntries(CONC.map((c) => [c.id, c]));

  // features of a text: stemmed tokens + "#concept" ids, with counts; plus surface forms for explanations
  function features(text, w = 1, into = { tf: {}, len: 0, surf: {} }) {
    const tk = tokens(text);
    const line = " " + tk.map((x) => x[0]).join(" ") + " ";
    for (const [s, raw] of tk) { into.tf[s] = (into.tf[s] || 0) + w; into.len += w; if (!into.surf[s]) into.surf[s] = raw; }
    for (const c of CONC) for (const v of c.vars) if (line.includes(" " + v + " ")) { const k = "#" + c.id; into.tf[k] = (into.tf[k] || 0) + w; into.len += w; break; }
    return into;
  }

  // ------------------------------------------------------------------ index
  let IDX = null, CF = null;
  const site = () => window.SITE;
  const lang = () => site()?.lang || document.documentElement.lang || "en";
  const T = (k) => STR[lang()]?.[k] ?? STR.en[k] ?? k;

  function buildIndex() {
    const S = site(); if (!S?.PUBS?.length || !CF) return null;
    const extra = new Map();
    for (const x of CF.works) { if (x.doi) extra.set("d:" + x.doi, x); extra.set("t:" + norm(x.title), x); }
    const docs = S.PUBS.map((p) => {
      const x = extra.get("d:" + (p.doi || "").toLowerCase()) || extra.get("t:" + norm(p.title)) || { claims: [], kw: "", kw_ar: "" };
      const f = { tf: {}, len: 0, surf: {} };
      features(p.title, 3, f);
      features([(p.tags || []).join(" "), x.kw, x.kw_ar].join(" "), 2, f);
      features([p.theme, p.region, p.evidence].filter((v) => v && v !== "—" && v !== "Other").join(" "), 1, f);
      features([p.why?.cite, p.why?.method, p.why?.question].filter(Boolean).join(" "), 1, f);
      x.claims.forEach((c) => features(c.en + " " + c.ar, 1, f));
      const claims = x.claims.map((c) => ({ ...c, f: features(c.en + " " + c.ar) }));
      return { p, f, claims };
    });
    const df = {};
    docs.forEach((d) => Object.keys(d.f.tf).forEach((k) => (df[k] = (df[k] || 0) + 1)));
    const N = docs.length, idf = {};
    for (const k in df) idf[k] = Math.log(1 + (N - df[k] + 0.5) / (df[k] + 0.5));
    const avg = docs.reduce((a, d) => a + d.f.len, 0) / N;
    return { docs, idf, avg, N };
  }

  const K1 = 1.2, B = 0.6;
  function score(q, d) {
    let s = 0; const hits = [];
    for (const k in q.tf) {
      const tf = d.f.tf[k]; if (!tf) continue;
      const g = (IDX.idf[k] || 0) * (k[0] === "#" ? 2 : 1) * (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * d.f.len / IDX.avg));
      s += g; hits.push([k, g]);
    }
    hits.sort((a, b) => b[1] - a[1]);
    return { s, hits };
  }
  function bestClaim(q, d, prefer) {
    let best = null, bs = -1;
    d.claims.forEach((c) => {
      let s = 0; for (const k in q.tf) if (c.f.tf[k]) s += (IDX.idf[k] || 0) * (k[0] === "#" ? 2 : 1);
      if (c.s === prefer) s += 0.3;
      if (s > bs) { bs = s; best = c; }
    });
    return best;
  }
  const hitLabel = (k, q) => {
    if (k[0] === "#") { const c = CONC_BY_ID[k.slice(1)]; return lang() === "ar" ? c.label.ar || c.label.en : c.label.en; }
    return q.surf[k] || k;
  };

  // ------------------------------------------------------------------ citations
  function inText(p, ar) {
    const S = site();
    const fam = (n) => (AR.test(n) ? n.trim().split(/\s+/).pop() : S.nameParts(n).family);
    const a = (p.authors || "").split(/;\s*/).map((x) => x.trim()).filter(Boolean).map(fam);
    const y = p.year || "n.d.";
    const who = a.length > 2 ? `${a[0]} et al.` : a.length === 2 ? `${a[0]} & ${a[1]}` : a[0] || "Ameen";
    return `${who}, ${y}`;   // APA in-text form, also inside Arabic text (names stay in Latin script)
  }
  // APA: several works in one parenthesis, alphabetical; same author -> "Ameen, 2019, 2020"
  function joinCites(list) {
    const groups = new Map();
    [...new Set(list)].sort((a, b) => a.localeCompare(b)).forEach((c) => {
      const i = c.lastIndexOf(", "); const who = c.slice(0, i), y = c.slice(i + 2);
      groups.set(who, [...(groups.get(who) || []), y]);
    });
    return [...groups].map(([who, ys]) => `${who}, ${ys.join(", ")}`).join("; ");
  }
  const apa = (p) => site().FORMATS.APA(p);
  const sentenceFor = (claim, p, ar, fallback) => {
    const cite = inText(p, ar);
    if (claim) return `${ar ? claim.ar : claim.en} (${cite}).`;
    return `${fallback} ${p.title} (${cite}).`;
  };

  // ------------------------------------------------------------------ step 1: topic
  let lastTopic = null;
  function suggest(text) {
    const q = features(text);
    if (Object.keys(q.tf).length < 2) return null;
    const ranked = IDX.docs.map((d) => ({ d, ...score(q, d) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s);
    const top = ranked[0]?.s || 0;
    const thr = Math.max(4.5, top * 0.32);
    const rel = ranked.filter((r) => r.s >= thr && r.hits.length >= 2);
    const sc = rel.filter((r) => r.d.p.scopus).slice(0, 6);
    const other = sc.length < 3 ? rel.filter((r) => !r.d.p.scopus).slice(0, 5) : [];
    return { q, sc, other, top };
  }

  function card(r, q, ar, idx) {
    const S = site(), p = r.d.p, esc = S.esc;
    const claim = bestClaim(q, r.d, "bg");
    const sec = claim ? claim.s : "bg";
    const sent = sentenceFor(claim, p, ar, T("cf_generic"));
    const link = p.doi ? `https://doi.org/${p.doi}` : p.url;
    const strong = r.s >= Math.max(9, lastTopic?.top * 0.6 || 0);
    return `<li class="card cf-card">
      <div class="cf-card__top">
        ${p.scopus ? `<span class="pill pill--sm pill--scopus">Scopus</span>` : ""}
        <span class="pill pill--sm cf-match ${strong ? "is-strong" : ""}">${esc(T(strong ? "cf_strong" : "cf_good"))}</span>
        <span class="muted small">${esc(p.year || "")}</span>
      </div>
      <h4 class="cf-card__title" dir="auto">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}</h4>
      <p class="muted small" dir="auto">${esc(p.authors)}${p.venue ? " · " + esc(p.venue) : ""}</p>
      <dl class="cf-card__dl">
        <dt>${esc(T("cf_where"))}</dt><dd><b>${esc(T("cf_sec_" + sec))}</b></dd>
        <dt>${esc(T("cf_why"))}</dt><dd>${chips(r.hits, q)}</dd>
        <dt>${esc(T("cf_sentence"))}</dt><dd><blockquote class="cf-sent" dir="${ar ? "rtl" : "ltr"}">${esc(sent)}</blockquote></dd>
      </dl>
      <div class="cf-card__actions">
        <button class="btn btn--sm btn--primary" type="button" data-cf-copy="${esc(sent)}">${esc(T("cf_copy_sent"))}</button>
        <button class="btn btn--sm" type="button" data-cf-copy="${esc(apa(p))}">${esc(T("cf_copy_ref"))}</button>
        <button class="btn btn--sm" type="button" data-cf-cite="${idx}">${esc(T("cf_formats"))}</button>
      </div></li>`;
  }

  let shown = [];
  function renderTopic() {
    const box = $("#cfResults"); if (!box || !lastTopic) return;
    const { res, ar } = lastTopic, esc = site().esc;
    shown = [];
    if (!res || (!res.sc.length && !res.other.length)) {
      box.innerHTML = `<div class="card cf-empty"><p>${esc(T("cf_none"))}</p><a class="btn btn--sm" href="#publications">${esc(site().t("nav_pubs"))}</a></div>`;
    } else {
      const list = (rs) => rs.map((r) => { shown.push(r.d.p); return card(r, res.q, ar, shown.length - 1); }).join("");
      box.innerHTML = `<h3 class="cf-h">${esc(T("cf_res_title"))}</h3>
        ${res.sc.length ? `<h4 class="cf-sub"><span class="pill pill--sm pill--scopus">Scopus</span> ${esc(T("cf_scopus_h"))}</h4><ol class="cf-list">${list(res.sc)}</ol>` : ""}
        ${res.other.length ? `<h4 class="cf-sub">${esc(T("cf_other_h"))}</h4><p class="muted small">${esc(T("cf_other_note"))}</p><ol class="cf-list">${list(res.other)}</ol>` : ""}`;
    }
    $("#cfDraftBox").hidden = false;
  }

  // ------------------------------------------------------------------ step 2: draft
  function splitDraft(text) {
    const paras = text.replace(/\r/g, "").split(/\n\s*\n|\n(?=\S)/).map((s) => s.trim()).filter(Boolean);
    let heading = "", pi = 0; const out = [];
    for (const para of paras) {
      const isHead = para.length < 90 && !/[.!?؟:]$/.test(para) && para.split(/\s+/).length <= 10;
      if (isHead) { heading = para.replace(/^[\d.\s-]+/, ""); continue; }
      pi++;
      const sents = para.match(/[^.!?؟]+(?:[.!?؟]+["”’)\]]*|$)/g) || [para];
      sents.map((s) => s.trim()).filter(Boolean).forEach((s, si) => out.push({ heading, pi, si: si + 1, text: s }));
    }
    return out;
  }

  let lastDraft = null;
  const groupBySentence = (keep) => { const m = new Map(); keep.forEach((c) => m.set(c.i, [...(m.get(c.i) || []), c])); return [...m.values()]; };
  // match reasons worth showing: concepts first, then distinctive words
  const chips = (hits, q) => hits.filter(([k]) => k[0] === "#" || (IDX.idf[k] || 0) > 1.6).slice(0, 5)
    .map(([k]) => `<span class="cf-chip">${site().esc(hitLabel(k, q))}</span>`).join("");
  function analyse(text) {
    const sents = splitDraft(text);
    const cands = [];
    sents.forEach((st, i) => {
      const q = features(st.text);
      if (Object.keys(q.tf).length < 3) return;
      const rs = IDX.docs.map((d) => ({ d, ...score(q, d) })).filter((r) => r.s >= 6 && r.hits.length >= 2 && r.hits.some(([k]) => k[0] === "#" || (IDX.idf[k] || 0) > 2.2));
      if (!rs.length) return;
      rs.sort((a, b) => b.s - a.s);
      const best = rs[0].s;
      // a Scopus work is "relevant" here only if it is close to the best match for this sentence;
      // Scopus first, and only when none is relevant, the best other work
      const sc = rs.filter((r) => r.d.p.scopus && r.s >= Math.max(6, best * 0.7));
      const pick = sc.length ? sc.slice(0, 2) : rs.slice(0, 1);
      pick.forEach((r) => cands.push({ i, st, q, r }));
    });
    // each work at most twice, at its best-matching sentences; at most 30 suggestions overall
    const byWork = new Map();
    cands.sort((a, b) => b.r.s - a.r.s).forEach((c) => {
      const k = c.r.d.p; const n = byWork.get(k) || 0;
      if (n < 2) { byWork.set(k, n + 1); c.keep = true; }
    });
    const keep = cands.filter((c) => c.keep).slice(0, 30).sort((a, b) => a.i - b.i || b.r.s - a.r.s);
    return { sents, keep };
  }

  function citedDraft(res) {
    const by = new Map();
    res.keep.forEach((c) => { const ar = AR.test(c.st.text); const arr = by.get(c.i) || []; arr.push(inText(c.r.d.p, ar)); by.set(c.i, arr); });
    let prevPi = 0, prevHead = "", out = "";
    res.sents.forEach((st, i) => {
      if (st.heading !== prevHead) { out += (out ? "\n\n" : "") + st.heading + "\n"; prevHead = st.heading; prevPi = 0; }
      if (st.pi !== prevPi) { out += prevPi ? "\n\n" : "\n"; prevPi = st.pi; } else out += " ";
      let s = st.text;
      const cites = by.get(i);
      if (cites) {
        const ins = ` (${joinCites(cites)})`;
        s = /[.!?؟]["”’)\]]*$/.test(s) ? s.replace(/([.!?؟]["”’)\]]*)$/, ins + "$1") : s + ins;
      }
      out += s;
    });
    return out.trim();
  }

  function renderDraft() {
    const box = $("#cfDraftResults"); if (!box || !lastDraft) return;
    const S = site(), esc = S.esc, res = lastDraft;
    if (!res.keep.length) { box.innerHTML = `<div class="card cf-empty"><p>${esc(T("cf_d_none"))}</p></div>`; return; }
    const works = [...new Set(res.keep.map((c) => c.r.d.p))];
    const nSc = works.filter((p) => p.scopus).length;
    const sum = T("cf_d_sum").replace("{n}", groupBySentence(res.keep).length).replace("{w}", works.length).replace("{s}", nSc);
    box.innerHTML = `<h3 class="cf-h">${esc(T("cf_d_res"))}</h3>
      <p class="cf-sum">${esc(sum)}</p>
      <div class="cf-tools">
        <button class="btn btn--sm btn--primary" type="button" id="cfCopyDraft">${esc(T("cf_copy_draft"))}</button>
        <button class="btn btn--sm" type="button" id="cfCopyRefs">${esc(T("cf_copy_refs"))}</button>
        <button class="btn btn--sm" type="button" id="cfDl">${esc(T("cf_dl"))}</button>
      </div>
      <ol class="cf-spots">${groupBySentence(res.keep).map((g) => {
        const st = g[0].st, ar = AR.test(st.text);
        const loc = [st.heading, `${T("cf_loc_para")} ${st.pi}`, `${T("cf_loc_sent")} ${st.si}`].filter(Boolean).join(" › ");
        const quote = st.text.length > 320 ? st.text.slice(0, 300) + "…" : st.text;
        const cite = joinCites(g.map((c) => inText(c.r.d.p)));
        return `<li class="card cf-spot">
          <div class="cf-spot__loc">${esc(loc)}</div>
          <blockquote class="cf-quote" dir="auto">${esc(quote)} <mark class="cf-ins">${esc(T("cf_add"))}: (${esc(cite)})</mark></blockquote>
          ${g.map((c) => {
            const p = c.r.d.p, claim = bestClaim(c.q, c.r.d, "bg"), support = claim ? sentenceFor(claim, p, ar) : "";
            return `<div class="cf-spot__work">
              <p class="small" dir="auto">${p.scopus ? `<span class="pill pill--sm pill--scopus">Scopus</span> ` : ""}<b>${esc(p.title)}</b> <span class="muted">· ${esc(p.venue || "")} ${esc(p.year || "")}</span></p>
              <p class="small muted">${esc(T("cf_why"))}: ${chips(c.r.hits, c.q)}</p>
              ${support ? `<details class="cf-support"><summary>${esc(T("cf_support"))}</summary><blockquote class="cf-sent" dir="${ar ? "rtl" : "ltr"}">${esc(support)}</blockquote>
                <button class="btn btn--sm" type="button" data-cf-copy="${esc(support)}">${esc(T("cf_copy_sent"))}</button></details>` : ""}
            </div>`;
          }).join("")}
        </li>`;
      }).join("")}</ol>
      <h4 class="cf-sub">${esc(T("cf_refs_h"))}</h4>
      <ol class="cf-refs">${works.map((p) => `<li dir="auto">${esc(apa(p))}</li>`).join("")}</ol>`;
    const refs = works.map(apa).sort((a, b) => a.localeCompare(b)).join("\n");
    $("#cfCopyDraft").onclick = () => S.copy(citedDraft(res));
    $("#cfCopyRefs").onclick = () => S.copy(refs);
    $("#cfDl").onclick = () => S.download("draft-with-citations.txt", citedDraft(res) + "\n\n" + T("cf_refs_h") + "\n" + refs, "text/plain;charset=utf-8");
  }

  // ------------------------------------------------------------------ .docx reading (no library)
  async function docxText(buf) {
    const dv = new DataView(buf);
    let e = buf.byteLength - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("zip");
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    for (let i = 0; i < n; i++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nlen));
      if (name === "word/document.xml") {
        const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
        const data = new Uint8Array(buf, start, csize);
        const xml = method === 0 ? new TextDecoder().decode(data)
          : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
        return xml.replace(/<w:tab\/>/g, "\t").replace(/<w:br\/>/g, "\n").replace(/<\/w:p>/g, "\n\n").replace(/<[^>]+>/g, "")
          .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&")
          .replace(/\n{3,}/g, "\n\n").trim();
      }
      p += 46 + nlen + xlen + clen;
    }
    throw new Error("no document.xml");
  }

  // ------------------------------------------------------------------ wiring
  const EXAMPLE = {
    en: { title: "Ottoman mosques and their foundation inscriptions in northern Greece", abs: "This study documents Ottoman mosques in Thrace and Macedonia and reads their foundation inscriptions to establish the patrons and the dates of construction. It also considers the use of colour in the inscriptions and the role of waqf in funding the buildings.", kw: "Ottoman, mosque, inscription, patronage, waqf" },
    ar: { title: "المدارس الأيوبية في القاهرة ونقوشها التأسيسية", abs: "تتناول الدراسة مواقع المدارس في القاهرة منذ عهد صلاح الدين حتى نهاية الدولة الأيوبية، وتقرأ النقوش التأسيسية لتحديد المنشئين ووظائف أجزاء المباني، مع الإفادة من الوثائق والوقفيات.", kw: "الأيوبيون، المدارس، القاهرة، النقوش، الوقف" }
  };
  function applyStrings() {
    site()?.addStrings?.(STR);
    const set = (id, k) => { const el = $(id); if (el) el.placeholder = T(k); };
    set("#cfTitle", "cf_ph_title"); set("#cfAbs", "cf_ph_abs"); set("#cfKw", "cf_ph_kw"); set("#cfDraft", "cf_ph_draft");
  }
  function ready() {
    if (!IDX) IDX = buildIndex();
    return !!IDX;
  }

  function wire() {
    const form = $("#cfForm"); if (!form) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!ready()) return;
      const text = [$("#cfTitle").value, $("#cfTitle").value, $("#cfAbs").value, $("#cfKw").value, $("#cfKw").value].join("\n");
      const msg = $("#cfMsg");
      if (norm(text).split(" ").filter((w) => w.length > 2).length < 3) { msg.textContent = T("cf_need"); msg.hidden = false; return; }
      msg.hidden = true;
      lastTopic = { res: suggest(text), ar: AR.test(text) && (text.match(/[؀-ۿ]/g) || []).length > text.length * 0.2 };
      renderTopic();
      $("#cfResults").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#cfExample").addEventListener("click", () => {
      const ex = EXAMPLE[lang() === "ar" ? "ar" : "en"];
      $("#cfTitle").value = ex.title; $("#cfAbs").value = ex.abs; $("#cfKw").value = ex.kw;
      form.requestSubmit();
    });
    $("#cfSkip").addEventListener("click", () => { $("#cfDraftBox").hidden = false; $("#cfDraft").focus(); });
    $("#cfAnalyse").addEventListener("click", () => {
      if (!ready()) return;
      const text = $("#cfDraft").value, msg = $("#cfDMsg");
      if (text.trim().split(/\s+/).length < 15) { msg.textContent = T("cf_d_need"); msg.hidden = false; return; }
      msg.hidden = true;
      lastDraft = analyse(text);
      renderDraft();
      $("#cfDraftResults").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#cfFile").addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const msg = $("#cfDMsg");
      try {
        const text = /\.docx$/i.test(f.name) ? await docxText(await f.arrayBuffer()) : await f.text();
        $("#cfDraft").value = text; msg.hidden = true;
      } catch { msg.textContent = T("cf_file_err"); msg.hidden = false; }
      e.target.value = "";
    });
    document.addEventListener("click", (e) => {
      const c = e.target.closest("[data-cf-copy]"); if (c) { site().copy(c.dataset.cfCopy); return; }
      const o = e.target.closest("[data-cf-cite]"); if (o) site().openCite(shown[+o.dataset.cfCite]);
    });
  }

  document.addEventListener("site:render", () => { applyStrings(); IDX = null; ready(); renderTopic(); renderDraft(); });
  fetch("data/citefinder.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : { works: [] })).catch(() => ({ works: [] }))
    .then((j) => { CF = j; IDX = null; ready(); });
  applyStrings();
  wire();
  window.__citeFinder = { features, score: (t) => (ready() ? suggest(t) : null), analyse: (t) => (ready() ? analyse(t) : null), citedDraft };
})();
