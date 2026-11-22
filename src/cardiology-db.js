/**
 * Cardiology & Coronary Artery Clinical Knowledge Base (TA2 Latin + Turkish)
 * Includes myocardial perfusion territory & ECG lead correlation for every coronary branch.
 */

const CARDIOLOGY_ENTRIES = [
  // --- CORONARY ARTERIES ---
  {
    keys: ['left coronary artery', 'arteria coronaria sinistra', 'lmca', 'left main'],
    tr: 'Sol Ana Koroner Arter (LMCA)',
    territory: 'Sol ventrikül ön + lateral duvarı ve septum ön 2/3',
    ecg: 'Yaygın ST depresyonu + aVR elevasyonu',
    note: 'Sol aort sinüsünden (Valsalva) çıkar; kısa bir seyirden sonra LAD ve LCX dallarına ayrılır. Tıkanıklığı yüksek risklidir.'
  },
  {
    keys: ['anterior interventricular', 'lad', 'ramus interventricularis anterior', 'anterior descending'],
    tr: 'Sol Ön İnen Arter (LAD)',
    territory: 'Anterior duvar, apeks ve interventriküler septumun ön 2/3’ü',
    ecg: 'V1–V4 (Anteroseptal / Anterior)',
    note: 'Sulcus interventricularis anterior içinde apekse doğru iner; septal perforatör ve diyagonal (D1, D2) dallar verir.'
  },
  {
    keys: ['circumflex', 'lcx', 'ramus circumflexus'],
    tr: 'Sirkumfleks Arter (LCX)',
    territory: 'Sol ventrikül lateral ve posterolateral duvarı',
    ecg: 'I, aVL, V5–V6 (Lateral)',
    note: 'Sulcus coronarius içinde sola ve arkaya döner; obtus marjinal (OM1, OM2) dallarını verir.'
  },
  {
    keys: ['diagonal', 'ramus diagonalis'],
    tr: 'Diyagonal Dal (D1 / D2)',
    territory: 'Sol ventrikül anterolateral duvarı',
    ecg: 'I, aVL, V4–V6',
    note: 'LAD’den ayrılarak sol ventrikülün ön-yan yüzünü besler.'
  },
  {
    keys: ['obtuse marginal', 'left marginal', 'ramus marginalis sinister'],
    tr: 'Sol Marjinal / Obtus Marjinal Dal (OM)',
    territory: 'Sol ventrikül lateral duvarı',
    ecg: 'I, aVL, V5–V6',
    note: 'LCX’in ana yan dallarıdır; sol ventrikülün künt kenarı (margo obtusus) boyunca uzanır.'
  },
  {
    keys: ['right coronary artery', 'arteria coronaria dextra', 'rca'],
    tr: 'Sağ Koroner Arter (RCA)',
    territory: 'Sağ ventrikül, sol ventrikül inferior duvarı, SA (%60) ve AV (%85) düğümler',
    ecg: 'II, III, aVF (İnferior) + V4R (Sağ ventrikül)',
    note: 'Sağ aort sinüsünden çıkar; sulcus coronarius içinde sağa ve arkaya dönerek çoğunlukla PDA dalını verir (sağ dominans).'
  },
  {
    keys: ['posterior interventricular', 'pda', 'posterior descending', 'ramus interventricularis posterior'],
    tr: 'Arka İnen Arter (PDA)',
    territory: 'İnferior duvar ve septumun arka 1/3’ü',
    ecg: 'II, III, aVF',
    note: 'Sulcus interventricularis posterior içinde seyreder; toplumun ~%85’inde RCA’dan çıkar (sağ dominans).'
  },
  {
    keys: ['right marginal', 'acute marginal', 'ramus marginalis dexter'],
    tr: 'Sağ Marjinal (Akut Marjinal) Dal',
    territory: 'Sağ ventrikül ön duvarı ve alt kenarı',
    ecg: 'V1, V4R',
    note: 'RCA’dan ayrılıp kalbin keskin alt kenarı (margo acutus) boyunca apekse doğru ilerler.'
  },
  {
    keys: ['sinoatrial nodal', 'sinuatrial', 'sa nodal'],
    tr: 'Sinoatriyal (SA) Düğüm Arter Dalı',
    territory: 'Nodus sinuatrialis ve sağ atriyum üst duvarı',
    ecg: 'Sinüs bradikardisi / arrest riski',
    note: 'Vakaların ~%60’ında RCA’dan, ~%40’ında LCX’ten köken alır.'
  },
  {
    keys: ['atrioventricular nodal', 'av nodal'],
    tr: 'Atriyoventriküler (AV) Düğüm Arter Dalı',
    territory: 'Nodus atrioventricularis',
    ecg: 'AV blok (İnferior MI’da sık)',
    note: 'Crux cordis bölgesinden AV düğüme girer; çoğunlukla RCA kaynaklıdır.'
  },
  {
    keys: ['conus arteriosus', 'conal branch'],
    tr: 'Konus Arteriyozus Dalı',
    territory: 'Sağ ventrikül çıkış yolu (infundibulum)',
    ecg: 'Kollateral ağ (Vieussens halkası)',
    note: 'RCA’nın ilk dalıdır; LAD ile önemli kollateral bağlantı (Vieussens halkası) kurabilir.'
  },

  // --- CARDIAC VEINS ---
  {
    keys: ['coronary sinus', 'sinus coronarius'],
    tr: 'Sinus Coronarius',
    territory: 'Kalbin ana venöz drenaj toplayıcısı',
    ecg: '—',
    note: 'Arka atriyoventriküler olukta yer alır; miyokardın venöz kanının büyük kısmını sağ atriyuma boşaltır.'
  },
  {
    keys: ['great cardiac vein', 'vena cardiaca magna'],
    tr: 'Vena Cardiaca Magna (Büyük Kalp Veni)',
    territory: 'Anterior duvar venöz drenajı',
    ecg: '—',
    note: 'LAD’ye eşlik ederek yukarı çıkar, ardından LCX ile dönüp sinus coronarius’a dökülür.'
  },
  {
    keys: ['middle cardiac vein', 'vena cardiaca media'],
    tr: 'Vena Cardiaca Media (Orta Kalp Veni)',
    territory: 'İnferior duvar venöz drenajı',
    ecg: '—',
    note: 'Sulcus interventricularis posterior’da PDA’ya eşlik edip sinus coronarius’a açılır.'
  },
  {
    keys: ['small cardiac vein', 'vena cardiaca parva'],
    tr: 'Vena Cardiaca Parva (Küçük Kalp Veni)',
    territory: 'Sağ ventrikül alt kenar drenajı',
    ecg: '—',
    note: 'Sağ marjinal artere eşlik edip sinus coronarius’a dökülür.'
  },

  // --- VALVES & INTERIOR ---
  {
    keys: ['mitral', 'bicuspid', 'valva atrioventricularis sinistra'],
    tr: 'Mitral (Biküspit) Kapak',
    territory: 'Sol atriyum → Sol ventrikül',
    ecg: 'Oskültasyon: Apeks (5. İKA, MKH)',
    note: 'Anterior ve posterior 2 yaprakçıktan oluşur; chordae tendineae ile anterolateral ve posteromedial papiller kaslara tutunur.'
  },
  {
    keys: ['tricuspid', 'valva atrioventricularis dextra'],
    tr: 'Triküspit Kapak',
    territory: 'Sağ atriyum → Sağ ventrikül',
    ecg: 'Oskültasyon: 4–5. İKA sol sternal kenar',
    note: 'Anterior, posterior ve septal 3 yaprakçığı bulunur.'
  },
  {
    keys: ['aortic valve', 'valva aortae'],
    tr: 'Aort Kapağı',
    territory: 'Sol ventrikül → Aorta ascendens',
    ecg: 'Oskültasyon: 2. İKA sağ sternal kenar',
    note: 'Sağ, sol ve arka (non-koroner) 3 semilunar küspisten oluşur; sağ ve sol koroner ostiumlar bu sinüslerin hemen üstündedir.'
  },
  {
    keys: ['pulmonary valve', 'valva trunci pulmonalis'],
    tr: 'Pulmoner Kapak',
    territory: 'Sağ ventrikül → Truncus pulmonalis',
    ecg: 'Oskültasyon: 2. İKA sol sternal kenar',
    note: '3 semilunar küspis ile pulmoner arterden sağ ventriküle geri kaçışı önler.'
  },
  {
    keys: ['papillary', 'musculi papillares'],
    tr: 'Papiller Kaslar',
    territory: 'Subvalvüler kapak gerginliği',
    ecg: 'Posteromedial kas tek damardan (PDA) beslenir — rüptüre hassas',
    note: 'Sistol sırasında kasılarak chordae tendineae aracılığıyla AV kapakların atriyuma prolabe olmasını önler.'
  },
  {
    keys: ['chordae tendineae'],
    tr: 'Chordae Tendineae (Kiriş İplikçikleri)',
    territory: 'AV kapak sabitleme',
    ecg: '—',
    note: 'Papiller kasları mitral ve triküspit kapak yaprakçıklarına bağlayan fibröz kordonlardır.'
  },
  {
    keys: ['trabeculae carneae', 'trabecular'],
    tr: 'Trabeculae Carneae',
    territory: 'Ventrikül iç duvar kabartıları',
    ecg: '—',
    note: 'Ventrikül iç yüzündeki kas sırtları; sağ ventriküldeki septomarginal trabekül (moderator band) sağ dalı taşır.'
  },

  // --- CHAMBERS & GREAT VESSELS ---
  {
    keys: ['left ventricle', 'ventriculus sinister'],
    tr: 'Sol Ventrikül',
    territory: 'Sistemik dolaşım pompası',
    ecg: 'Duvar kalınlığı sağ ventrikülün ~3 katı (10–15 mm)',
    note: 'Yüksek basınçlı sistemik dolaşıma kan pompalar; kalbin apeksini oluşturur.'
  },
  {
    keys: ['right ventricle', 'ventriculus dexter'],
    tr: 'Sağ Ventrikül',
    territory: 'Pulmoner dolaşım pompası',
    ecg: 'Kalbin ön (sternokostal) yüzünün büyük bölümünü oluşturur',
    note: 'Venöz kanı pulmoner kapak üzerinden truncus pulmonalis’e pompalar.'
  },
  {
    keys: ['left atrium', 'atrium sinistrum'],
    tr: 'Sol Atriyum',
    territory: '4 pulmoner venden oksijenli kan',
    ecg: 'Kalbin tabanının (arka yüz) büyük bölümünü oluşturur',
    note: 'Özofagusun hemen önünde yer alır; büyümesinde disfaji görülebilir.'
  },
  {
    keys: ['right atrium', 'atrium dextrum'],
    tr: 'Sağ Atriyum',
    territory: 'VCS, VCİ ve sinus coronarius dökülür',
    ecg: 'SA düğüm crista terminalis üst ucundadır',
    note: 'İç duvarında fossa ovalis ve musculi pectinati bulunur.'
  },
  {
    keys: ['auricle', 'auricula'],
    tr: 'Atriyal Aurikula (Kulakçık)',
    territory: 'Atriyal hacim rezervi',
    ecg: 'Atriyal fibrilasyonda sol aurikula en sık trombüs odağıdır',
    note: 'İç yüzü musculi pectinati ile döşeli konik atriyal uzantıdır.'
  },
  {
    keys: ['aorta', 'ascending aorta', 'arch of aorta'],
    tr: 'Aorta Ascendens / Arcus Aortae',
    territory: 'Sistemik ana arter',
    ecg: 'Koroner arterler aort kökünden (sinus aortae) doğar',
    note: 'Sol ventrikülden çıkar; aort kökünde Valsalva sinüslerini oluşturur.'
  },
  {
    keys: ['pulmonary trunk', 'pulmonary artery', 'truncus pulmonalis'],
    tr: 'Truncus Pulmonalis / Pulmoner Arter',
    territory: 'Sağ ventrikül → Akciğerler',
    ecg: 'Deoksijenize kan taşır',
    note: 'Sağ ventrikül çıkış yolundan yükselip sağ ve sol pulmoner arterlere ayrılır.'
  },
  {
    keys: ['superior vena cava', 'vena cava superior'],
    tr: 'Vena Cava Superior (VCS)',
    territory: 'Üst vücut venöz drenajı',
    ecg: 'Sağ atriyum üst duvarına açılır',
    note: 'Baş, boyun ve üst ekstremite venöz kanını sağ atriyuma taşır.'
  },
  {
    keys: ['inferior vena cava', 'vena cava inferior'],
    tr: 'Vena Cava Inferior (VCİ)',
    territory: 'Alt vücut venöz drenajı',
    ecg: 'Sağ atriyum alt-arka duvarına açılır',
    note: 'Abdomen ve alt ekstremite venöz kanını sağ atriyuma getirir.'
  },
  {
    keys: ['pulmonary vein', 'vena pulmonalis'],
    tr: 'Venae Pulmonales',
    territory: 'Akciğerler → Sol atriyum',
    ecg: 'Oksijenize kan taşır',
    note: 'Akciğerlerden oksijenlenmiş kanı sol atriyuma getiren 4 damardır.'
  },
  {
    keys: ['pericard'],
    tr: 'Pericardium',
    territory: 'Kalbi saran fibroseröz kese',
    ecg: 'Perikarditte yaygın konkav ST elevasyonu',
    note: 'Kalbi mekanik olarak korur ve sürtünmesiz kasılma sağlar.'
  }
];

export function findCardiologyInfo(latin = '', name = '') {
  const hay = `${latin} ${name}`.toLowerCase();
  for (const item of CARDIOLOGY_ENTRIES) {
    if (item.keys.some(k => hay.includes(k))) return item;
  }
  return null;
}
