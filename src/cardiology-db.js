/**
 * Comprehensive Cardiology & Coronary Artery Teaching Knowledge Base
 * (TA2 Latin + Turkish): Origin, Course, Companion Vein, Branches, Perfusion Territory,
 * ECG Leads, Auscultation/Complications, MI Occlusion Scenarios, 6-Step Guided Tours & 3D Quiz.
 */

const CARDIOLOGY_ENTRIES = [
  {
    keys: ['left coronary artery', 'arteria coronaria sinistra', 'lmca', 'left main'],
    tr: 'Sol Ana Koroner Arter (LMCA)',
    origin: 'Sinus aortae sinister (Sol Valsalva sinüsü)',
    course: 'Truncus pulmonalis ile sol aurikula arasından geçer (1–2 cm kısa gövde)',
    vein: 'Vena cardiaca magna (yakın komşuluk)',
    branches: ['Ramus interventricularis anterior (LAD)', 'Ramus circumflexus (LCX)'],
    territory: 'Sol ventrikül ön + lateral duvarı ve septum ön 2/3',
    ecg: 'Yaygın ST depresyonu + aVR / V1 elevasyonu',
    note: 'Tıkanıklığında sol ventrikülün ~%70’i iskemiye girer; kardiyojenik şok riski çok yüksektir.'
  },
  {
    keys: ['anterior interventricular', 'lad', 'ramus interventricularis anterior', 'anterior descending'],
    tr: 'Sol Ön İnen Arter (LAD)',
    origin: 'Arteria coronaria sinistra (LMCA)',
    course: 'Sulcus interventricularis anterior boyunca kalbin apeksine doğru iner',
    vein: 'Vena cardiaca magna',
    branches: ['Rr. diagonales (D1, D2)', 'Rr. interventriculares septales'],
    territory: 'Anterior duvar, apeks ve interventriküler septumun ön 2/3’ü',
    ecg: 'V1–V4 (Anteroseptal / Anterior MI)',
    note: 'Sol dal ve ön papiller kası da besler; proksimal tıkanıklığında yaygın anterior MI gelişir.'
  },
  {
    keys: ['circumflex', 'lcx', 'ramus circumflexus'],
    tr: 'Sirkumfleks Arter (LCX)',
    origin: 'Arteria coronaria sinistra (LMCA)',
    course: 'Sulcus coronarius (sol AV oluk) içinde sola ve arkaya döner',
    vein: 'Vena cardiaca magna → Sinus coronarius',
    branches: ['Rr. marginales sinistri (OM1, OM2)', 'R. atrialis'],
    territory: 'Sol ventrikül lateral ve posterolateral duvarı',
    ecg: 'I, aVL, V5–V6 (Lateral) • V1–V3 resiprokal (Posterior)',
    note: 'Sol dominans (~%10–15) olgularda PDA dalını da verir.'
  },
  {
    keys: ['diagonal', 'ramus diagonalis'],
    tr: 'Diyagonal Dal (D1 / D2)',
    origin: 'Ramus interventricularis anterior (LAD)',
    course: 'Sol ventrikül ön-yan (anterolateral) duvarında çapraz uzanır',
    vein: 'Vena cardiaca magna dalları',
    branches: ['Anterolateral miyokard dalları'],
    territory: 'Sol ventrikül anterolateral duvarı',
    ecg: 'I, aVL, V4–V6',
    note: 'Anterolateral papiller kasın ikili kanlanmasının bir kolunu oluşturur.'
  },
  {
    keys: ['obtuse marginal', 'left marginal', 'ramus marginalis sinister'],
    tr: 'Obtus Marjinal Dal (OM1 / OM2)',
    origin: 'Ramus circumflexus (LCX)',
    course: 'Sol ventrikülün künt kenarı (margo obtusus) boyunca iner',
    vein: 'Vena posterior ventriculi sinistri',
    branches: ['Lateral duvar dalları'],
    territory: 'Sol ventrikül lateral duvarı',
    ecg: 'I, aVL, V5–V6',
    note: 'Bypass (CABG) ve stent işlemlerinde önemli lateral hedef damardır.'
  },
  {
    keys: ['right coronary artery', 'arteria coronaria dextra', 'rca'],
    tr: 'Sağ Koroner Arter (RCA)',
    origin: 'Sinus aortae dexter (Sağ Valsalva sinüsü)',
    course: 'Sağ sulcus coronarius içinde sağa ve arkaya dönerek crux cordis’e ulaşır',
    vein: 'Vena cardiaca parva',
    branches: ['R. coni arteriosi', 'R. nodi sinuatrialis', 'R. marginalis dexter', 'PDA (%85)'],
    territory: 'Sağ ventrikül, sol ventrikül inferior duvarı, SA (%60) ve AV (%85) düğümler',
    ecg: 'II, III, aVF (İnferior) + V4R (Sağ Ventrikül)',
    note: 'Tıkanıklığında AV blok, bradikardi ve sağ ventrikül enfarktüsü sık görülür.'
  },
  {
    keys: ['posterior interventricular', 'pda', 'posterior descending', 'ramus interventricularis posterior'],
    tr: 'Arka İnen Arter (PDA)',
    origin: 'RCA (%85 sağ dominans) veya LCX (%10 sol dominans)',
    course: 'Sulcus interventricularis posterior içinde apekse doğru uzanır',
    vein: 'Vena cardiaca media',
    branches: ['Arka 1/3 septal perforatörler'],
    territory: 'İnferior duvar, septum arka 1/3 ve posteromedial papiller kas',
    ecg: 'II, III, aVF',
    note: 'Posteromedial papiller kas yalnızca PDA’dan beslendiği için tıkanıklıkta akut mitral yetmezlik gelişebilir.'
  },
  {
    keys: ['right marginal', 'acute marginal', 'ramus marginalis dexter'],
    tr: 'Sağ (Akut) Marjinal Dal',
    origin: 'Arteria coronaria dextra (RCA)',
    course: 'Kalbin alt keskin kenarı (margo acutus) boyunca sola ilerler',
    vein: 'Vena cardiaca parva',
    branches: ['Sağ ventrikül ön duvar dalları'],
    territory: 'Sağ ventrikül ön-alt duvarı',
    ecg: 'V4R, V1',
    note: 'Sağ ventrikül serbest duvarının ana besleyici dalıdır.'
  },
  {
    keys: ['sinoatrial nodal', 'sinuatrial', 'sa nodal'],
    tr: 'SA Düğüm Arter Dalı',
    origin: 'RCA (~%60) veya LCX (~%40)',
    course: 'Vena cava superior tabanını dolanıp SA düğüme ulaşır',
    vein: 'Atriyal venler',
    branches: ['Nodus sinuatrialis dalları'],
    territory: 'SA düğüm ve sağ atriyum üst duvarı',
    ecg: 'Sinüs bradikardisi / sinüs arresti',
    note: 'Kalbin birincil pacemaker dokusunu besler.'
  },
  {
    keys: ['atrioventricular nodal', 'av nodal'],
    tr: 'AV Düğüm Arter Dalı',
    origin: 'Crux cordis düzeyinde baskın koroner (çoğunlukla RCA %85)',
    course: 'İnteratriyal septum altından Koch üçgenine girer',
    vein: 'Sinus coronarius',
    branches: ['Nodus AV ve proksimal His demeti'],
    territory: 'AV düğüm',
    ecg: '1°, 2° veya tam AV blok',
    note: 'İnferior MI’da geçici veya kalıcı AV blokların anatomik nedenidir.'
  },
  {
    keys: ['coronary sinus', 'sinus coronarius'],
    tr: 'Sinus Coronarius',
    origin: 'V. cardiaca magna + V. obliqua atrii sinistri birleşimi',
    course: 'Arka sulcus coronarius içinde soldan sağa seyredip sağ atriyuma açılır',
    vein: 'Ana venöz toplayıcı',
    branches: ['V. cardiaca magna', 'V. cardiaca media', 'V. cardiaca parva'],
    territory: 'Miyokard venöz drenajının ~%75’i',
    ecg: 'CRT (biventriküler pacemaker) sol ventrikül lead yolu',
    note: 'Ostium sinus coronarii, sağ atriyumda Thebesius kapağı ile korunur.'
  },
  {
    keys: ['great cardiac vein', 'vena cardiaca magna'],
    tr: 'Vena Cardiaca Magna',
    origin: 'Kalbin apeksi',
    course: 'Sulcus interventricularis anterior’da LAD’ye eşlik edip yukarı çıkar',
    vein: 'Sinus coronarius’a dökülür',
    branches: ['Anterior ventriküler venler'],
    territory: 'Anterior duvar ve septum ön kısmı drenajı',
    ecg: '—',
    note: 'LAD ile yan yana seyreder, ardından LCX ile dönerek sinus coronarius’u oluşturur.'
  },
  {
    keys: ['middle cardiac vein', 'vena cardiaca media'],
    tr: 'Vena Cardiaca Media',
    origin: 'Kalbin apeksi (arka yüz)',
    course: 'Sulcus interventricularis posterior’da PDA’ya eşlik eder',
    vein: 'Sinus coronarius’a dökülür',
    branches: ['Posterior septal venler'],
    territory: 'İnferior duvar drenajı',
    ecg: '—',
    note: 'PDA ile birlikte arka interventriküler olukta ilerler.'
  },
  {
    keys: ['small cardiac vein', 'vena cardiaca parva'],
    tr: 'Vena Cardiaca Parva',
    origin: 'Sağ alt kenar',
    course: 'Sağ marjinal artere ve RCA’ya eşlik ederek sağ AV oluktan arkaya döner',
    vein: 'Sinus coronarius’a dökülür',
    branches: ['Sağ ventrikül kenar venleri'],
    territory: 'Sağ atriyum ve sağ ventrikül alt kenar drenajı',
    ecg: '—',
    note: 'Sinus coronarius’un sağ ucuna açılır.'
  },
  {
    keys: ['mitral', 'bicuspid', 'valva atrioventricularis sinistra'],
    tr: 'Mitral (Biküspit) Kapak',
    origin: 'Anulus fibrosus sinister',
    course: 'Sol atriyum ile sol ventrikül arasında',
    vein: '—',
    branches: ['Cuspis anterior', 'Cuspis posterior', 'Chordae tendineae'],
    territory: 'Oskültasyon: 5. İKA sol midklaviküler hat (Apeks)',
    ecg: 'S1 bileşeni • Yetmezlikte holosistolik üfürüm',
    note: 'İki yaprakçığı chordae tendineae ile anterolateral ve posteromedial papiller kaslara tutunur.'
  },
  {
    keys: ['tricuspid', 'valva atrioventricularis dextra'],
    tr: 'Triküspit Kapak',
    origin: 'Anulus fibrosus dexter',
    course: 'Sağ atriyum ile sağ ventrikül arasında',
    vein: '—',
    branches: ['Cuspis anterior', 'Cuspis posterior', 'Cuspis septalis'],
    territory: 'Oskültasyon: 4–5. İKA sol alt sternal kenar',
    ecg: 'S1 bileşeni • İnspiryumda üfürüm artar (Carvallo)',
    note: 'Üç yaprakçıklıdır; sağ ventriküldeki üç papiller kasla desteklenir.'
  },
  {
    keys: ['aortic valve', 'valva aortae'],
    tr: 'Aort Kapağı',
    origin: 'Aort kökü fibröz halkası',
    course: 'Sol ventrikül çıkış yolu → Aorta ascendens',
    vein: '—',
    branches: ['Valvula semilunaris dextra', 'sinistra', 'posterior (non-koroner)'],
    territory: 'Oskültasyon: 2. İKA sağ sternal kenar',
    ecg: 'S2 (A2) bileşeni • Darlıkta boyna yayılan sistolik ejeksiyon üfürümü',
    note: 'Diyastolde kapandığında Valsalva sinüslerinden koroner arterler dolar.'
  },
  {
    keys: ['pulmonary valve', 'valva trunci pulmonalis'],
    tr: 'Pulmoner Kapak',
    origin: 'Conus arteriosus üst sınırı',
    course: 'Sağ ventrikül → Truncus pulmonalis',
    vein: '—',
    branches: ['Valvula semilunaris anterior', 'dextra', 'sinistra'],
    territory: 'Oskültasyon: 2. İKA sol sternal kenar',
    ecg: 'S2 (P2) bileşeni • Fizyolojik S2 çiftleşmesi',
    note: 'Sağ ventrikülden akciğerlere kan geçişini tek yönlü tutar.'
  },
  {
    keys: ['left ventricle', 'ventriculus sinister'],
    tr: 'Sol Ventrikül',
    origin: 'Kalbin apeksi ve sol-arka duvarı',
    course: 'Duvar kalınlığı 10–15 mm (sağ ventrikülün ~3 katı)',
    vein: 'V. cardiaca magna / posterior',
    branches: ['Mm. papillares (anterolateral & posteromedial)', 'Trabeculae carneae'],
    territory: 'Sistemik dolaşım pompası (120/80 mmHg)',
    ecg: 'V5–V6, I, aVL (Sol ventrikül hipertrofisi)',
    note: 'Aort kapağı üzerinden tüm vücuda oksijenlenmiş kan pompalar.'
  },
  {
    keys: ['right ventricle', 'ventriculus dexter'],
    tr: 'Sağ Ventrikül',
    origin: 'Kalbin ön (sternokostal) yüzünün büyük kısmı',
    course: 'Hilal kesitli, 3–5 mm duvar kalınlığı',
    vein: 'Vv. cardiacae anteriores & V. cardiaca parva',
    branches: ['Conus arteriosus', 'Trabecula septomarginalis (Moderator band)'],
    territory: 'Pulmoner dolaşım pompası (~25/5 mmHg)',
    ecg: 'V1–V2, V4R',
    note: 'Moderator band içinde iletim sisteminin sağ dalı (Crus dextrum) geçer.'
  },
  {
    keys: ['left atrium', 'atrium sinistrum'],
    tr: 'Sol Atriyum',
    origin: 'Kalbin arka tabanı (basis cordis)',
    course: 'Özofagusun hemen önünde yer alır',
    vein: '4 adet Vena pulmonalis açılır',
    branches: ['Auricula sinistra (AF’de trombüs odağı)'],
    territory: 'Akciğerlerden gelen oksijenli kan',
    ecg: 'P dalgasının ikinci yarısı (V1’de negatif bileşen)',
    note: 'Büyümesinde özofagusa bası (disfaji) veya sol rekürren laringeal sinir basısı (Ortner sendromu) olabilir.'
  },
  {
    keys: ['right atrium', 'atrium dextrum'],
    tr: 'Sağ Atriyum',
    origin: 'Kalbin sağ kenarı',
    course: 'VCS, VCİ ve Sinus coronarius buraya dökülür',
    vein: 'Vena cava superior & inferior',
    branches: ['Fossa ovalis', 'Crista terminalis', 'Mm. pectinati', 'Auricula dextra'],
    territory: 'Sistemik venöz dönüş',
    ecg: 'SA düğüm VCS girişinin hemen yanında yer alır',
    note: 'Koch üçgeni (AV düğüm bölgesi) sağ atriyum septal duvarındadır.'
  },
  {
    keys: ['aorta', 'ascending aorta', 'arch of aorta'],
    tr: 'Aorta Ascendens & Arcus Aortae',
    origin: 'Sol ventrikül çıkış yolu (Aort kapağı)',
    course: 'Yukarı çıkıp sola-arkaya kavis yapar',
    vein: '—',
    branches: ['A. coronaria dextra/sinistra', 'Truncus brachiocephalicus', 'A. carotis communis sin.', 'A. subclavia sin.'],
    territory: 'Sistemik dolaşımın ana arteri',
    ecg: 'Koroner arterler aort kökünden doğar',
    note: 'Diyastolik elastik geri tepme (Windkessel etkisi) koroner perfüzyonu sürdürür.'
  },
  {
    keys: ['pulmonary trunk', 'pulmonary artery', 'truncus pulmonalis'],
    tr: 'Truncus Pulmonalis',
    origin: 'Sağ ventrikül (Conus arteriosus)',
    course: 'Aort kökünün önünden sola-yukarı uzanıp sağ ve sol pulmoner arterlere ayrılır',
    vein: 'Deoksijenize kan taşır',
    branches: ['A. pulmonalis dextra', 'A. pulmonalis sinistra'],
    territory: 'Sağ ventrikül → Akciğerler',
    ecg: 'Pulmoner embolide S1Q3T3 / sağ yüklenme',
    note: 'Ligamentum arteriosum ile arcus aortae’ya bağlanır.'
  },
  {
    keys: ['superior vena cava', 'vena cava superior'],
    tr: 'Vena Cava Superior (VCS)',
    origin: 'Sağ ve sol V. brachiocephalica birleşimi',
    course: 'Sağ atriyum üst duvarına açılır',
    vein: 'Üst vücut venöz dönüşü',
    branches: ['V. azygos dökülür'],
    territory: 'Baş, boyun, üst ekstremite ve toraks duvarı',
    ecg: 'SA düğüm VCS–sağ atriyum bileşkesindedir',
    note: 'Kalbin üst-sağ sınırını oluşturur.'
  },
  {
    keys: ['inferior vena cava', 'vena cava inferior'],
    tr: 'Vena Cava Inferior (VCİ)',
    origin: 'Diyafram vena cava açıklığından geçip sağ atriyum alt-arka yüzüne açılır',
    course: 'Alt vücut venöz dönüşü',
    vein: 'Eustachius kapağı',
    branches: ['Hepatik ve renal venler (abdomen)'],
    territory: 'Abdomen, pelvis ve alt ekstremiteler',
    ecg: '—',
    note: 'Fetal dolaşımda kanı foramen ovale’ye yönlendirir.'
  },
  {
    keys: ['pulmonary vein', 'vena pulmonalis'],
    tr: 'Venae Pulmonales',
    origin: 'Akciğer hilusları',
    course: 'Sol atriyum arka duvarına 4 damar olarak açılır',
    vein: 'Oksijenli kan taşır',
    branches: ['V. pulmonalis sup./inf. dextra & sinistra'],
    territory: 'Akciğerler → Sol atriyum',
    ecg: 'Atriyal fibrilasyon tetik odakları sıklıkla pulmoner ven ağızlarındadır',
    note: 'Kateter ablasyonda (PVI) hedeflenen kritik anatomik bölgedir.'
  }
];

