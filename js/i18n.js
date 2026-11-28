// Language switch (English / Türkçe). Text is written in English in the code; when Turkish is on,
// every piece of text on screen is translated as it appears (menus, HUD, banners, toasts, tooltips).
import { G, saveSettings } from './state.js';

export const LANGS = { en: '🇬🇧 English', tr: '🇹🇷 Türkçe' };

// English → Turkish. Longer phrases are matched first, so whole sentences win over single words.
const TR = {
  // ---- start screen / account ----
  'Fast FPS in your browser. Log in to save your levels, credits, guns and upgrades.': 'Tarayıcında hızlı FPS. Seviyeni, coinlerini, silahlarını ve yükseltmelerini kaydetmek için giriş yap.',
  'Fast FPS in your browser. Log in to save your levels, coins, guns and upgrades.': 'Tarayıcında hızlı FPS. Seviyeni, coinlerini, silahlarını ve yükseltmelerini kaydetmek için giriş yap.',
  'Pick a name and jump in. Click the game to lock your mouse, press Esc to get it back.': 'Bir isim seç ve oyuna gir. Fareyi kilitlemek için oyuna tıkla, geri almak için Esc tuşuna bas.',
  'PREVIEW BUILD • offline vs bots • your coins & unlocks save on this device': 'ÖNİZLEME • botlara karşı çevrimdışı • coinlerin ve açtıkların bu cihazda kaydedilir',
  'Already play': 'Zaten oynuyor musun:', 'Use the same username and password.': 'Aynı kullanıcı adı ve şifreyi kullan.',
  'Log in': 'Giriş yap', 'Create account': 'Hesap oluştur', 'Play as guest': 'Misafir olarak oyna',
  'LOG IN ▶': 'GİRİŞ YAP ▶', 'CREATE ACCOUNT ▶': 'HESAP OLUŞTUR ▶', 'PLAY AS GUEST ▶': 'MİSAFİR OLARAK OYNA ▶', 'PLAY ▶': 'OYNA ▶',
  'Please wait…': 'Lütfen bekle…', 'Username': 'Kullanıcı adı', 'Password': 'Şifre', 'Repeat password': 'Şifreyi tekrarla',
  'Password (6+ characters)': 'Şifre (en az 6 karakter)', 'Pick a name': 'Bir isim seç',
  'Guests can play everything, but XP, coins and unlocks are': 'Misafirler her şeyi oynayabilir ama XP, coin ve açılan eşyalar',
  'not saved': 'kaydedilmez', 'Pick a name with at least 2 characters': 'En az 2 karakterli bir isim seç',
  'Username: 3–16 letters, numbers or _': 'Kullanıcı adı: 3–16 harf, rakam veya _', "Passwords don't match": 'Şifreler eşleşmiyor',
  'Wrong username or password': 'Kullanıcı adı veya şifre yanlış', 'That username is taken': 'Bu kullanıcı adı alınmış',
  'Password must be at least 6 characters': 'Şifre en az 6 karakter olmalı', 'Could not reach the server': 'Sunucuya ulaşılamadı',
  'Enter your username and password': 'Kullanıcı adını ve şifreni gir', 'This account is banned.': 'Bu hesap yasaklandı.',
  'Account banned': 'Hesap yasaklandı', 'This account has been banned by an admin.': 'Bu hesap bir yönetici tarafından yasaklandı.',
  'Use another account': 'Başka hesap kullan', 'Loading Baseplate Arena…': 'Baseplate Arena yükleniyor…',
  "Accounts need Supabase, which couldn't be reached. You can still play as a guest.": 'Hesaplar için sunucuya ulaşılamadı. Yine de misafir olarak oynayabilirsin.',
  'If this never goes away, your network may be blocking cdn.jsdelivr.net': 'Bu ekran gitmezse ağın cdn.jsdelivr.net adresini engelliyor olabilir',
  'Language': 'Dil', 'LANGUAGE': 'DİL',

  // ---- lobby ----
  '🤖 PLAY VS BOTS': '🤖 BOTLARA KARŞI OYNA', '🌐 PLAY ONLINE': '🌐 ÇEVRİMİÇİ OYNA',
  'Click the screen to look around • Shoot the dummies to test guns • T chat • X emotes • P camera • Esc to free your mouse':
    'Etrafa bakmak için ekrana tıkla • Silahları denemek için mankenlere ateş et • T sohbet • X dans • P kamera • Fareyi bırakmak için Esc',
  'Loadout': 'Teçhizat', 'Armory': 'Cephanelik', 'Locker': 'Dolap', 'Missions': 'Görevler', 'Profile': 'Profil',
  'Leaders': 'Liderler', 'Friends': 'Arkadaşlar', 'Settings': 'Ayarlar', 'Admin': 'Yönetici',
  'Progress isn\'t saved': 'İlerleme kaydedilmiyor', 'GUEST': 'MİSAFİR', 'Sign in': 'Giriş yap', 'online': 'çevrimiçi', 'offline': 'çevrimdışı',
  'Click to play': 'Oynamak için tıkla', '🖱️ Click to play': '🖱️ Oynamak için tıkla', 'Dummy': 'Manken',
  'Say something… (Enter to send, Esc to cancel)': 'Bir şey yaz… (göndermek için Enter, iptal için Esc)',
  'EMOTES': 'DANSLAR', 'Unlock more in the Locker • X to close': 'Dolaptan daha fazlasını aç • kapatmak için X',
  '🎥 Third person (P to switch)': '🎥 Üçüncü şahıs kamera (değiştirmek için P)', '👁️ First person (P to switch)': '👁️ Birinci şahıs kamera (değiştirmek için P)',
  'Sound muted': 'Ses kapatıldı', 'Sound on': 'Ses açıldı',

  // ---- play vs bots ----
  '🎮 Play vs Bots': '🎮 Botlara Karşı Oyna', 'MODE': 'MOD', 'MAP': 'HARİTA', 'Random': 'Rastgele',
  'BOT DIFFICULTY': 'BOT ZORLUĞU', '— harder bots give more XP': '— zor botlar daha fazla XP verir',
  'Easy': 'Kolay', 'Normal': 'Normal', 'Hard': 'Zor', 'Insane': 'Çılgın',
  'DUEL SIZE': 'DÜELLO BOYUTU', '2v2 (bot teammate)': '2v2 (bot takım arkadaşı)', 'TEAM SIZE': 'TAKIM BOYUTU', 'NUMBER OF BOTS': 'BOT SAYISI',
  '▶ START': '▶ BAŞLAT',
  'Free For All': 'Herkes Tek', 'FREE FOR ALL': 'HERKES TEK', 'Team Deathmatch': 'Takım Ölüm Maçı', 'TEAM DEATHMATCH': 'TAKIM ÖLÜM MAÇI',
  'Gun Game': 'Silah Oyunu', 'GUN GAME': 'SİLAH OYUNU', 'Duels': 'Düellolar', 'DUELS': 'DÜELLOLAR', 'Duel': 'Düello',
  'Everyone for themselves. Most kills when time runs out wins.': 'Herkes kendi için. Süre bittiğinde en çok öldüren kazanır.',
  'Red vs Blue. First team to 40 kills.': 'Kırmızı - Mavi. 40 öldürmeye ilk ulaşan takım kazanır.',
  'Every kill gives you a new weapon. First to 25 kills wins. Knife kills set people back!': 'Her öldürme sana yeni bir silah verir. 25 öldürmeye ilk ulaşan kazanır. Bıçakla öldürülen bir silah geri düşer!',
  '1v1 or 2v2 rounds. No respawns in a round. First to 5 rounds.': '1v1 veya 2v2 raunt. Raunt içinde yeniden doğma yok. 5 raunt alan kazanır.',
  'Warehouse': 'Depo', 'Desert Town': 'Çöl Kasabası', 'Neon Arena': 'Neon Arena', 'Skyline': 'Gökdelenler',

  // ---- online / party / quick play ----
  '🌐 Online': '🌐 Çevrimiçi', '⚡ QUICK PLAY — get matched with other players (bots fill empty spots)': '⚡ HIZLI OYUN — diğer oyuncularla eşleş (boş yerleri botlar doldurur)',
  '💀 Free For All': '💀 Herkes Tek', '🤝 Team Deathmatch': '🤝 Takım Ölüm Maçı', '🔄 Gun Game': '🔄 Silah Oyunu', '⚔️ Duel 1v1': '⚔️ Düello 1v1', '⚔️ Duel 2v2': '⚔️ Düello 2v2',
  'PRIVATE PARTY': 'ÖZEL PARTİ', '＋ CREATE PARTY': '＋ PARTİ KUR', 'JOIN WITH CODE': 'KODLA KATIL', 'JOIN': 'KATIL', 'PUBLIC PARTIES': 'AÇIK PARTİLER',
  'No public parties right now.': 'Şu an açık parti yok.', "'s party": ' partisi', 'Creating party…': 'Parti kuruluyor…',
  'Party created — share the code!': 'Parti kuruldu — kodu paylaş!', 'Could not create a party.': 'Parti kurulamadı.',
  'Codes are 6 characters': 'Kodlar 6 karakterdir', 'Joined the party!': 'Partiye katıldın!', 'Party is full.': 'Parti dolu.', 'Party is full': 'Parti dolu',
  'Match already started.': 'Maç zaten başladı.', 'That match already started': 'O maç zaten başladı', 'Party not found.': 'Parti bulunamadı.',
  'The party was closed': 'Parti kapatıldı', 'invited you to a party': 'seni bir partiye davet etti', 'That party is gone or full': 'O parti kapandı veya dolu',
  '👥 Party': '👥 Parti', 'PARTY CODE': 'PARTİ KODU', 'COPY': 'KOPYALA', 'INVITE FRIENDS': 'ARKADAŞ DAVET ET', 'Code copied!': 'Kod kopyalandı!',
  'PLAYERS': 'OYUNCULAR', 'RED TEAM': 'KIRMIZI TAKIM', 'BLUE TEAM': 'MAVİ TAKIM', 'click to join': 'katılmak için tıkla', 'Open': 'Boş', '🤖 Bot': '🤖 Bot',
  'VOTE FOR A MAP': 'HARİTA İÇİN OY VER', 'MATCH SIZE (with bots)': 'MAÇ BOYUTU (botlarla)', 'EMPTY SPOTS': 'BOŞ YERLER',
  'Fill with bots': 'Botlarla doldur', 'Real players only': 'Sadece gerçek oyuncular', 'WHO CAN JOIN': 'KİM KATILABİLİR', '🔒 Private': '🔒 Özel', '🌍 Public': '🌍 Açık',
  'Waiting for the host…': 'Kurucu bekleniyor…', '← Leave party': '← Partiden ayrıl',
  'Need at least 2 players (or turn on bots)': 'En az 2 oyuncu gerekli (veya botları aç)', 'Both teams need a player (or turn on bots)': 'İki takımda da oyuncu olmalı (veya botları aç)',
  '⚡ Quick Play': '⚡ Hızlı Oyun', 'Joining the queue…': 'Sıraya giriliyor…', 'Could not join the queue.': 'Sıraya girilemedi.',
  'Searching for players…': 'Oyuncu aranıyor…', 'players found': 'oyuncu bulundu', 'Starting in': 'Başlıyor:', 'Starting…': 'Başlıyor…', 'Waiting': 'Bekleniyor',
  'Nobody around — play vs bots instead': 'Kimse yok — botlara karşı oyna', 'Cancel': 'İptal', 'Match found! Connecting…': 'Maç bulundu! Bağlanılıyor…',
  'Matchmaking failed — try again': 'Eşleştirme başarısız — tekrar dene',
  'Online play (Quick Play, parties, friends) is switched off in this preview. It works in the full version once it\'s on GitHub Pages with Supabase.':
    'Çevrimiçi oyun (Hızlı Oyun, partiler, arkadaşlar) bu önizlemede kapalı. Tam sürüm GitHub Pages ve Supabase üzerinde çalışır.',
  'Try 🤖 Play vs Bots: every mode and map works here.': '🤖 Botlara Karşı Oyna\'yı dene: tüm modlar ve haritalar burada çalışır.',
  "Online play needs Supabase, which couldn't be reached. Check your internet (or ad-blocker / VPN) and refresh. Bots still work.":
    'Çevrimiçi oyun için sunucuya ulaşılamadı. İnternetini (veya reklam engelleyici / VPN) kontrol et ve yenile. Botlar yine çalışır.',

  // ---- loadout / armory / locker ----
  '🎒 Loadout': '🎒 Teçhizat', 'PRIMARY': 'ANA SİLAH', 'SECONDARY': 'YAN SİLAH', 'MELEE': 'YAKIN DÖVÜŞ', 'UTILITY': 'EKİPMAN',
  'EQUIPPED': 'KUŞANILDI', 'EQUIP': 'KUŞAN', 'OWNED': 'SAHİPSİN', 'Account needed': 'Hesap gerekli', 'BUY': 'SATIN AL',
  'DMG': 'HASAR', 'RATE': 'HIZ', 'RANGE': 'MENZİL',
  'Change scopes, attachments, camos and upgrade levels in the 🔧 Armory.': 'Dürbün, eklenti, kamuflaj ve yükseltmeleri 🔧 Cephanelik\'te değiştir.',
  'You start with the Assault Rifle, Handgun, Knife and Frag Grenade. Buy everything else with coins from matches.':
    'Saldırı Tüfeği, Tabanca, Bıçak ve El Bombası ile başlarsın. Gerisini maçlardan kazandığın coinlerle satın al.',
  '🔧 Armory': '🔧 Cephanelik', '(locked — unlock in Loadout)': '(kilitli — Teçhizat\'tan aç)', 'Damage': 'Hasar', 'Fire rate': 'Atış hızı', 'Mag': 'Şarjör',
  'Reload': 'Şarjör değiştirme', 'Recoil': 'Geri tepme', 'Range': 'Menzil', 'UPGRADE LEVEL': 'YÜKSELTME SEVİYESİ',
  '— each level: +5% damage, −6% recoil, −5% reload': '— her seviye: +%5 hasar, −%6 geri tepme, −%5 şarjör süresi',
  'Upgrades need an account.': 'Yükseltmeler için hesap gerekli.', '⬆ Upgrade to': '⬆ Yükselt:', 'MAX LEVEL': 'MAKS SEVİYE',
  '🔭 OPTIC / SCOPE': '🔭 NİŞANGAH / DÜRBÜN', '🔩 BARREL': '🔩 NAMLU', '📦 MAGAZINE': '📦 ŞARJÖR', '✊ UNDERBARREL': '✊ NAMLU ALTI', '🎨 CAMO': '🎨 KAMUFLAJ',
  'None': 'Yok', 'Iron Sights': 'Demir Nişangah', 'Red Dot': 'Kırmızı Nokta', 'Holographic': 'Holografik', '2× Scope': '2× Dürbün', '4× Scope': '4× Dürbün',
  '8× Sniper Scope': '8× Keskin Nişancı Dürbünü', 'Compensator': 'Kompansatör', 'Suppressor': 'Susturucu', 'Long Barrel': 'Uzun Namlu',
  'Extended Mag': 'Uzatılmış Şarjör', 'Fast Mag': 'Hızlı Şarjör', 'Vertical Grip': 'Dikey Tutamak', 'Laser Sight': 'Lazer Nişangah',
  'Factory': 'Fabrika', 'Forest': 'Orman', 'Desert': 'Çöl', 'Urban': 'Şehir', 'Tiger': 'Kaplan', 'Ruby': 'Yakut', 'Gold': 'Altın', 'Diamond': 'Elmas', 'Galaxy': 'Galaksi',
  'Attachments need an account': 'Eklentiler için hesap gerekli', 'Camos need an account': 'Kamuflajlar için hesap gerekli',
  '🎩 Locker': '🎩 Dolap', '🎩 Hats': '🎩 Şapkalar', '🧍 Outfits': '🧍 Kıyafetler', '🏷️ Name colours': '🏷️ İsim renkleri', '🕺 Emotes': '🕺 Danslar',
  'Guests can only use the free ones.': 'Misafirler sadece ücretsiz olanları kullanabilir.', 'You have': 'Paran:', 'Press': 'Bas:', 'in the lobby to emote.': 'lobide dans etmek için.',
  'In team modes your shirt shows your team colour.': 'Takım modlarında tişörtün takım renginde görünür.',
  'unlocked!': 'açıldı!', 'upgraded to': 'yükseltildi:', 'Not enough coins': 'Yeterli coin yok', 'not enough coins': 'yeterli coin yok', 'already owned': 'zaten sahipsin',
  'Unlock': 'Aç:', 'Buy': 'Satın al:', 'for': 'fiyatı', 'coins?': 'coin?', '(works on every gun)': '(her silahta çalışır)',
  'Yes': 'Evet', 'No': 'Hayır', 'Confirm': 'Onayla',
  // hats / outfits / names / emotes
  'No Hat': 'Şapka Yok', 'Baseball Cap': 'Beyzbol Şapkası', 'Ninja Band': 'Ninja Bandı', 'Wizard Hat': 'Büyücü Şapkası', 'Viking Helmet': 'Viking Miğferi',
  'Knight Helmet': 'Şövalye Miğferi', 'Robot Head': 'Robot Kafa', 'Royal Crown': 'Kraliyet Tacı', 'Halo': 'Hale',
  'Classic': 'Klasik', 'Soldier': 'Asker', 'Arctic Ops': 'Kutup Timi', 'Desert Nomad': 'Çöl Göçebesi', 'Shadow Ninja': 'Gölge Ninja', 'Secret Agent': 'Gizli Ajan',
  'Zombie': 'Zombi', 'Neon Runner': 'Neon Koşucu', 'Mech Suit': 'Robot Zırh', 'Royal Guard': 'Kraliyet Muhafızı', 'Golden Legend': 'Altın Efsane',
  'White': 'Beyaz', 'Ice Blue': 'Buz Mavisi', 'Bubblegum': 'Sakız Pembesi', 'Crimson': 'Kızıl', 'Royal Purple': 'Kraliyet Moru', 'Rainbow': 'Gökkuşağı',
  'Wave': 'El Salla', 'Cheer': 'Sevin', 'Sit': 'Otur', 'Bow': 'Selam Ver', 'Laugh': 'Gül', 'Dance': 'Dans', 'Flex': 'Kas Göster', 'Spin': 'Dön',

  // ---- missions / profile / leaderboards / friends ----
  '📜 Missions': '📜 Görevler', 'DAILY': 'GÜNLÜK', 'WEEKLY': 'HAFTALIK', '— resets in': '— sıfırlanma:', 'CLAIMED ✓': 'ALINDI ✓', 'CLAIM': 'AL',
  'Missions needs an account.': 'Görevler için hesap gerekli.', 'A profile needs an account.': 'Profil için hesap gerekli.', 'Friends needs an account.': 'Arkadaşlar için hesap gerekli.',
  'needs an account.': 'için hesap gerekli.', 'Sign in / Sign up': 'Giriş yap / Kayıt ol', 'Loading…': 'Yükleniyor…',
  'Missions are in the full version.': 'Görevler tam sürümde var.',
  '👤 Profile': '👤 Profil', 'Matches': 'Maçlar', 'Wins': 'Galibiyetler', 'Win rate': 'Kazanma oranı', 'Kills': 'Öldürmeler', 'Deaths': 'Ölümler',
  'Headshots': 'Kafa vuruşları', 'Headshot %': 'Kafa vuruşu %', 'Time played': 'Oynama süresi', 'Unlocks': 'Açılanlar', 'Member since': 'Üyelik tarihi',
  '🏆 Leaderboards': '🏆 Liderlik Tabloları', '📜 Missions ': '📜 Görevler ', 'RECENT MATCHES': 'SON MAÇLAR', 'No matches yet!': 'Henüz maç yok!',
  'Could not load': 'Yüklenemedi', 'WIN': 'GALİBİYET', 'LOSS': 'MAĞLUBİYET', 'bots': 'botlar', 'All time': 'Tüm zamanlar', 'This week': 'Bu hafta',
  'Nobody yet!': 'Henüz kimse yok!', 'Offline': 'Çevrimdışı',
  '🤝 Friends': '🤝 Arkadaşlar', 'Add a friend by username': 'Kullanıcı adıyla arkadaş ekle', 'ADD': 'EKLE', 'ACCEPT': 'KABUL ET', 'DECLINE': 'REDDET',
  'request sent': 'istek gönderildi', 'in the Arena lobby': 'Arena lobisinde', 'INVITE': 'DAVET ET', 'Invite sent!': 'Davet gönderildi!',
  'You are now friends!': 'Artık arkadaşsınız!', 'Friend request sent': 'Arkadaşlık isteği gönderildi', 'Remove this friend?': 'Bu arkadaşı silmek istiyor musun?',
  'Create a party first to invite online friends.': 'Çevrimiçi arkadaşları davet etmek için önce parti kur.',

  // ---- settings / account ----
  '⚙️ Settings': '⚙️ Ayarlar', 'ACCOUNT': 'HESAP', 'Guest:': 'Misafir:', 'Signed in as': 'Giriş yapılan hesap:', 'Log out': 'Çıkış yap',
  'MOUSE SENSITIVITY': 'FARE HASSASİYETİ', 'FIELD OF VIEW': 'GÖRÜŞ AÇISI', 'VOLUME': 'SES', 'SHADOWS': 'GÖLGELER', 'On': 'Açık', 'Off (faster)': 'Kapalı (daha hızlı)',
  'CAMERA': 'KAMERA', 'First person': 'Birinci şahıs', 'Third person': 'Üçüncü şahıs', '(press P in game)': '(oyunda P tuşuna bas)',
  'CONTROLS': 'KONTROLLER', 'Reset preview progress': 'Önizleme ilerlemesini sıfırla', 'Reset all preview coins, unlocks and upgrades?': 'Tüm önizleme coinleri, açılanlar ve yükseltmeler sıfırlansın mı?',
  '🔑 Sign in': '🔑 Giriş yap', '🔑 Account': '🔑 Hesap',
  // controls list
  'Move': 'Hareket', 'Aim': 'Nişan al', 'Shoot': 'Ateş et', 'Aim down sights': 'Nişangahtan bak', 'Sprint': 'Koş', 'Crouch / slide (while sprinting)': 'Eğil / kay (koşarken)',
  'Jump': 'Zıpla', 'Switch weapon': 'Silah değiştir', 'Last weapon': 'Önceki silah', 'Throw utility': 'Ekipman fırlat', 'Scoreboard': 'Skor tablosu', 'Chat': 'Sohbet',
  'Emotes (lobby)': 'Danslar (lobi)', 'Switch camera (1st / 3rd person)': 'Kamera değiştir (1. / 3. şahıs)', 'Mute': 'Sesi kapat', 'Fullscreen': 'Tam ekran',
  'Free your mouse': 'Fareyi serbest bırak', 'Mouse': 'Fare', 'Left click': 'Sol tık', 'Right click': 'Sağ tık', 'Wheel': 'Tekerlek',

  // ---- admin ----
  '🛠️ Admin': '🛠️ Yönetici', 'Admins only.': 'Sadece yöneticiler.', 'Search username': 'Kullanıcı adı ara', 'SEARCH': 'ARA', 'Searching…': 'Aranıyor…',
  'No players found': 'Oyuncu bulunamadı', 'RESET PASSWORD (works for both games)': 'ŞİFRE SIFIRLA (iki oyunda da geçerli)', 'New password (6+ characters)': 'Yeni şifre (en az 6 karakter)',
  'SET': 'AYARLA', 'Tell the player their username and this new password.': 'Oyuncuya kullanıcı adını ve bu yeni şifreyi söyle.', 'CREDITS / XP': 'COIN / XP', 'COINS / XP': 'COIN / XP',
  'APPLY': 'UYGULA', 'UNLOCK ITEM': 'EŞYA AÇ', 'GIVE': 'VER', 'WEAPON LEVEL': 'SİLAH SEVİYESİ', 'Ban player': 'Oyuncuyu yasakla', 'Unban': 'Yasağı kaldır',
  'Make admin': 'Yönetici yap', 'Remove admin': 'Yöneticiliği kaldır', 'Updated': 'Güncellendi', 'Item given': 'Eşya verildi', 'Weapon level set': 'Silah seviyesi ayarlandı',
  'At least 6 characters': 'En az 6 karakter', 'Banned': 'Yasaklandı', 'Unbanned': 'Yasak kaldırıldı',

  // ---- match / HUD ----
  'FIGHT!': 'SAVAŞ!', 'ROUND': 'RAUNT', 'WINS THE ROUND': 'RAUNDU KAZANDI', 'RED': 'KIRMIZI', 'BLUE': 'MAVİ', 'DRAW': 'BERABERE', 'first to': 'ilk', 'rounds': 'raunt',
  'FINAL WEAPON — get a knife kill to win!': 'SON SİLAH — kazanmak için bıçakla öldür!', 'ELIMINATED': 'ÖLDÜRÜLDÜ', 'HEADSHOT': 'KAFADAN', '🎯 HEADSHOT': '🎯 KAFADAN',
  'UNSTOPPABLE': 'DURDURULAMAZ', 'KILLING SPREE': 'ÖLÜM SERİSİ', 'RAMPAGE': 'KATLİAM', 'kill streak': 'öldürme serisi',
  'Killed by': 'Seni öldüren:', 'with': '—', 'They had': 'Kalan canı:', 'health left': 'can',
  '💥 You blew yourself up': '💥 Kendini havaya uçurdun', '☠️ You fell out of the map': '☠️ Haritadan düştün', 'You died': 'Öldün',
  'Respawning in': 'Yeniden doğuluyor:', 'Waiting for the round to end…': 'Raundun bitmesi bekleniyor…',
  'VICTORY!': 'ZAFER!', 'DEFEAT': 'YENİLGİ', 'BACK TO LOBBY': 'LOBİYE DÖN', 'wins': 'kazandı', 'Leader': 'Lider', 'Top': 'Lider', 'You': 'Sen',
  'Player': 'Oyuncu', 'Weapon': 'Silah', 'hold Tab': 'Tab basılı tut', '⏏ Leave': '⏏ Ayrıl', 'Click again to leave': 'Ayrılmak için tekrar tıkla',
  'Leave match': 'Maçtan ayrıl', 'left the match': 'maçtan ayrıldı', 'You are now hosting this match': 'Artık bu maçın kurucususun',
  'No utility left — it refills when you respawn': 'Ekipman kalmadı — yeniden doğunca dolar', 'RELOAD': 'ŞARJÖR', 'Reloading': 'Şarjör değiştiriliyor',
  'Playing as a guest — create an account to earn XP, coins and unlocks.': 'Misafir olarak oynuyorsun — XP, coin ve eşya kazanmak için hesap oluştur.',
  "Couldn't save:": 'Kaydedilemedi:', 'LEVEL UP!': 'SEVİYE ATLADIN!', 'Level': 'Seviye', 'coins': 'coin', 'Coins': 'Coin', 'COINS': 'COİN',
  'too soon': 'çok erken', 'Match too short for rewards (play at least 40 seconds)': 'Ödül için maç çok kısa (en az 40 saniye oyna)',
  'Time': 'Süre', 'Accuracy': 'İsabet',

  '🎯 SHOOTING RANGE — test your loadout': '🎯 ATIŞ POLİGONU — teçhizatını dene', '🏆 TOP PLAYERS': '🏆 EN İYİ OYUNCULAR', 'No players yet!': 'Henüz oyuncu yok!',
  '🌐 LANGUAGE': '🌐 DİL', '🎥 CAMERA': '🎥 KAMERA', '🎮 CONTROLS': '🎮 KONTROLLER', 'Space': 'Boşluk',
  '📜 Daily and weekly missions are in the full version.': '📜 Günlük ve haftalık görevler tam sürümde var.', '🤝 Friends work in the full version (online).': '🤝 Arkadaşlar tam sürümde çalışır (çevrimiçi).',
  'Not available in the preview': 'Önizlemede yok', 'unlock the weapon first': 'önce silahı aç', 'already max level': 'zaten maks seviye',
  // ---- weapon / attachment descriptions ----
  'Reliable all-rounder.': 'Her işe yarayan güvenilir silah.', 'Shreds up close, fast handling.': 'Yakında parçalar, hızlı kullanım.',
  '9 pellets. Devastating in close range.': '9 saçma. Yakın mesafede yıkıcı.', 'One headshot, one kill.': 'Bir kafa vuruşu, bir öldürme.',
  '3-round bursts, deadly accurate.': '3\'lü seri atış, ölümcül isabet.', 'Semi-auto precision at range.': 'Uzak mesafede yarı otomatik hassasiyet.',
  'Spins up, then never stops.': 'Önce döner, sonra hiç durmaz.', 'Splash damage. Rocket-jump for style.': 'Alan hasarı. Havalı roket zıplaması yap.',
  'Quick semi-auto sidearm.': 'Hızlı yarı otomatik yan silah.', 'Big hits, slow and steady.': 'Ağır vuruşlar, yavaş ama emin.', 'Full-auto backup.': 'Tam otomatik yedek silah.',
  'Fast stabs. Hits from behind do double.': 'Hızlı bıçaklama. Arkadan vuruşlar iki kat hasar verir.', 'Long reach, heavy slash.': 'Uzun menzil, ağır kesik.', 'Sends people flying.': 'Rakipleri uçurur.',
  'Explodes after 2 seconds.': '2 saniye sonra patlar.', 'Blinds everyone looking at it.': 'Ona bakan herkesi kör eder.', 'Blocks vision for 10 seconds.': '10 saniye görüşü engeller.',
  'Heals 60 health over 2 seconds.': '2 saniyede 60 can doldurur.', 'Clean dot, slight zoom.': 'Temiz nokta, hafif yakınlaştırma.', 'Ring reticle, fast target pickup.': 'Halka nişangah, hızlı hedef alma.',
  'Medium range zoom.': 'Orta mesafe yakınlaştırma.', 'Long range scope.': 'Uzun mesafe dürbünü.', 'Maximum zoom.': 'Maksimum yakınlaştırma.',
  '−28% recoil.': '−%28 geri tepme.', 'Quiet shots, no tracers. −15% range.': 'Sessiz atış, iz mermisi yok. −%15 menzil.', '+35% range.': '+%35 menzil.',
  '+50% ammo, slightly slower reload.': '+%50 mermi, biraz daha yavaş şarjör.', '32% faster reloads.': '%32 daha hızlı şarjör değiştirme.', '−20% recoil.': '−%20 geri tepme.', '−35% hip-fire spread.': '−%35 kalçadan atış sapması.',
  'LOBBY': 'LOBİ', '🎯 Shooting range — shoot the dummies to test your guns': '🎯 Atış poligonu — silahlarını denemek için mankenlere ateş et',
  '● OFFLINE — vs bots only': '● ÇEVRİMDIŞI — sadece botlara karşı', '● ONLINE': '● ÇEVRİMİÇİ', '● Could not reach Supabase': '● Sunucuya ulaşılamadı', '1 2 3 4 / Wheel': '1 2 3 4 / Tekerlek',
  'Assault Rifle': 'Saldırı Tüfeği', 'Handgun': 'Tabanca', 'Knife': 'Bıçak', 'Frag Grenade': 'El Bombası', 'Smoke Grenade': 'Sis Bombası', 'Flashbang': 'Flaş Bombası',
  'Marksman Rifle': 'Nişancı Tüfeği', 'Rocket Launcher': 'Roketatar', 'Machine Pistol': 'Makineli Tabanca', 'Baseball Bat': 'Beyzbol Sopası', 'Sniper': 'Keskin Nişancı', 'Shotgun': 'Pompalı',
  'Burst Rifle': 'Seri Atış Tüfeği', 'Minigun': 'Minigun', 'Revolver': 'Revolver', 'Medkit': 'İlk Yardım Çantası', 'Katana': 'Katana',
  'Drag to spin': 'Döndürmek için sürükle', 'Trying on': 'Deneniyor', 'Click any item to try it on': 'Denemek için bir eşyaya tıkla',
  '⚡ QUICK TOOLS — FOR YOU': '⚡ HIZLI ARAÇLAR — SENİN İÇİN', '⚡ QUICK TOOLS': '⚡ HIZLI ARAÇLAR', '+1,000,000 coins': '+1.000.000 coin', 'Unlock everything': 'Her şeyi aç',
  'Max all guns (★5)': 'Tüm silahları maksla (★5)', 'All of the above': 'Hepsi birden', '+1,000,000 coins!': '+1.000.000 coin!', 'Everything unlocked!': 'Her şey açıldı!',
  'All guns are ★5!': 'Tüm silahlar ★5!', 'Coins, every item and ★5 guns!': 'Coinler, tüm eşyalar ve ★5 silahlar!', 'Coins (+/-)': 'Coin (+/-)', 'XP (+/-)': 'XP (+/-)', 'items': 'eşya',
  // ---- battle royale ----
  'Battle Royale': 'Battle Royale', 'Battle Royale Duos': 'İkili Battle Royale', '🪂 Battle Royale': '🪂 Battle Royale', '👥 Battle Royale Duos': '👥 İkili Battle Royale',
  'Drop in, loot guns, outrun the storm. Last one standing wins.': 'Atla, silah topla, fırtınadan kaç. Ayakta kalan son kişi kazanır.',
  'Battle Royale in teams of two. Last team standing wins.': 'İki kişilik takımlarla Battle Royale. Ayakta kalan son takım kazanır.',
  '🪂 DROP IN!': '🪂 ATLA!', 'Steer with WASD • look where you want to land • hold Shift to dive': 'WASD ile yön ver • inmek istediğin yere bak • dalış için Shift basılı tut',
  '🔎 Look for loot! Press F to pick things up': '🔎 Ganimet ara! Eşya almak için F\'ye bas', 'Armor': 'Zırh', 'Common': 'Sıradan', 'Rare': 'Nadir', 'Epic': 'Epik', 'Legendary': 'Efsanevi',
  'Your armor is already full': 'Zırhın zaten dolu', '💀 You are out — your teammate is still fighting!': '💀 Elendin — takım arkadaşın hâlâ savaşıyor!',
  'Spectating': 'İzleniyor:', 'Space: next player': 'Boşluk: sonraki oyuncu', '⚡ THE STORM IS CLOSING IN': '⚡ FIRTINA YAKLAŞIYOR', 'Get inside the white circle!': 'Beyaz çemberin içine gir!',
  'Storm closes in': 'Fırtına kapanıyor:', 'Storm shrinking': 'Fırtına daralıyor:', 'Final circle': 'Son çember', 'left': 'kaldı', 'Pick up': 'Al:', 'The Storm': 'Fırtına',
  'Top 3! So close.': 'İlk 3! Çok yaklaştın.', 'Eliminated': 'Elendin', 'by': 'öldüren:', 'VICTORY ROYALE!': 'ZAFER SENİN!', 'players': 'oyuncu', '👁️ Spectate': '👁️ İzle',
  'The Island': 'Ada', 'glide in, loot guns and armor, stay inside the storm circle. No respawns!': 'süzülerek in, silah ve zırh topla, fırtına çemberinde kal. Yeniden doğma yok!',
  'PLAYERS (you + bots)': 'OYUNCULAR (sen + botlar)', 'You get a bot teammate.': 'Bir bot takım arkadaşın olur.', 'party members are teamed up in pairs.': 'parti üyeleri ikişerli takım olur.',
  'everyone for themselves.': 'herkes kendi için.', 'PLAYERS (bots fill the rest)': 'OYUNCULAR (kalanı botlar doldurur)',
  'Pine Village': 'Çam Köyü', 'Dusty Depot': 'Tozlu Depo', 'Harbor': 'Liman', 'Old Factory': 'Eski Fabrika', 'Crater City': 'Krater Şehri', 'Hilltop Farm': 'Tepe Çiftliği', 'Sunny Shores': 'Güneşli Kıyı',
  'In Battle Royale, glide toward a town — towns have the best loot.': 'Battle Royale\'de bir kasabaya süzül — en iyi ganimet kasabalarda.',
  // ---- v1.4: hotbar, inventory, chests, building, overdrive ----
  'Inventory': 'Envanter', '🎒 Inventory': '🎒 Envanter', 'Empty': 'Boş', 'Always yours': 'Hep seninle', 'Drop items here': 'Eşyayı buraya bırak', 'Drop': 'Bırak',
  'Drag items to reorder your hotbar. Slot 1 is your pickaxe.': 'Hızlı çubuğunu düzenlemek için eşyaları sürükle. 1. yuva kazmandır.',
  'MATERIALS': 'MALZEMELER', 'for building — farm them with the pickaxe': 'inşa için — kazmayla topla', 'Wood': 'Tahta', 'Stone': 'Taş', 'Metal': 'Metal',
  'Hold to open': 'Açmak için basılı tut', 'Chest': 'Sandık', 'Swap for': 'Değiştir:', 'Inventory full — select slot 2-5 to swap': 'Envanter dolu — değiştirmek için 2-5 yuvasını seç',
  'Inventory full — select slot 2-5 to swap, or drop something (G)': 'Envanter dolu — 2-5 yuvasını seçip değiştir veya bir şey bırak (G)', "You can't carry more of that": 'Bundan daha fazla taşıyamazsın',
  'Nothing left to harvest here': 'Burada toplanacak bir şey kalmadı', '🔎 Find loot and chests! F picks up, hold F opens chests, Q builds': '🔎 Ganimet ve sandık bul! F alır, F basılı tutunca sandık açılır, Q inşa eder',
  '🌀 OVERDRIVE!': '🌀 AŞIRI GÜÇ!', 'Faster for 6 seconds': '6 saniye daha hızlı', 'BUILD MODE': 'İNŞA MODU', 'Q to exit': 'çıkmak için Q', 'R: material': 'R: malzeme',
  'Wall': 'Duvar', 'Floor': 'Zemin', 'Ramp': 'Rampa', 'Roof': 'Çatı', 'Not enough materials — farm them with your pickaxe': 'Yeterli malzeme yok — kazmanla topla',
  'Pickaxe': 'Kazma', 'Overdrive Grenade': 'Aşırı Güç Bombası', "Harvests wood. Can't be dropped.": 'Malzeme toplar. Bırakılamaz.',
  'Launches everyone nearby into the air and gives a speed boost.': 'Yakındaki herkesi havaya fırlatır ve hız verir.',
  'Lumber Mill': 'Kereste Fabrikası', 'Rocky Ridge': 'Kayalık Sırt', 'Lazy Lagoon': 'Tembel Lagün', 'Tilted Square': 'Eğik Meydan',
  'Pick up (hold: open chests)': 'Al (basılı tut: sandık aç)', 'Build mode (Battle Royale)': 'İnşa modu (Battle Royale)', 'Drop the item you hold': 'Elindeki eşyayı bırak', 'Inventory (drag to reorder)': 'Envanter (sürükleyip düzenle)',
  'Hold F on a golden chest to open it — chests have the best loot.': 'Altın sandığı açmak için F\'yi basılı tut — en iyi ganimet sandıklarda.',
  'Press Q to build walls, floors, ramps and roofs. Farm materials with your pickaxe.': 'Duvar, zemin, rampa ve çatı yapmak için Q\'ya bas. Malzemeyi kazmanla topla.',
  '🖱️ MOUSE SENSITIVITY': '🖱️ FARE HASSASİYETİ', 'Look': 'Bakış', 'Aiming (right click)': 'Nişan alırken (sağ tık)', 'Scopes (4× / 8×)': 'Dürbünler (4× / 8×)',
  'Invert Y (up/down)': 'Y eksenini ters çevir (yukarı/aşağı)', '↺ Reset to default': '↺ Varsayılana dön', 'Tip: test it on the dummies in the lobby range.': 'İpucu: lobideki mankenlerde dene.', 'Off': 'Kapalı',
  '⚙️ Settings (Esc)': '⚙️ Ayarlar (Esc)',
  'Copper Canyon': 'Bakır Kanyon', 'Misty Meadows': 'Sisli Çayırlar', 'Salty Docks': 'Tuzlu Rıhtım', 'Windy Mills': 'Rüzgarlı Değirmenler', 'Maple Grove': 'Akçaağaç Korusu', 'Coral Cove': 'Mercan Koyu', 'Iron Yard': 'Demir Avlu',
  'N: full map': 'N: tam harita', 'N to close': 'Kapatmak için N', 'Full map (Battle Royale)': 'Tam harita (Battle Royale)',
  'Dash': 'Atılma', 'Ctrl (or C)': 'Ctrl (veya C)', 'DASH': 'ATILMA', 'Press Ctrl to dash — dodge shots and close the gap fast.': 'Atılmak için Ctrl\'ye bas — kurşunlardan kaç ve mesafeyi hızla kapat.',
  '🔨 BUILDING': '🔨 İNŞA', '🔨 Build': '🔨 İnşa', '🚫 No Build': '🚫 İnşa Yok', 'Everyone (bots too) can build walls, floors, ramps and roofs. Press Q in game.': 'Herkes (botlar da) duvar, zemin, rampa ve çatı yapabilir. Oyunda Q\'ya bas.',
  'Pure gunfights — nobody can build.': 'Saf silah savaşı — kimse inşa edemez.', '🪂 Battle Royale 🔨': '🪂 Battle Royale 🔨', '🪂 Battle Royale — No Build': '🪂 Battle Royale — İnşa Yok',
  '👥 BR Duos 🔨': '👥 İkili BR 🔨', '👥 BR Duos — No Build': '👥 İkili BR — İnşa Yok', '🔎 Find loot and chests! F picks up, hold F opens chests': '🔎 Ganimet ve sandık bul! F alır, F basılı tutunca sandık açılır',
  // ---- loading tips ----
  'Headshots do way more damage — aim for the head!': 'Kafa vuruşları çok daha fazla hasar verir — kafaya nişan al!',
  'Right click to aim down sights. Snipers get a real scope.': 'Nişan almak için sağ tıkla. Keskin nişancı tüfeklerinin gerçek dürbünü var.',
  'Sprint + C to slide into a fight.': 'Koşarken C ile kayarak savaşa gir.', 'In Gun Game, a knife kill sets your victim back a weapon!': 'Silah Oyunu\'nda bıçakla öldürdüğün kişi bir silah geri düşer!',
  'Harder bots give more XP — Insane gives double.': 'Zor botlar daha fazla XP verir — Çılgın iki katı verir.', 'Upgrade your guns in the Armory: more damage, less recoil.': 'Silahlarını Cephanelik\'te yükselt: daha fazla hasar, daha az geri tepme.',
  'Scopes and attachments work on every gun once you buy them.': 'Dürbün ve eklentileri bir kez alınca her silahta kullanabilirsin.', 'Press X in the lobby to emote.': 'Lobide dans etmek için X\'e bas.',
  'Shoot the dummies in the lobby range to test your loadout.': 'Teçhizatını denemek için lobideki mankenlere ateş et.', 'Flashbangs blind anyone looking at them — look away!': 'Flaş bombası ona bakan herkesi kör eder — başka yöne bak!',
  'Press P to switch between first and third person.': 'Birinci ve üçüncü şahıs arasında geçmek için P\'ye bas.',
  // v1.6 battle pass, biomes, breakable buildings
  'Battle Pass': 'Savaş Bileti', '⭐ Battle Pass': '⭐ Savaş Bileti', 'Battle Pass reward': 'Savaş Bileti ödülü', '⭐ Battle Pass reward': '⭐ Savaş Bileti ödülü', 'tier': 'seviye', 'Tier': 'Seviye', 'TIER': 'SEVİYE',
  'coins': 'jeton', 'Coins': 'Jeton', 'Gun skin': 'Silah kaplaması', 'Hat': 'Şapka', 'Outfit': 'Kıyafet', 'Emote': 'Hareket', 'Name colour': 'İsim rengi',
  'CLAIMED': 'ALINDI', 'Premium': 'Premium', 'READY': 'HAZIR', 'Battle Pass complete!': 'Savaş Bileti tamamlandı!', 'every match gives Battle Pass XP': 'her maç Savaş Bileti XP\'si verir',
  'PREMIUM ACTIVE': 'PREMIUM AKTİF', 'Unlock Premium': 'Premium\'u Aç', 'Claim': 'Al', '⭐ Premium unlocked!': '⭐ Premium açıldı!', 'Battle Pass tier': 'Savaş Bileti seviyesi',
  'Claim your rewards in the Battle Pass': 'Ödüllerini Savaş Bileti\'nden al', 'Free': 'Ücretsiz', 'Season 1: Four Kingdoms': 'Sezon 1: Dört Krallık',
  'Battle Pass: premium + all tiers': 'Savaş Bileti: premium + tüm seviyeler', 'Battle Pass maxed — claim your rewards!': 'Savaş Bileti tamamlandı — ödüllerini al!',
  'Frozen North': 'Donmuş Kuzey', 'Deep Forest': 'Derin Orman', 'Sunscorch Desert': 'Kavurucu Çöl', 'Green Valley': 'Yeşil Vadi',
  'Snow Beanie': 'Kar Beresi', 'Cowboy Hat': 'Kovboy Şapkası', 'Forest Antlers': 'Orman Boynuzları', 'Top Hat': 'Silindir Şapka', 'Headphones': 'Kulaklık', 'Flame Crown': 'Alev Tacı',
  'Frostbite': 'Ayaz', 'Lava': 'Lav', 'Toxic': 'Zehirli', 'Explorer': 'Kaşif', 'Forest Ranger': 'Orman Korucusu', 'Lumberjack': 'Oduncu', 'Sand Raider': 'Kum Akıncısı', 'Yeti': 'Yeti',
  'Magma Walker': 'Magma Yürüyüşçüsü', 'Frost King': 'Buz Kralı', 'Salute': 'Selam', 'Brrr!': 'Brrr!', 'Jumping Jacks': 'Zıplama', 'The Robot': 'Robot Dansı', 'Chicken Dance': 'Tavuk Dansı',
  'Push-ups': 'Şınav', 'Air Guitar': 'Hava Gitarı', 'Floss': 'Floss', 'Backflip': 'Ters Takla', 'Crown Rise': 'Taç Yükselişi',
  'Snowdrift': 'Kar Yığını', 'Sandstorm': 'Kum Fırtınası', 'Autumn': 'Sonbahar', 'Jungle Tiger': 'Orman Kaplanı', 'Glacier': 'Buzul', 'Molten': 'Erimiş', 'Aurora': 'Kutup Işığı', 'Dragon Scale': 'Ejder Pulu', 'Void': 'Boşluk',
  'Polar Lodge': 'Kutup Kulübesi', 'Frostbite Peak': 'Ayaz Zirvesi', 'Icicle Inn': 'Buz Hanı', 'Glacier Gate': 'Buzul Kapısı', 'Snowy Summit': 'Karlı Doruk',
  'Timber Hollow': 'Kereste Çukuru', 'Mossy Glade': 'Yosunlu Açıklık', 'Ranger Outpost': 'Korucu Karakolu', 'Sunbaked Ruins': 'Güneş Harabeleri', 'Cactus Canyon': 'Kaktüs Kanyonu',
  'Oasis Springs': 'Vaha Pınarı', 'Mirage Market': 'Serap Pazarı', 'The Battle Pass': 'Savaş Bileti',
  // v2.0 menus
  'PLAY': 'OYNA', 'LOADOUT': 'TEÇHİZAT', 'LOCKER': 'DOLAP', 'ARMORY': 'CEPHANELİK', 'BATTLE PASS': 'SAVAŞ BİLETİ', 'SHOP': 'MAĞAZA', 'ITEM SHOP': 'EŞYA MAĞAZASI', 'Featured set': 'Öne çıkan set', 'REACTION DRILL': 'REFLEKS ANTRENMANI', '↔ MOVING TARGETS': '↔ HAREKETLİ HEDEFLER', '⤴ JUMPING TARGETS': '⤴ ZIPLAYAN HEDEFLER', '⚡ REACTION DRILL — shoot the green cube, then the 3 cubes': '⚡ REFLEKS ANTRENMANI — yeşil küpü vur, sonra 3 küpü', 'Round': 'Tur', 'Shoot the green cube to start': 'Başlamak için yeşil küpü vur', 'Average': 'Ortalama', 'Best': 'En iyi', 'MISSIONS': 'GÖREVLER', 'CAREER': 'KARİYER',
  'PARTY': 'GRUP', 'Play with friends online': 'Arkadaşlarınla çevrimiçi oyna', 'FIRING RANGE': 'ATIŞ POLİGONU', 'Walk around, test guns on dummies, meet players': 'Gez, mankenlerde silah dene, oyuncularla tanış',
  'EMOTE': 'HAREKET', 'Emotes': 'Hareketler', 'CHANGE': 'DEĞİŞTİR', 'PLAY ONLINE': 'ÇEVRİMİÇİ OYNA', 'VS BOTS': 'BOTLARA KARŞI', 'ONLINE': 'ÇEVRİMİÇİ', 'BUILD': 'İNŞA', 'NO BUILD': 'İNŞA YOK',
  'PLAYERS': 'OYUNCU', 'BOTS': 'BOT', 'SELECT MODE': 'MOD SEÇ', 'CONFIRM': 'ONAYLA', 'BUILDING': 'İNŞA', 'BOT DIFFICULTY': 'BOT ZORLUĞU', 'SIZE': 'BOYUT', 'TEAM SIZE': 'TAKIM BOYUTU', 'MAP': 'HARİTA', 'Random': 'Rastgele',
  'You get matched with other players. Bots fill the empty spots.': 'Diğer oyuncularla eşleşirsin. Boş yerleri botlar doldurur.', 'LEVEL': 'SEVİYE', 'GUEST': 'MİSAFİR', 'Sign in to earn rewards': 'Ödül kazanmak için giriş yap',
  'Code': 'Kod', 'This mode is vs bots only for now': 'Bu mod şimdilik sadece botlara karşı', 'Online play is off in the preview — playing vs bots': 'Önizlemede çevrimiçi kapalı — botlara karşı oynanıyor', 'Offline — playing vs bots': 'Çevrimdışı — botlara karşı oynanıyor',
  'Loadout': 'Teçhizat', 'Locker': 'Dolap', 'Armory': 'Cephanelik', 'EQUIPPED': 'TAKILI', 'EQUIP': 'TAK', 'TRY': 'DENE', 'TRY IT': 'DENE', 'UNLOCK': 'AÇ', 'BUY': 'SATIN AL', 'None': 'Yok', 'Standard': 'Standart',
  'Scopes, attachments, camos and upgrades are in the Armory.': 'Dürbünler, ekler, kamuflajlar ve yükseltmeler Cephanelik\'te.', 'Account needed': 'Hesap gerekli',
  'DAMAGE': 'HASAR', 'FIRE RATE': 'ATIŞ HIZI', 'RANGE': 'MENZİL', 'CONTROL': 'KONTROL', 'MOBILITY': 'HAREKET', 'MAGAZINE': 'ŞARJÖR',
  'UPGRADE': 'YÜKSELT', 'OPTIC': 'NİŞANGÂH', 'ATTACHMENTS': 'EKLER', 'CAMO': 'KAMUFLAJ', 'BARREL': 'NAMLU', 'UNDERBARREL': 'NAMLU ALTI', 'MAX LEVEL': 'MAKS SEVİYE', 'Upgrade to': 'Yükselt:',
  'Each level: +5% damage, −6% recoil, −5% reload time.': 'Her seviye: +%5 hasar, −%6 geri tepme, −%5 şarjör süresi.', 'Unlock the gun first.': 'Önce silahı aç.', 'Upgrades need an account.': 'Yükseltmeler için hesap gerekli.',
  'Full scope: hold right click to look through it.': 'Tam dürbün: içinden bakmak için sağ tıkı basılı tut.', 'See-through sight: the reticle shows while you aim.': 'Şeffaf nişangâh: nişan alırken artı görünür.', 'Basic sights. Small zoom.': 'Basit nişangâh. Az yakınlaştırma.',
  'Drag to spin': 'Döndürmek için sürükle', 'Trying on': 'Deniyorsun', 'OUTFITS': 'KIYAFETLER', 'HATS': 'ŞAPKALAR', 'EMOTES': 'HAREKETLER', 'NAME COLOURS': 'İSİM RENKLERİ',
  'Practice: the targets never shoot back. Press Leave when you are done.': 'Antrenman: hedefler ateş etmez. Bitince Ayrıl\'a bas.', 'Practice': 'Antrenman',
  'Sniper Showdown': 'Keskin Nişancı Düellosu', 'Hardpoint': 'Bölge Kontrolü', 'Kill Confirmed': 'Öldürme Onaylandı',
  'Snipers and knives only. One headshot, one kill. First to 20.': 'Sadece keskin nişancı ve bıçak. Tek kafa vuruşu, tek ölüm. 20\'ye ilk ulaşan kazanır.',
  'Hold the zone to score. It moves every minute. First team to 150 wins.': 'Puan için bölgeyi tut. Her dakika yer değiştirir. 150\'ye ilk ulaşan takım kazanır.',
  "Kills drop dog tags. Grab enemy tags to score, grab your own team's to deny. First to 40.": 'Ölenler künye düşürür. Düşman künyesini al puan kazan, takımınınkini al engelle. 40\'a ilk ulaşan kazanır.',
  'Shipping Docks': 'Liman', 'Sunset Temple': 'Gün Batımı Tapınağı', 'Groove': 'Ritim', 'Party Dance': 'Parti Dansı', 'Hype': 'Coşku', 'Wiggle': 'Dalga', 'Running Man': 'Koşan Adam', 'Disco Point': 'Disko', 'Twist': 'Twist',
  'NEW': 'YENİ', 'Reset MY account': 'HESABIMI sıfırla', 'Reset account': 'Hesabı sıfırla', 'MENU': 'MENÜ',
};

