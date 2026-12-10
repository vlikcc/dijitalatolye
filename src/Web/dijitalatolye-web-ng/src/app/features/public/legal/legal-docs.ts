// Sözleşme ve politika metinleri — frontend prototipindeki js/legal.js ile aynı içerik
// (kaynak: Kullanım Koşulları, Gizlilik/KVKK Politikası ve Lisans Sözleşmesi PDF'leri).

export interface LegalSection { h: string; p: string[]; }
export interface LegalDoc { title: string; secs: LegalSection[]; }

export type LegalKey = 'kullanim' | 'gizlilik' | 'lisans';

export const LEGAL_NAMES: Record<LegalKey, string> = { kullanim: 'Kullanım Koşulları', gizlilik: 'Gizlilik ve KVKK', lisans: 'Lisans Sözleşmesi' };

export const LEGAL_DOCS: Record<LegalKey, LegalDoc> = {
 "kullanim": {
  "title": "Kullanım Koşulları ve İçerik Üretim, Kullanım ve Telif Hakları Sözleşmesi",
  "secs": [
   {
    "h": "1. AMAÇ VE KAPSAM",
    "p": [
     "Dijital Atölye; İzmir İl Millî Eğitim Müdürlüğü ile Bilim, Eğitim ve Sanat Derneği iş birliğiyle öğretmenlerin eğitim ve öğretim süreçlerini destekleyen dijital eğitim içerikleri üretmelerini, geliştirmelerini, paylaşmalarını ve bu içeriklerden eğitim amaçlı yararlanmalarını sağlamak amacıyla oluşturulmuş dijital bir platformdur.",
     "Bu sözleşme; Dijital Atölye platformuna üye olan, içerik üreten, içerik yükleyen, içerik paylaşan veya platformun diğer hizmetlerinden yararlanan tüm kullanıcıların hak, sorumluluk ve yükümlülüklerini düzenler.",
     "Platforma üye olan ve içerik yükleyen her kullanıcı, bu sözleşmede belirtilen hükümleri okuduğunu, anladığını ve kabul ettiğini beyan eder."
    ]
   },
   {
    "h": "2. TANIMLAR",
    "p": [
     "Platform: Dijital Atölye internet sitesini ve bu siteyle bağlantılı dijital uygulama, sistem ve içerik havuzlarını ifade eder.",
     "Platform Yürütücüleri: İzmir İl Millî Eğitim Müdürlüğü ve Bilim, Eğitim ve Sanat Derneğini ifade eder.",
     "Kullanıcı: Platforma kayıt olan, giriş yapan veya platform hizmetlerinden yararlanan kişiyi ifade eder.",
     "İçerik Üreticisi: Platforma eğitim materyali, dijital etkinlik, video, animasyon, sunum, görsel, ses kaydı, etkileşimli uygulama, oyun, ölçme ve değerlendirme materyali veya benzeri içerikler yükleyen öğretmen ve diğer yetkili kişileri ifade eder.",
     "İçerik: Platforma yüklenen veya platform üzerinden oluşturulan her türlü yazılı, görsel, işitsel, işitsel-görsel, etkileşimli ve dijital eğitim materyalini ifade eder.",
     "Eğitim Amaçlı Kullanım: İçeriklerin eğitim ve öğretim faaliyetlerinde, öğretmen eğitimlerinde, öğrenci çalışmalarında, bilimsel ve akademik faaliyetlerde ve kamu yararına yönelik eğitim projelerinde kullanılmasını ifade eder.",
     "Bakanlık: Türkiye Cumhuriyeti Millî Eğitim Bakanlığını ifade eder.",
     "Mali Haklar: 5846 sayılı Fikir ve Sanat Eserleri Kanunu kapsamında düzenlenen işleme, çoğaltma, yayma, temsil ve umuma iletim haklarını ifade eder."
    ]
   },
   {
    "h": "3. ÜYELİK VE KULLANICI SORUMLULUKLARI",
    "p": [
     "3.1. Platforma üyelik, belirlenen kayıt ve doğrulama süreçlerinin tamamlanmasıyla gerçekleştirilir.",
     "3.2. Kullanıcı, kayıt sırasında verdiği bilgilerin doğru ve güncel olduğunu kabul eder.",
     "3.3. Kullanıcı, kendisine ait kullanıcı adı ve şifreyi üçüncü kişilerle paylaşamaz. Hesabının güvenliğinden ve hesabı üzerinden gerçekleştirilen işlemlerden sorumludur.",
     "3.4. Kullanıcı, platformu yürürlükteki mevzuata, millî eğitim politikalarına, eğitim ve öğretim ilkelerine ve kamu yararına uygun şekilde kullanmayı kabul eder.",
     "3.5. Kullanıcı, platformu hukuka aykırı, ticari reklam veya tanıtım amaçlı, kişilik haklarını ihlal edecek veya üçüncü kişilerin haklarına zarar verecek şekilde kullanamaz."
    ]
   },
   {
    "h": "4. İÇERİK ÜRETİMİ VE YAYIN İLKELERİ",
    "p": [
     "4.1. Platforma yüklenen içeriklerin eğitim ve öğretim süreçlerini destekleyici, bilimsel açıdan doğru, pedagojik açıdan uygun, özgün ve yürürlükteki mevzuata uygun olması esastır.",
     "4.2. İçerik üreticisi, yüklediği materyalin kendisi tarafından oluşturulduğunu veya kullanım, çoğaltma, işleme ve paylaşma konusunda gerekli hak ve izinlere sahip olduğunu beyan eder.",
     "4.3. Üçüncü kişilere ait metin, fotoğraf, çizim, müzik, video, animasyon, yazılım, görsel ve diğer materyallerin kullanılması hâlinde ilgili telif ve lisans koşullarına uyulması, gerekli izinlerin alınması ve kaynak gösterilmesi zorunludur.",
     "4.4. Açık lisanslı veya kamu malı niteliğindeki materyallerin kullanılması durumunda ilgili lisans ve kullanım koşulları gözetilir.",
     "4.5. Yapay zekâ araçlarıyla oluşturulan veya yapay zekâ desteğiyle geliştirilen içeriklerde, yapay zekâdan yararlanılan aşama ve üretilen unsurlar uygun şekilde belirtilmelidir. Yapay zekâ kullanımı, üçüncü kişilerin telif ve kişilik haklarına ilişkin sorumlulukları ortadan kaldırmaz.",
     "4.6. İçerik üreticisi, yüklediği materyallerde öğrencilerin veya diğer kişilerin kişisel verilerinin, fotoğraflarının, seslerinin, görüntülerinin ve özel hayatlarına ilişkin bilgilerin hukuka aykırı biçimde bulunmadığını taahhüt eder.",
     "4.7. İçerikler; teknik uygunluk, pedagojik yeterlilik, bilimsel doğruluk, mevzuata uygunluk ve telif hakları bakımından incelenebilir.",
     "4.8. Platform yürütücüleri, gerekli gördükleri içerikleri yayımlamama, düzeltme talep etme, yayından kaldırma veya erişime kapatma hakkına sahiptir."
    ]
   },
   {
    "h": "5. İÇERİK ÜRETİCİSİNİN HAKLARI VE SORUMLULUKLARI",
    "p": [
     "5.1. İçeriği meydana getiren kişinin eser sahipliğinden kaynaklanan hakları, yürürlükteki mevzuat hükümleri saklı kalmak kaydıyla korunur.",
     "5.2. İçerik üreticisinin adı ve soyadı, içeriğin yayımlanması sırasında uygun görülen alanlarda belirtilir.",
     "5.3. İçerik üreticisi, içeriğinin platformda yayımlanması için gerekli kullanım izinlerini bu sözleşme ve ayrıca onayladığı İçerik Üretim, Kullanım ve Lisans Sözleşmesi kapsamında verir.",
     "5.4. İçerik üreticisi, içeriğin üçüncü kişilerin telif, marka, patent, tasarım, kişilik ve diğer haklarını ihlal etmemesinden sorumludur.",
     "5.5. İçerik üreticisi, yüklediği içeriğin platform tarafından incelenebileceğini, teknik açıdan düzenlenebileceğini ve eğitim amaçlı kullanıma uygun hâle getirilebileceğini kabul eder."
    ]
   },
   {
    "h": "6. YAYIN, İNCELEME VE İÇERİK YÖNETİMİ",
    "p": [
     "6.1. Platforma yüklenen içeriklerin yayımlanması, platform yürütücülerinin değerlendirme ve onay süreçlerine bağlıdır.",
     "6.2. Platform yürütücüleri, içeriklerin eğitim amaçlarına, bilimsel doğruluğa, pedagojik ilkelere, teknik standartlara ve yürürlükteki mevzuata uygunluğunu değerlendirebilir.",
     "6.3. Gerekli görülen durumlarda içerik üzerinde düzeltme, biçimlendirme, teknik uyarlama, güncelleme ve erişilebilirlik düzenlemeleri yapılabilir.",
     "6.4. Platform yürütücüleri, içeriğin bütünlüğünü ve eser sahibinin manevi haklarını gözetmek kaydıyla içeriklerin eğitim amaçlı kullanımını kolaylaştıracak düzenlemeler yapılmasını talep edebilir.",
     "6.5. İçeriklerin yayımlanması, platform yürütücülerinin içeriklerin her türlü bilimsel veya hukuki doğruluğunu garanti ettiği anlamına gelmez."
    ]
   },
   {
    "h": "7. MALİ HAKLARIN KULLANIMINA İLİŞKİN ESASLAR",
    "p": [
     "7.1. İçerik üreticisinin eser sahipliği ve mali hakların mülkiyeti kendisinde kalır. İçerik üreticisi, platforma yüklediği ve üzerinde kullanım yetkisi vermeye hukuken yetkili olduğu içerikler için ayrıca onayladığı İçerik Üretim, Kullanım ve Lisans Sözleşmesi kapsamında kullanım lisansı verir.",
     "7.2. Lisans; 5846 sayılı Kanun'un 21, 22, 23, 24 ve 25'inci maddelerinde düzenlenen işleme, çoğaltma, yayma, temsil ve umuma iletim haklarının sözleşmede belirtilen amaç ve kapsamda kullanılmasını içerir.",
     "7.3. İçeriklerin eğitim, bilimsel çalışma, öğretmen eğitimi, öğrenci gelişimi, kamu yararı ve eğitim teknolojilerinin geliştirilmesi amaçlarıyla kullanımı için içerik üreticisine ayrıca telif veya kullanım bedeli ödenmez.",
     "7.4. İçeriklerin ticari amaçla üçüncü kişilere satılması, lisanslanması veya ticari bir ürünün parçası olarak kullanılması, ayrıca yazılı izin alınmasını gerektirir.",
     "7.5. İçerik üreticisinin manevi hakları ve adının belirtilmesine ilişkin hakları yürürlükteki mevzuat çerçevesinde korunur."
    ]
   },
   {
    "h": "8. PLATFORMUN KURUMSAL DEVRİ VE MİLLÎ EĞİTİM BAKANLIĞINA ENTEGRASYONU",
    "p": [
     "8.1. Dijital Atölye; kamu yararına yönelik eğitim faaliyetlerinin sürdürülebilirliğini sağlamak amacıyla ilerleyen süreçte Millî Eğitim Bakanlığına, Bakanlığın ilgili birimlerine veya Bakanlık tarafından yetkilendirilen kurum ve kuruluşlara devredilebilir, bu kurumların sistemlerine entegre edilebilir veya bu kurumlar tarafından işletilebilir.",
     "8.2. Platformun kurumsal yapısının değişmesi, işletme ve yönetim sorumluluğunun Bakanlığa geçmesi, platformun Bakanlık bünyesinde yeniden yapılandırılması veya başka bir resmî eğitim platformuyla birleştirilmesi hâlinde, ayrıca onaylanan lisans kapsamında verilen kullanım yetkilerinin, platformun eğitim amaçlı faaliyetlerinin kesintisiz sürdürülebilmesi için Bakanlık ve Bakanlıkça yetkilendirilen kurumlar tarafından kullanılabilmesi esastır.",
     "8.3. İçerik üreticisi, içerik yükleme sırasında ayrıca onayladığı lisans kapsamında, içeriğinin Millî Eğitim Bakanlığına ait eğitim platformlarında, Bakanlığın dijital sistemlerinde, EBA'da ve Bakanlık tarafından geliştirilen veya işletilen diğer eğitim ortamlarında kullanılmasına izin verir.",
     "8.4. İçerik üreticisi, platformun Bakanlığa devredilmesi veya Bakanlık sistemlerine entegre edilmesi durumunda, geçerli şekilde verilmiş kullanım izinlerinin ve devredilebilir yetkilerin ilgili mevzuata uygun olarak Bakanlığa veya Bakanlığın belirleyeceği yetkili kuruma aktarılabileceğini kabul eder.",
     "8.5. Mali hakların mülkiyetinin Bakanlığa veya başka bir kuruma devredilmesi gerektiğinde, devir işlemi 5846 sayılı Kanun'un 48 ve 52'nci maddelerine uygun şekilde, devredilecek mali haklar ayrı ayrı belirtilerek yazılı olarak gerçekleştirilir. Bu sözleşme, gerekli olduğu ölçüde ayrıca devir belgesi düzenlenmesine engel değildir.",
     "8.6. Platformun kurumsal devri veya yeniden yapılandırılması, içerik üreticisinin eser sahipliği ve manevi haklarını ortadan kaldırmaz.",
     "8.7. Platformun teknik altyapısının, internet adresinin, yazılımının, veri tabanının, arşivinin ve içerik yönetim sisteminin kurumsal olarak devredilmesi hâlinde de eğitim amaçlı faaliyetlerin devamlılığı gözetilir."
    ]
   },
   {
    "h": "9. İÇERİKLERİN SÜREKLİLİĞİ VE ARŞİVLENMESİ",
    "p": [
     "9.1. Platforma yüklenen içerikler, eğitim materyallerinin korunması, geliştirilmesi ve yeniden kullanılabilmesi amacıyla dijital ortamda arşivlenebilir.",
     "9.2. İçeriklerin platformdan kaldırılması, teknik veya idari nedenlerle erişime kapatılması ya da platformun başka bir kuruma devredilmesi, daha önce hukuka uygun olarak gerçekleştirilmiş kullanımları kendiliğinden geçersiz kılmaz.",
     "9.3. İçeriklerin yedeklenmesi, korunması, teknik formatlarının güncellenmesi ve dijital ortamlara aktarılması mümkündür.",
     "9.4. İçeriklerin kaldırılması veya kullanım izinlerinin sona erdirilmesine ilişkin talepler, yürürlükteki mevzuat ve ilgili lisans sözleşmesinin hükümleri çerçevesinde değerlendirilir."
    ]
   },
   {
    "h": "10. FİKRÎ MÜLKİYET İHLALLERİ",
    "p": [
     "10.1. Üçüncü kişilerin haklarını ihlal ettiği tespit edilen içerikler hakkında gerekli inceleme yapılır.",
     "10.2. Hak sahiplerinden gelen gerekçeli başvurular değerlendirilerek gerekli görüldüğünde içerik geçici olarak erişime kapatılabilir veya yayından kaldırılabilir.",
     "10.3. İçerik üreticisi, kendisine ait olmayan materyalleri gerekli izinleri almadan yüklememeyi kabul eder.",
     "10.4. Platform yürütücüleri, hukuka aykırılığı tespit edilen içeriklerle ilgili mevzuat kapsamında gerekli işlemleri yapma hakkını saklı tutar."
    ]
   },
   {
    "h": "11. PLATFORMUN KULLANIMINA İLİŞKİN SINIRLAMALAR",
    "p": [
     "11.1. Kullanıcılar platformun güvenliğini tehdit edecek işlemler yapamaz; başka kullanıcıların hesaplarına izinsiz erişemez; zararlı yazılım, virüs veya kötü amaçlı kod yükleyemez.",
     "11.2. Kullanıcılar platformun yazılımına, veri tabanına veya teknik altyapısına izinsiz müdahalede bulunamaz.",
     "11.3. Kullanıcılar başka kişilerin kişisel verilerini veya özel hayatına ilişkin bilgileri izinsiz paylaşamaz.",
     "11.4. Platform içerikleri, sözleşmede belirtilen kullanım amaçları dışında ve gerekli izinler alınmadan ticari olarak kullanılamaz."
    ]
   },
   {
    "h": "12. SORUMLULUK VE YAPTIRIMLAR",
    "p": [
     "12.1. Kullanıcı, bu sözleşmeye ve yürürlükteki mevzuata aykırı davranışlarından doğan hukuki sorumluluğun kendisine ait olduğunu kabul eder.",
     "12.2. Sözleşme hükümlerine aykırı hareket eden kullanıcıların hesapları, ihlalin niteliğine göre geçici olarak sınırlandırılabilir veya kapatılabilir.",
     "12.3. Platform yürütücüleri, hukuka aykırı içerikleri yayından kaldırabilir ve gerekli hâllerde yetkili mercilere bildirimde bulunabilir."
    ]
   },
   {
    "h": "13. SÖZLEŞMENİN GÜNCELLENMESİ",
    "p": [
     "Platform yürütücüleri, mevzuat değişiklikleri, teknolojik gelişmeler, kurumsal yapılanma ve platformun işleyişinden kaynaklanan ihtiyaçlar doğrultusunda bu sözleşmede değişiklik yapabilir. Kullanıcıları etkileyen esaslı değişiklikler uygun yöntemlerle duyurulur. Mevzuat gereği yeniden onay alınması gereken durumlarda kullanıcıların yeniden onayı sağlanır."
    ]
   },
   {
    "h": "14. UYGULANACAK MEVZUAT VE UYUŞMAZLIKLAR",
    "p": [
     "Bu sözleşmenin uygulanmasında Türkiye Cumhuriyeti mevzuatı, özellikle 5846 sayılı Fikir ve Sanat Eserleri Kanunu, 6698 sayılı Kişisel Verilerin Korunması Kanunu ve ilgili diğer mevzuat hükümleri esas alınır. Sözleşmeden doğabilecek uyuşmazlıkların çözümünde görevli ve yetkili yargı mercilerine başvurulur."
    ]
   },
   {
    "h": "15. YÜRÜRLÜK VE KABUL",
    "p": [
     "Kullanıcı, platforma kayıt olurken veya içerik yüklerken bu sözleşmeyi elektronik ortamda onaylamakla hükümlerini kabul eder. Mali haklara ilişkin kullanım lisansı ve gerekli diğer beyanlar, ayrıca sunulan İçerik Üretim, Kullanım ve Lisans Sözleşmesi kapsamında alınır. Elektronik onay yönteminin ilgili mali hak işlemleri bakımından kanuni şekil şartlarını karşılaması ayrıca sağlanır."
    ]
   }
  ]
 },
 "gizlilik": {
  "title": "Gizlilik ve Kişisel Verilerin Korunması Politikası",
  "secs": [
   {
    "h": "1. AMAÇ",
    "p": [
     "Bu Gizlilik ve Kişisel Verilerin Korunması Politikası, Dijital Atölye internet sitesini ziyaret eden, platforma üye olan, içerik üreten, içerik yükleyen veya platform hizmetlerinden yararlanan kullanıcıların kişisel verilerinin işlenmesine ilişkin esasları açıklamak amacıyla hazırlanmıştır.",
     "Dijital Atölye platformunda kişisel verilerin korunması, özel hayatın gizliliği ve bilgi güvenliğinin sağlanması temel ilkeler arasında yer almaktadır. Bu politika, 6698 sayılı Kişisel Verilerin Korunması Kanunu ve ilgili mevzuat hükümleri esas alınarak uygulanır."
    ]
   },
   {
    "h": "2. VERİ SORUMLUSU",
    "p": [
     "Dijital Atölye platformunun İzmir İl Millî Eğitim Müdürlüğü ile Bilim, Eğitim ve Sanat Derneği tarafından ortak yürütülmesi, bu iki yapının kendiliğinden ortak veri sorumlusu olduğu anlamına gelmez. Veri sorumlusu veya veri sorumluları, kişisel veri işleme amaç ve vasıtalarını fiilen ve hukuken kimin belirlediği incelenerek kesinleştirilmelidir.",
     "Veri sorumlusunun/sorumlularının tam unvanı: İzmir İl Milî Eğitim YEĞİTEK Şube Müdürlüğü",
     "Adres: Fevzipaşa Mahallesi, Öğretmen Sokak, No: 1, 35268 Konak / İzmir",
     "E-posta: izmir.yegitek@meb.gov.tr"
    ]
   },
   {
    "h": "3. İŞLENEBİLECEK KİŞİSEL VERİLER",
    "p": [
     "Platformun hizmetleri ve ihtiyaçlarıyla sınırlı olmak üzere aşağıdaki kişisel veriler işlenebilir:",
     "Kimlik bilgileri: Ad ve soyadı; gerekli görülmesi hâlinde kurum ve görev bilgileri.",
     "İletişim bilgileri: E-posta adresi, telefon numarası, kurum bilgileri ve iletişim tercihleri.",
     "Mesleki bilgiler: Görev yapılan kurum, branş, mesleki unvan, görev ve çalışma bilgileri, eğitim ve uzmanlık alanları.",
     "Kullanıcı işlem bilgileri: Kullanıcı adı, hesap oluşturma tarihi, sisteme giriş ve çıkış kayıtları, içerik yükleme ve güncelleme kayıtları, kullanıcı işlemleri ile onay ve kabul kayıtları.",
     "Dijital içerik bilgileri: Yüklenen eğitim materyalleri, içerik başlığı ve açıklamaları, içerik üreticisinin adı ve soyadı, oluşturulma ve güncellenme tarihleri, içerik kullanım ve telif beyanları, değerlendirme ve yayın bilgileri.",
     "Teknik bilgiler: IP adresi, işlem güvenliği kayıtları, tarayıcı ve cihaz bilgileri, oturum ve bağlantı kayıtları, çerez bilgileri ve sistem güvenliği amacıyla oluşturulan teknik kayıtlar."
    ]
   },
   {
    "h": "4. KİŞİSEL VERİLERİN İŞLENME AMAÇLARI",
    "p": [
     "Kişisel veriler; üyelik ve kullanıcı kayıt işlemlerinin gerçekleştirilmesi, kimlik ve yetki doğrulamalarının yapılması, öğretmenlerin dijital eğitim içerikleri üretmelerinin ve yüklemelerinin sağlanması, içeriklerin incelenmesi ve yayımlanması, eser sahipliği ve kullanım izinlerine ilişkin kayıtların tutulması, mesleki gelişim ve eğitim projelerinin desteklenmesi, platformun işletilmesi ve güvenliğinin sağlanması, kullanıcı taleplerinin değerlendirilmesi, mevzuattan kaynaklanan yükümlülüklerin yerine getirilmesi ve yetkili kamu kurumlarından gelen hukuka uygun taleplerin karşılanması amaçlarıyla işlenebilir."
    ]
   },
   {
    "h": "5. KİŞİSEL VERİLERİN İŞLENMESİNİN HUKUKİ SEBEPLERİ",
    "p": [
     "Kişisel veriler, 6698 sayılı Kanun'un 5'inci maddesinde düzenlenen işleme şartlarından somut faaliyete uygulanabilir olanlara dayanılarak işlenir. Bunlar; kanunlarda açıkça öngörülmesi, veri sorumlusunun hukuki yükümlülüğünü yerine getirebilmesi, bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması, ilgili kişinin temel hak ve özgürlüklerine zarar vermemek kaydıyla veri sorumlusunun meşru menfaati ve ilgili kişinin açık rızası gibi hukuki sebeplerdir.",
     "Özel nitelikli kişisel veriler söz konusu olduğunda Kanun'un 6'ncı maddesindeki şartlar ayrıca dikkate alınır. Her veri işleme faaliyeti için uygun hukuki sebep ayrıca belirlenir; açık rıza, diğer hukuki sebeplerin yerine genel ve sınırsız bir dayanak olarak kullanılmaz."
    ]
   },
   {
    "h": "6. KİŞİSEL VERİLERİN AKTARILMASI",
    "p": [
     "Kişisel veriler, işleme amaçlarıyla sınırlı olmak ve ilgili mevzuata uygun davranılmak kaydıyla İzmir İl Millî Eğitim Müdürlüğünün ilgili birimlerine, Bilim Eğitim ve Sanat Derneğine ve yetkili görevlilerine, Millî Eğitim Bakanlığına ve yetkili birimlerine, platformun teknik altyapısını sağlayan hizmet sağlayıcılara, mevzuat gereği yetkili kamu kurum ve kuruluşlarına ve hukuken yetkili yargı mercileri ile denetim makamlarına aktarılabilir.",
     "Aktarımlar, 6698 sayılı Kanun'un 8 ve 9'uncu maddeleri ile ilgili diğer mevzuatta belirtilen şartlara uygun olarak gerçekleştirilir. Yurt dışına veri aktarımı söz konusu olduğunda, yürürlükteki yurt dışına aktarım hükümleri ayrıca uygulanır."
    ]
   },
   {
    "h": "7. PLATFORMUN MİLLÎ EĞİTİM BAKANLIĞINA DEVRİ VEYA ENTEGRASYONU",
    "p": [
     "7.1. Dijital Atölye platformu ilerleyen süreçte Millî Eğitim Bakanlığı tarafından devralınabilir, Bakanlık bünyesindeki dijital eğitim sistemlerine entegre edilebilir veya Bakanlığın yetkili birimleri tarafından işletilebilir.",
     "7.2. Platformun işletilmesi, yönetilmesi ve teknik altyapısının sürdürülmesi için gerekli kişisel veriler, ilgili mevzuat hükümleri çerçevesinde Bakanlığa veya Bakanlık tarafından yetkilendirilen kurum ve kuruluşlara aktarılabilir.",
     "7.3. Kurumsal devir veya entegrasyon kapsamında gerçekleştirilecek veri aktarımı, 6698 sayılı Kanun'da belirtilen aktarım şartlarına uygun olarak yürütülür.",
     "7.4. Veri sorumlusu sıfatında veya veri işleme amaçlarında değişiklik meydana gelmesi hâlinde, ilgili kişilere mevzuata uygun bilgilendirme yapılır ve gerekli hukuki işlemler tamamlanır.",
     "7.5. Platformun devri, kullanıcıların kişisel verilerinin sınırsız veya amaç dışı kullanılmasına izin verildiği şeklinde yorumlanamaz."
    ]
   },
   {
    "h": "8. KİŞİSEL VERİLERİN SAKLANMASI VE İMHA EDİLMESİ",
    "p": [
     "Kişisel veriler, ilgili mevzuatta öngörülen süreler ve işleme amaçları için gerekli olan süre boyunca muhafaza edilir. Saklama süresi sona eren veya işlenmesini gerektiren sebepler ortadan kalkan kişisel veriler, ilgili mevzuata uygun olarak silinir, yok edilir veya anonim hâle getirilir.",
     "Dijital Atölye platformunda yer alan içeriklerin arşivlenmesi ile kullanıcıların kişisel verilerinin saklanması farklı değerlendirilir. İçeriğin eğitim amacıyla arşivlenmesi, içerik üreticisinin bütün kişisel verilerinin süresiz olarak saklanmasını gerektirmez."
    ]
   },
   {
    "h": "9. BİLGİ GÜVENLİĞİ",
    "p": [
     "Kişisel verilerin güvenliğinin sağlanması amacıyla uygun teknik ve idari tedbirler alınır. Bu kapsamda yetkisiz erişimin önlenmesi, kullanıcı hesaplarının güvenliğinin sağlanması, erişim yetkilerinin sınırlandırılması, sistem kayıtlarının korunması, veri güvenliğinin düzenli olarak değerlendirilmesi ve gerekli yedekleme ve güvenlik işlemlerinin yürütülmesi için uygun önlemler uygulanır.",
     "Kişisel verilerin hukuka aykırı olarak elde edilmesi veya üçüncü kişilerin eline geçmesi durumunda ilgili mevzuat kapsamında gerekli işlemler gerçekleştirilir."
    ]
   },
   {
    "h": "10. ÇEREZLER VE TEKNİK KAYITLAR",
    "p": [
     "Platformda kullanıcı deneyimini geliştirmek, oturum güvenliğini sağlamak ve teknik işleyişi sürdürmek amacıyla çerezlerden ve benzeri teknolojilerden yararlanılabilir.",
     "Zorunlu çerezler dışındaki analiz, performans ve reklam amaçlı çerezlerin kullanımı, ilgili mevzuatın gerektirdiği durumlarda kullanıcı tercihine ve gerekli hukuki şartlara bağlı olarak gerçekleştirilir.",
     "Kullanıcılar, tarayıcı ayarları ve platformda sunulacak tercih yönetim aracı üzerinden çerez tercihlerini yönetebilir. Kullanılan çerezlerin türleri, amaçları, süreleri ve üçüncü taraflarla ilişkisi ayrıca Çerez Politikası bölümünde açıklanır."
    ]
   },
   {
    "h": "11. ÜÇÜNCÜ KİŞİLERE AİT VERİLER VE ÖĞRENCİ BİLGİLERİ",
    "p": [
     "Platforma içerik yükleyen kullanıcılar, üçüncü kişilere ait kişisel verilerin korunmasına ilişkin mevzuata uymakla yükümlüdür.",
     "Öğrencilerin ad, soyadı ve kimlik bilgileri; fotoğraf ve videoları; ses kayıtları; başarı ve değerlendirme bilgileri ile özel hayatlarına ilişkin bilgiler, gerekli hukuki şartlar sağlanmadan platforma yüklenemez.",
     "Eğitim materyallerinde öğrenci görseli, ses kaydı veya kişisel verisi kullanılacaksa ilgili mevzuata uygun hukuki dayanakların bulunması ve gerekli hâllerde veli veya yasal temsilci izinlerinin alınması gerekir. Mümkün olan durumlarda kişisel verilerden arındırılmış, anonimleştirilmiş veya temsili materyaller tercih edilmelidir."
    ]
   },
   {
    "h": "12. İLGİLİ KİŞİNİN HAKLARI",
    "p": [
     "6698 sayılı Kanun'un 11'inci maddesi kapsamında kullanıcılar; kişisel verilerinin işlenip işlenmediğini öğrenme, işlenmişse buna ilişkin bilgi talep etme, işlenme amacını ve amaca uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini isteme, Kanun'da öngörülen şartlar çerçevesinde silinmesini veya yok edilmesini isteme, düzeltme ve silme işlemlerinin aktarıldığı üçüncü kişilere bildirilmesini isteme, münhasıran otomatik sistemlerle analiz sonucunda aleyhe bir sonuca itiraz etme ve Kanun'a aykırı veri işlenmesi sebebiyle zarara uğraması hâlinde zararın giderilmesini talep etme haklarına sahiptir."
    ]
   },
   {
    "h": "13. BAŞVURU YÖNTEMİ",
    "p": [
     "Kullanıcılar, 6698 sayılı Kanun'un 11'inci maddesi kapsamındaki taleplerini, Kanun'un 13'üncü maddesi ve ilgili başvuru usulleri doğrultusunda veri sorumlusuna iletebilir.",
     "Veri sorumlusunun/sorumlularının tam unvanı: İzmir İl Milî Eğitim YEĞİTEK Şube Müdürlüğü",
     "Adres: Fevzipaşa Mahallesi, Öğretmen Sokak, No: 1, 35268 Konak / İzmir",
     "E-posta: izmir.yegitek@meb.gov.tr Başvurular, ilgili mevzuatta öngörülen süre ve usuller çerçevesinde değerlendirilerek sonuçlandırılır."
    ]
   },
   {
    "h": "14. POLİTİKA DEĞİŞİKLİKLERİ",
    "p": [
     "Bu politika; mevzuat değişiklikleri, teknolojik gelişmeler, platformun kurumsal yapısındaki değişiklikler ve hizmetlerin kapsamındaki güncellemeler doğrultusunda yenilenebilir. Güncellenen politika platformda yayımlanır ve gerekli hâllerde kullanıcılara bilgilendirme yapılır."
    ]
   },
   {
    "h": "15. YÜRÜRLÜK",
    "p": [
     "Bu politika, Dijital Atölye platformunda yayımlandığı tarihte yürürlüğe girer. Kişisel verilerin işlenmesine ilişkin faaliyetler, yürürlükteki mevzuat ve ilgili kişilerin hakları gözetilerek gerçekleştirilir."
    ]
   }
  ]
 },
 "lisans": {
  "title": "İçerik Üretim, Kullanım ve Lisans Sözleşmesi",
  "secs": [
   {
    "h": "MADDE 1 – TARAFLAR VE AMAÇ",
    "p": [
     "Bu sözleşme; İzmir İl Millî Eğitim Müdürlüğü ile Bilim Eğitim ve Sanat Derneği iş birliğinde yürütülen Dijital Atölye platformuna içerik yükleyen öğretmenler ile platformun yürütücüsü olan kurumlar arasında, üretilen eğitim içeriklerinin kullanım esaslarını düzenlemek amacıyla hazırlanmıştır.",
     "Sözleşme; resmî ve özel eğitim kurumlarında görev yapan öğretmenleri, eğitimcileri ve platform yönetimi tarafından üyeliği uygun görülen diğer içerik üreticilerini kapsar."
    ]
   },
   {
    "h": "MADDE 2 – ESER SAHİPLİĞİ",
    "p": [
     "2.1. Öğretmen tarafından özgün olarak oluşturulan ve Dijital Atölye platformuna yüklenen içerik üzerindeki eser sahipliği, ilgili mevzuat hükümleri saklı kalmak üzere, içeriği meydana getiren kişiye aittir.",
     "2.2. Bu sözleşme, öğretmenin eser sahipliğini veya eser üzerindeki mali hakların mülkiyetini İzmir İl Millî Eğitim Müdürlüğüne, Bilim Eğitim ve Sanat Derneğine ya da Millî Eğitim Bakanlığına devretmesi anlamına gelmez.",
     "2.3. Öğretmenin eser sahipliğinden kaynaklanan manevi hakları ve adının eser sahibi olarak belirtilmesine ilişkin hakları, 5846 sayılı Fikir ve Sanat Eserleri Kanunu hükümleri çerçevesinde korunur.",
     "2.4. Birden fazla kişi tarafından ortaklaşa meydana getirilen içeriklerde, içerik üzerindeki haklar ilgili kişilerin katkıları ve yürürlükteki mevzuat doğrultusunda değerlendirilir. İçerik yükleyen kişi, diğer hak sahiplerinin gerekli izinlerini aldığını beyan eder."
    ]
   },
   {
    "h": "MADDE 3 – KULLANIM LİSANSININ VERİLMESİ",
    "p": [
     "3.1. İçerik üreticisi, Dijital Atölye platformuna yüklediği ve üzerinde kullanım yetkisi vermeye hukuken yetkili olduğu içerikler için, İzmir İl Millî Eğitim Müdürlüğüne ve Bilim Eğitim ve Sanat Derneğine ayrı ayrı ve birlikte kullanılabilecek şekilde, münhasır olmayan, bedelsiz, dünya çapında geçerli ve eser üzerindeki yasal koruma süresi boyunca devam eden bir kullanım lisansı verir.",
     "3.2. Verilen lisans, 5846 sayılı Kanun'un 21, 22, 23, 24 ve 25'inci maddelerinde düzenlenen aşağıdaki mali hakların kullanımını kapsar:",
     "a) İşleme hakkı: İçeriğin farklı dijital formatlara dönüştürülmesi, eğitim amaçlarına uygun biçimde uyarlanması, güncellenmesi, geliştirilmesi, sadeleştirilmesi, farklı yaş ve sınıf seviyelerine göre yeniden düzenlenmesi, erişilebilirlik standartlarına uyarlanması ve içeriğin esas unsurlarını koruyarak yeni eğitim materyallerinin hazırlanmasında kullanılması.",
     "b) Çoğaltma hakkı: İçeriğin dijital veya fiziksel ortamlarda, mevcut veya gelecekte geliştirilecek teknolojiler aracılığıyla çoğaltılması, kopyalanması, kaydedilmesi, yedeklenmesi ve arşivlenmesi.",
     "c) Yayma hakkı: İçeriğin basılı materyaller, dijital yayınlar, eğitim portalları, kurumsal internet siteleri, elektronik eğitim sistemleri ve benzeri ortamlarda dağıtılması ve kullanıma sunulması.",
     "ç) Temsil hakkı: İçeriğin öğretmen eğitimlerinde, öğrenci etkinliklerinde, seminerlerde, konferanslarda, bilimsel toplantılarda, eğitim organizasyonlarında ve diğer eğitim faaliyetlerinde sunulması ve gösterilmesi.",
     "d) Umuma iletim hakkı: İçeriğin internet, intranet, çevrim içi eğitim sistemleri, mobil uygulamalar, dijital öğrenme platformları, uzaktan eğitim sistemleri, sosyal medya ve benzeri mevcut veya gelecekte geliştirilecek iletişim araçları üzerinden kullanıcılara iletilmesi, erişime sunulması ve paylaşılması.",
     "3.3. Bu lisans, içeriklerin eğitim ve öğretim faaliyetleri, öğretmenlerin mesleki gelişimi, öğrencilerin öğrenme süreçleri, bilimsel çalışmalar, eğitim teknolojilerinin geliştirilmesi ve kamu yararı amaçlarıyla kullanılmasını kapsar.",
     "3.4. İçeriklerin yukarıda belirtilen amaçlarla kullanılması, çoğaltılması, yayımlanması, arşivlenmesi, eğitim faaliyetlerine dâhil edilmesi veya başka eğitim sistemlerine aktarılması karşılığında içerik üreticisine ayrıca bir telif, lisans veya kullanım bedeli ödenmez.",
     "3.5. Verilen lisans münhasır değildir. İçerik üreticisi, kendi eserini kullanmaya, yayımlamaya, geliştirmeye ve üçüncü kişilere mevzuata uygun şekilde lisanslamaya devam edebilir."
    ]
   },
   {
    "h": "MADDE 4 – KURUMSAL KULLANIM VE ALT LİSANS YETKİSİ",
    "p": [
     "4.1. İzmir İl Millî Eğitim Müdürlüğü ve Bilim Eğitim ve Sanat Derneği, kendilerine verilen kullanım lisansı kapsamında içerikleri doğrudan kullanabilir ve eğitim amaçlı faaliyetlerin yürütülmesi için yetkili birimlerine kullandırabilir.",
     "4.2. Platform yürütücüleri, içeriklerin eğitim ve kamu yararı amaçlarıyla kullanılmasını sağlamak üzere Millî Eğitim Bakanlığına, Bakanlığın merkez ve taşra teşkilatına, bağlı ve ilgili birimlerine, resmî eğitim kurumlarına ve Bakanlık tarafından yetkilendirilen eğitim platformlarına kullanım izni ve alt lisans verebilir.",
     "4.3. Alt lisans ve kullanım yetkileri, bu sözleşmede belirtilen amaç, kapsam ve bedelsizlik koşullarını aşamaz. İçeriğin ticari amaçlarla satılması veya ticari ürün olarak pazarlanması bu yetkinin dışındadır.",
     "4.4. İçeriklerin kamu kurumları, üniversiteler ve eğitim alanında faaliyet gösteren diğer kurumlarla eğitim amaçlı paylaşılması, bu sözleşmenin kapsamındaki kullanım koşullarına uygun olarak gerçekleştirilebilir."
    ]
   },
   {
    "h": "MADDE 5 – MİLLÎ EĞİTİM BAKANLIĞINA DEVİR VE ENTEGRASYON",
    "p": [
     "5.1. Dijital Atölye platformunun Millî Eğitim Bakanlığına devredilmesi, Bakanlık bünyesindeki sistemlere entegre edilmesi, Bakanlık tarafından işletilmesi veya başka bir resmî dijital eğitim platformuyla birleştirilmesi mümkündür.",
     "5.2. İçerik üreticisi, bu sözleşme ile İzmir İl Millî Eğitim Müdürlüğü ve Bilim Eğitim ve Sanat Derneğine verdiği kullanım lisansının, platformun kurumsal devri veya entegrasyonu hâlinde, aynı kapsam ve koşullarla Millî Eğitim Bakanlığına ve Bakanlık tarafından belirlenen yetkili kurumlara aktarılmasına önceden izin verir.",
     "5.3. Bu aktarım; içeriklerin Bakanlık sistemlerinde saklanmasını, çoğaltılmasını, yayımlanmasını, güncellenmesini, eğitim faaliyetlerinde kullanılmasını, diğer dijital eğitim ortamlarına aktarılmasını ve eğitim amacıyla öğretmen ve öğrencilerin erişimine sunulmasını kapsar.",
     "5.4. Millî Eğitim Bakanlığı, kendisine aktarılan lisans kapsamında içerikleri, Bakanlığın eğitim ve öğretim faaliyetlerini yürütmekle görevli birimleri ve yetkilendirdiği kamu kurumları aracılığıyla kullanabilir.",
     "5.5. Kurumsal devir veya entegrasyon nedeniyle içerik üreticisinin eser sahipliği ve mali hakların mülkiyeti değişmez. Bu sözleşmeyle yalnızca kullanım lisansı ve sözleşmede açıkça belirtilen yetkiler aktarılır.",
     "5.6. Kurumsal devir, platformun işletilmesinin sona ermesi veya teknik altyapının değiştirilmesi, daha önce geçerli şekilde verilmiş kullanım lisansını kendiliğinden ortadan kaldırmaz."
    ]
   },
   {
    "h": "MADDE 6 – SÜRE VE COĞRAFİ KAPSAM",
    "p": [
     "6.1. Bu sözleşme kapsamında verilen kullanım lisansı, Türkiye Cumhuriyeti sınırlarıyla sınırlı olmayıp dünya çapında geçerlidir.",
     "6.2. Kullanım lisansı, ilgili eserin 5846 sayılı Kanun ve ilgili mevzuat uyarınca korunduğu süre boyunca geçerlidir.",
     "6.3. Lisans, içeriklerin arşivlenmesi, yedeklenmesi, teknik olarak güncellenmesi ve kurumsal platformlar arasında aktarılması işlemlerini de kapsar.",
     "6.4. Sözleşmenin sona ermesi veya kullanıcının platform üyeliğini sonlandırması, daha önce geçerli olarak verilmiş lisansın devamına ilişkin hükümleri ortadan kaldırmaz. Lisansın sona ermesi, değiştirilmesi veya geri alınması talepleri sözleşme ve yürürlükteki mevzuat çerçevesinde değerlendirilir."
    ]
   },
   {
    "h": "MADDE 7 – MANEVİ HAKLAR VE ESERDE DEĞİŞİKLİK",
    "p": [
     "7.1. İçerik üreticisinin eser sahipliğinden kaynaklanan manevi hakları saklıdır.",
     "7.2. İçerik üreticisinin adı ve soyadı, teknik ve kurumsal imkânlar ölçüsünde, içeriğin yayımlandığı alanlarda eser sahibi olarak belirtilir.",
     "7.3. İçeriğin teknik formata dönüştürülmesi, yazım ve biçimlendirme hatalarının giderilmesi, erişilebilirlik düzenlemelerinin yapılması ve eğitim amaçlı güncellenmesi mümkündür.",
     "7.4. Eserin özünü, anlamını, niteliğini veya içerik üreticisinin itibarını zedeleyebilecek değişiklikler, eser sahibinin manevi hakları gözetilerek gerçekleştirilir."
    ]
   },
   {
    "h": "MADDE 8 – TİCARİ KULLANIMIN SINIRLANDIRILMASI",
    "p": [
     "8.1. Bu sözleşmeyle verilen lisans, eğitim ve kamu yararı amaçlı kullanımları kapsar.",
     "8.2. İçeriklerin doğrudan satılması, ücretli ticari ürün olarak pazarlanması, ticari lisanslama yoluyla üçüncü kişilere kullandırılması veya ticari bir hizmetin temel unsuru hâline getirilmesi bu sözleşmenin kapsamı dışındadır.",
     "8.3. Ticari kullanımın gündeme gelmesi hâlinde eser sahibinin ayrıca yazılı izni alınır.",
     "8.4. Kamu kurumlarının mevzuattan kaynaklanan yetkileri saklıdır."
    ]
   },
   {
    "h": "MADDE 9 – ÜÇÜNCÜ KİŞİLERE AİT MATERYALLER",
    "p": [
     "9.1. İçerik üreticisi, yüklediği materyallerde kullandığı üçüncü kişilere ait görsel, ses, video, yazılım, metin ve benzeri unsurlar için gerekli kullanım izinlerine sahip olduğunu beyan eder.",
     "9.2. Üçüncü kişilere ait materyaller üzerindeki haklar, bu sözleşme ile platform yürütücülerine devredilmiş veya lisanslanmış sayılmaz.",
     "9.3. Açık lisanslı materyallerin kullanımında ilgili lisans koşullarına uyulur."
    ]
   },
   {
    "h": "MADDE 10 – YÜRÜRLÜK VE ELEKTRONİK ONAY",
    "p": [
     "10.1. Bu sözleşme, içerik üreticisinin elektronik ortamda onay verdiği tarihte yürürlüğe girer.",
     "10.2. Elektronik onay işleminin hangi kullanıcı tarafından, hangi tarihte, hangi sözleşme sürümü üzerinden gerçekleştirildiği kayıt altına alınır.",
     "10.3. Bu sözleşmede düzenlenen mali haklara ilişkin kullanım lisansı, 5846 sayılı Kanun'un 52'nci maddesi kapsamında yazılı şekil ve hakların ayrı ayrı belirtilmesi koşulları gözetilerek uygulanır.",
     "Elektronik onay yönteminin bu koşulları karşılayıp karşılamadığı, uygulamaya alınmadan önce hukuken doğrulanır.",
     "10.4. Sözleşme hükümlerinde değişiklik yapılması hâlinde, ilgili değişiklikler kullanıcılara duyurulur ve hukuken gerekli durumlarda yeniden onay alınır.",
     "İşbu sözleşmeyi okuduğumu, anladığımı ve yukarıda belirtilen koşulları kabul ettiğimi beyan ederim."
    ]
   }
  ]
 }
};