export const MI_SCENARIOS = [
  {
    id: 'lad',
    title: 'Proksimal LAD Tıkanıklığı',
    arteryKeywords: ['anterior interventricular', 'lad', 'diagonal'],
    wall: 'Anterior duvar + Apeks + Septum ön 2/3',
    ecg: 'V1–V4 ST Elevasyonu',
    complications: 'Sol ventrikül yetmezliği, apikal trombüs/anevrizma, sol dal bloğu veya septal rüptür.'
  },
  {
    id: 'lcx',
    title: 'Sirkumfleks (LCX) Tıkanıklığı',
    arteryKeywords: ['circumflex', 'lcx', 'left marginal', 'obtuse marginal'],
    wall: 'Sol ventrikül lateral & posterolateral duvarı',
    ecg: 'I, aVL, V5–V6 ST Elevasyonu (V1–V3 depresyon)',
    complications: 'Lateral duvar hipokinezisi, sol dominans varsa posterior/inferior tutulum.'
  },
  {
    id: 'rca',
    title: 'Sağ Koroner Arter (RCA) Tıkanıklığı',
    arteryKeywords: ['right coronary', 'rca', 'right marginal', 'posterior interventricular', 'pda'],
    wall: 'İnferior duvar + Sağ ventrikül + Septum arka 1/3',
    ecg: 'II, III, aVF ST Elevasyonu (+ V4R sağ ventrikül)',
    complications: 'AV blok / sinüs bradikardisi, sağ ventrikül yetmezliği (nitrat kontrendike), posteromedial papiller kas rüptürü.'
  },
  {
    id: 'lmca',
    title: 'Sol Ana Koroner (LMCA) Tıkanıklığı',
    arteryKeywords: ['left coronary', 'lmca', 'anterior interventricular', 'circumflex'],
    wall: 'Sol ventrikül ön + lateral + septum (Masif)',
    ecg: 'aVR ST Elevasyonu + ≥6 derivasyonda yaygın ST depresyonu',
    complications: 'Hızlı kardiyojenik şok ve ventriküler fibrilasyon riski (acil revaskülarizasyon).'
  }
];