let compiled = null;
const NO_PHRASE = new Set(['first to']);
// single words that are still safe to translate inside longer text (weapon names etc.)
const FORCE_PHRASE = new Set(['Sniper', 'Shotgun', 'Knife', 'Handgun', 'Medkit', 'LOBBY', 'Kills', 'Deaths', 'Wins', 'Reload', 'Damage']);
function compile() {
  // short single words only translate when they are a whole label (so "for" inside a sentence isn't touched)
  const keys = Object.keys(TR).filter(k => (k.includes(' ') || k.length >= 7 || FORCE_PHRASE.has(k)) && !NO_PHRASE.has(k)).sort((a, b) => b.length - a.length);
  const esc = (k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // letters on the edge of a phrase must not be part of a longer word
  const parts = keys.map(k => (/^[A-Za-z]/.test(k) ? '(?<![A-Za-zÀ-ž])' : '') + esc(k) + (/[A-Za-z]$/.test(k) ? '(?![A-Za-zÀ-ž])' : ''));
  compiled = new RegExp(parts.join('|'), 'g');
}
export function tr(text) {
  if (lang() !== 'tr' || !text) return text;
  if (TR[text] !== undefined) return TR[text];
  const trimmed = text.trim(); if (TR[trimmed] !== undefined) return text.replace(trimmed, TR[trimmed]);
  if (!compiled) compile();
  return text.replace(compiled, (m) => TR[m] ?? m);
}
export const lang = () => (G.settings.lang === 'tr' ? 'tr' : 'en');

// ---- live DOM translation ----
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT']);
const orig = new WeakMap();      // text node → English text
const shown = new WeakMap();     // text node → what we last wrote
function doText(n) {
  const p = n.parentElement; if (!p || SKIP.has(p.tagName) || p.closest('[data-noi18n],#chatLog')) return;
  if (shown.get(n) !== n.data) orig.set(n, n.data);          // the game changed it: remember the new English
  const en = orig.get(n); if (en === undefined) return;
  const out = lang() === 'tr' ? tr(en) : en;
  if (out !== n.data) { n.data = out; }
  shown.set(n, n.data);
}
function doEl(el) {
  for (const a of ['placeholder', 'title']) {
    if (!el.hasAttribute?.(a)) continue;
    const key = 'i18n' + a; if (el.dataset[key + 'Shown'] !== el.getAttribute(a)) el.dataset[key] = el.getAttribute(a);
    const out = lang() === 'tr' ? tr(el.dataset[key]) : el.dataset[key];
    if (el.getAttribute(a) !== out) el.setAttribute(a, out);
    el.dataset[key + 'Shown'] = out;
  }
}
function walk(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1 || SKIP.has(root.tagName) && root.tagName !== 'INPUT') { if (root.tagName === 'INPUT') doEl(root); return; }
  doEl(root);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n; while ((n = it.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
}
let started = false;
export function initI18n() {
  if (started) return; started = true;
  document.documentElement.lang = lang();
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doEl(m.target);
      else for (const n of m.addedNodes) walk(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title'] });
}
export function setLang(l) {
  G.settings.lang = l === 'tr' ? 'tr' : 'en'; saveSettings();
  document.documentElement.lang = lang();
  walk(document.body);
  G.onLangChange?.();
}
// small flag switch, used on the start screen and in Settings
export function langSwitchHtml(id = 'langSw') {
  return `<div class="seg langSeg" id="${id}" data-noi18n>${Object.entries(LANGS).map(([k, n]) => `<button data-lang="${k}" class="${lang() === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
}
export function wireLangSwitch(root, after) {
  root.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { setLang(b.dataset.lang); root.querySelectorAll('[data-lang]').forEach(x => x.classList.toggle('on', x.dataset.lang === lang())); after?.(); });
}