export const GUIDED_TOURS = [
  {
    id: 'tour_1',
    step: '1/6',
    title: 'Dış Yüz, Odacıklar & Sulkuslar',
    camera: [0, 0.08, 1.35],
    ghostMyocardium: false,
    colorMode: 'natural',
    conduction: false,
    bloodFlow: false,
    pinMode: 'coronaries',
    text: 'Ön (sternokostal) yüzde büyük bölümü Sağ Ventrikül oluşturur. Sulcus interventricularis anterior içinde LAD ve V. cardiaca magna birlikte iner.'
  },
  {
    id: 'tour_2',
    step: '2/6',
    title: 'Sol Koroner Sistem (LMCA → LAD & LCX)',
    camera: [0.85, 0.15, 1.0],
    ghostMyocardium: true,
    colorMode: 'atlas',
    conduction: false,
    bloodFlow: false,
    pinMode: 'coronaries',
    text: 'Sol aort sinüsünden doğan LMCA hemen LAD (anterior duvar & septum, EKG: V1–V4) ve LCX (lateral duvar, EKG: I, aVL, V5–V6) dallarına ayrılır.'
  },
  {
    id: 'tour_3',
    step: '3/6',
    title: 'Sağ Koroner Sistem (RCA → Marjinal & PDA)',
    camera: [-0.95, 0.05, 0.9],
    ghostMyocardium: true,
    colorMode: 'atlas',
    conduction: false,
    bloodFlow: false,
    pinMode: 'coronaries',
    text: 'RCA sağ AV oluktan arkaya döner; SA ve AV düğümleri, sağ ventrikülü ve olguların ~%85’inde PDA ile inferior duvarı (EKG: II, III, aVF) besler.'
  },
  {
    id: 'tour_4',
    step: '4/6',
    title: 'Venöz Drenaj (Sinus Coronarius)',
    camera: [0.1, -0.05, -1.35],
    ghostMyocardium: true,
    colorMode: 'atlas',
    conduction: false,
    bloodFlow: false,
    pinMode: 'coronaries',
    text: 'Arka AV olukta yer alan Sinus coronarius; V. cardiaca magna (ön), media (arka) ve parva (sağ) venlerini toplayıp sağ atriyuma boşaltır.'
  },
  {
    id: 'tour_5',
    step: '5/6',
    title: 'Kapakçıklar & Büyük Damarlar (Üstten)',
    camera: [0, 1.32, 0.25],
    ghostMyocardium: true,
    colorMode: 'natural',
    conduction: false,
    bloodFlow: true,
    pinMode: 'selected',
    text: 'Aort ve pulmoner semilunar kapaklar ile mitral/triküspit AV kapaklar tek fibröz düzlemde oturur. Kırmızı ve mavi akışlar sistemik/pulmoner yönü gösterir.'
  },
  {
    id: 'tour_6',
    step: '6/6',
    title: '3D İletim Sistemi (SA → AV → His → Purkinje)',
    camera: [0.15, 0.05, 1.3],
    ghostMyocardium: true,
    colorMode: 'natural',
    conduction: true,
    bloodFlow: false,
    pinMode: 'selected',
    text: 'Uyarı VCS girişindeki SA düğümden çıkar, internodal yollarla AV düğüme (0.1 sn gecikme), oradan His demeti, sağ/sol dal ve Purkinje liflerine yayılır.'
  }
];

export const QUIZ_QUESTIONS = [
  {
    id: 'q_lad',
    prompt: 'EKG’de V1–V4 derivasyonlarında ST elevasyonu yapan, sulcus interventricularis anterior içinde inen ana koroner dalı 3D kalpte seç.',
    matchKeywords: ['anterior interventricular', 'lad', 'left coronary'],
    explain: 'Doğru! Ramus interventricularis anterior (LAD), anterior duvarı ve septum ön 2/3’ünü besler (V1–V4).'
  },
  {
    id: 'q_rca',
    prompt: 'EKG’de II, III, aVF derivasyonlarında (inferior MI) ve sık AV blokta sorumlu ana koroner arteri seç.',
    matchKeywords: ['right coronary', 'rca', 'posterior interventricular', 'pda'],
    explain: 'Doğru! Arteria coronaria dextra (RCA) sağ AV oluktan arkaya dönerek AV düğüm ve inferior duvarı besler.'
  },
  {
    id: 'q_lcx',
    prompt: 'Sol AV olukta (sulcus coronarius) sola-arkaya dönerek lateral duvarı (I, aVL, V5–V6) besleyen koroner arteri bul.',
    matchKeywords: ['circumflex', 'lcx', 'left marginal', 'obtuse marginal'],
    explain: 'Doğru! Ramus circumflexus (LCX) sol ventrikül lateral duvarını besler.'
  },
  {
    id: 'q_cs',
    prompt: 'Miyokardın venöz kanının büyük kısmını toplayıp sağ atriyuma boşaltan arka oluktaki ana venöz yapıyı seç.',
    matchKeywords: ['coronary sinus', 'sinus coronarius', 'great cardiac', 'middle cardiac', 'cardiac vein'],
    explain: 'Doğru! Sinus coronarius (ve büyük/orta kardiyak venler) kalbin venöz drenajını sağ atriyuma iletir.'
  },
  {
    id: 'q_aorta',
    prompt: 'Koroner arterlerin Valsalva sinüslerinden doğduğu ana sistemik arteri seç.',
    matchKeywords: ['aorta', 'aortic'],
    explain: 'Doğru! Aorta ascendens kökündeki sağ ve sol Valsalva sinüslerinden RCA ve LMCA doğar.'
  },
  {
    id: 'q_lv',
    prompt: 'Duvar kalınlığı en fazla olan (10–15 mm), kalbin apeksini oluşturan sistemik pompayı seç.',
    matchKeywords: ['left ventricle', 'ventriculus sinister', 'myocardium'],
    explain: 'Doğru! Ventriculus sinister yüksek basınçlı sistemik dolaşımı sağlar.'
  }
];

export function findCardiologyInfo(latin = '', name = '') {
  const hay = `${latin} ${name}`.toLowerCase();
  for (const item of CARDIOLOGY_ENTRIES) {
    if (item.keys.some(k => hay.includes(k))) return item;
  }
  return null;
}
