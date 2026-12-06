/* Weather Station Premium · Astronomie-Katalog 2027–2036 (Claude, V3.5.0 DEV)
   Data only, transcribed from docs/DUE-DATES-FOR-ASTRONOMY-EFFECT.md (ChatGPT, research 2026-12-06).
   Radiant RA/Dec values are rounded approximations of the usual radiant at maximum (IMO working list style),
   added by Claude for the perspective of the meteor animation; they are not a prediction.
   Live use never invents events: eclipses, comets and observation-dependent phenomena need explicit data
   (contacts, positions, confirmations) before they can become a live effect; otherwise calendar/preview only. */
export const ASTRO_CATALOG_AS_OF='2026-12-06';
export const ASTRO_WINDOW=['2027-01-01','2036-12-31'];
// [id, de, active from, to, peak (MM-DD), km/s, ZHR (0 = variabel), RA°, Dec°, style, south-only]
const M=[
 ['QUA','Quadrantiden','12-26','01-16','01-03',40,120,230,49,'cool_needle'],
 ['LYR','Lyriden','04-17','04-26','04-22',47,18,271,34,'silver_head'],
 ['ETA','Eta-Aquariiden','04-15','05-27','05-05',65,60,338,-1,'fast_long'],
 ['JPE','Juli-Pegasiden','07-04','07-28','07-12',64,5,340,15,'fine_needle'],
 ['CAP','Alpha-Capricorniden','07-07','08-13','07-30',22,4,307,-10,'slow_gold'],
 ['SDA','Südliche Delta-Aquariiden','07-19','08-13','07-30',40,25,340,-16,'faint_silver'],
 ['PER','Perseiden','07-17','08-29','08-12',59,100,48,58,'perseid'],
 ['KCG','Kappa-Cygniden','07-23','08-27','08-16',22,3,286,59,'slow_warm'],
 ['AUR','Aurigiden','08-29','09-02','09-01',65,6,91,39,'short_bright'],
 ['SPE','September-Epsilon-Perseiden','09-02','09-23','09-09',64,5,48,40,'fast_silver'],
 ['GIA','Draconiden','10-08','10-09','10-08',21,0,262,54,'slow_gold'],
 ['ORI','Orioniden','10-02','11-12','10-21',66,20,95,16,'fast_long'],
 ['STA','Südliche Tauriden','09-10','11-20','11-05',29,5,32,9,'fireball'],
 ['NTA','Nördliche Tauriden','10-20','12-10','11-11',28,5,58,22,'fireball'],
 ['LEO','Leoniden','10-28','12-07','11-17',70,15,152,22,'leonid'],
 ['GEM','Geminiden','12-01','12-21','12-13',34,120,112,33,'geminid'],
 ['URS','Ursiden','12-13','12-24','12-22',33,10,217,76,'calm_white'],
 ['TAH','Tau-Herculiden','05-19','06-14','05-31',15,0,209,28,'very_slow'],
 ['JBO','Juni-Bootiden','06-11','07-02','06-24',14,0,224,48,'very_slow'],
 ['AMO','Alpha-Monocerotiden','11-17','11-27','11-22',62,0,117,1,'fine_needle'],
 ['ELY','Eta-Lyriden','05-06','05-15','05-11',44,3,287,44,'silver_head'],
 ['ERI','Eta-Eridaniden','07-10','09-10','08-05',64,3,41,-12,'fine_needle'],
 ['SLY','September-Lynciden','09-04','09-19','09-12',59,5,104,59,'faint_silver'],
 ['EGE','Epsilon-Geminiden','10-01','11-04','10-17',69,2,102,27,'fine_needle'],
 ['LMI','Leonis-Minoriden','10-16','11-06','10-22',61,2,162,37,'fine_needle'],
 ['NOO','November-Orioniden','11-13','12-12','11-28',43,3,91,16,'calm_white'],
 ['HYD','Sigma-Hydriden','11-22','12-31','12-07',59,3,127,2,'faint_silver'],
 ['ACE','Alpha-Centauriden','02-03','02-20','02-08',59,6,210,-59,'fast_silver',true],
 ['PPU','Pi-Puppiden','04-16','04-30','04-24',15,0,110,-45,'very_slow',true],
 ['PUP','Puppiden/Veliden','12-01','12-15','12-06',40,10,123,-45,'calm_white',true],
 ['PHO','Dezember-Phoeniciden','12-04','12-06','12-05',12,0,15,-53,'very_slow',true]
];
export const METEOR_SHOWERS=M.map(([id,de,from,to,peak,v,zhr,ra,dec,style,south])=>({id:'meteor.'+id,iau:id,name:{de},kind:'meteor_shower',certainty:'annual_approximate',
 schedule:{type:'seasonal_window',calendarWindow:from+'..'+to,peak},speedKms:v,zhr,radiant:{ra,dec,approx:true},style,southern:!!south,
 visibility:{requiresLocalRadiant:true,requiresDarkness:true},previewAllowed:true,source:'https://www.imo.net/calendar/',asOf:ASTRO_CATALOG_AS_OF}));
/* Visual direction per style (spec palette: core #F8FAFF, ice #DCEAFF, warm #FFE6B8, rare green #A8EAC6 / orange #FFB574). */
export const METEOR_STYLES={
 cool_needle:{len:.7,width:.8,warm:.05,green:0,fire:0,persist:.02},silver_head:{len:1,width:1,warm:.1,green:.02,fire:.02,persist:.08},
 fast_long:{len:1.5,width:.9,warm:.08,green:.04,fire:.02,persist:.2},fine_needle:{len:.8,width:.6,warm:.05,green:0,fire:0,persist:.03},
 slow_gold:{len:1.1,width:1.4,warm:.75,green:0,fire:.12,persist:.05},faint_silver:{len:.8,width:.6,warm:.05,green:0,fire:0,persist:.02,faint:.55},
 perseid:{len:1.4,width:1.1,warm:.15,green:.08,fire:.04,persist:.15},slow_warm:{len:1,width:1.3,warm:.6,green:0,fire:.15,persist:.05},
 short_bright:{len:.6,width:1.1,warm:.1,green:.02,fire:.03,persist:.05},fast_silver:{len:1.2,width:.8,warm:.05,green:.02,fire:0,persist:.1},
 fireball:{len:1.2,width:1.6,warm:.85,green:.02,fire:.55,persist:.1},leonid:{len:1.6,width:1,warm:.05,green:.06,fire:.04,persist:.3,blue:.3},
 geminid:{len:1.1,width:1.1,warm:.45,green:.06,fire:.05,persist:.06},calm_white:{len:.7,width:.9,warm:.1,green:0,fire:0,persist:.02},
 very_slow:{len:1,width:1.2,warm:.3,green:0,fire:.05,persist:.03,faint:.6}
};
// Lunar eclipses: catalog date, NASA greatest eclipse in TD/TT (not UTC), type P/U/T, rough region. contacts: none yet.
export const LUNAR_ECLIPSES=[['2027-02-20','23:14:06','P','Europa u.a.'],['2027-07-18','16:04:09','P','Ostafrika/Asien/Pazifik'],['2027-08-17','07:14:59','P','Amerika/Pazifik'],['2028-01-12','04:14:13','U','Europa u.a.'],['2028-07-06','18:20:57','U','Europa u.a.'],['2028-12-31','16:53:15','T','Europa u.a.'],['2029-06-26','03:23:22','T','Europa u.a.'],['2029-12-20','22:43:12','T','Europa u.a.'],['2030-06-15','18:34:34','U','Europa u.a.'],['2030-12-09','22:28:51','P','Europa u.a.'],['2031-05-07','03:52:02','P','Europa u.a.'],['2031-06-05','11:45:17','P','Australien/Pazifik'],['2031-10-30','07:46:45','P','Amerika'],['2032-04-25','15:14:51','T','Ostafrika/Asien/Pazifik'],['2032-10-18','19:03:40','T','Europa u.a.'],['2033-04-14','19:13:51','T','Europa u.a.'],['2033-10-08','10:56:23','T','Asien/Pazifik/Amerika'],['2034-04-03','19:06:59','P','Europa u.a.'],['2034-09-28','02:47:37','U','Europa u.a.'],['2035-02-22','09:06:12','P','Ostasien/Pazifik/Amerika'],['2035-08-19','01:12:15','U','Europa u.a.'],['2036-02-11','22:13:06','T','Europa u.a.'],['2036-08-07','02:52:32','T','Europa u.a.']]
 .map(([date,maxTD,type,region])=>({id:'lunar_eclipse.'+date,kind:'lunar_eclipse',date,maxTD,timeScale:'TT',type,region,certainty:'exact_ephemeris',contacts:null,source:'https://eclipse.gsfc.nasa.gov/LEdecade/'}));
export const SOLAR_ECLIPSES=[['2027-02-06','16:00:47','A','Südamerika/Atlantik'],['2027-08-02','10:07:49','T','Spanien/Nordafrika/Arabien'],['2028-01-26','15:08:58','A','Südamerika/Iberien'],['2028-07-22','02:56:39','T','Australien/Neuseeland'],['2029-01-14','17:13:47','U','Nord-/Mittelamerika'],['2029-06-12','04:06:13','U','Arktis/Skandinavien'],['2029-07-11','15:37:18','U','Chile/Argentinien'],['2029-12-05','15:03:57','U','Südamerika/Antarktis'],['2030-06-01','06:29:13','A','Nordafrika/Griechenland/Türkei/Asien'],['2030-11-25','06:51:37','T','Südafrika/Australien'],['2031-05-21','07:16:04','A','Afrika/Südasien/Indonesien'],['2031-11-14','21:07:30','H','Pazifik/Panama'],['2032-05-09','13:26:42','A','Südatlantik'],['2032-11-03','05:34:12','U','Asien'],['2033-03-30','18:02:35','T','Ostrussland/Alaska'],['2033-09-23','13:54:31','U','Südamerika/Antarktis'],['2034-03-20','10:18:45','T','Afrika/West- und Südasien; partiell Teile Europas'],['2034-09-12','16:19:27','A','Südamerika'],['2035-03-09','23:05:53','A','Neuseeland/Pazifik'],['2035-09-02','01:56:46','T','China/Korea/Japan/Pazifik'],['2036-02-27','04:46:49','U','Antarktis/Australien/Neuseeland'],['2036-07-23','10:32:06','U','Südatlantik'],['2036-08-21','17:25:45','U','Arktis/Westeuropa/Nordwestafrika']]
 .map(([date,maxTD,type,region])=>({id:'solar_eclipse.'+date,kind:'solar_eclipse',date,maxTD,timeScale:'TT',globalType:type,region,certainty:'exact_ephemeris',contacts:null,source:'https://eclipse.gsfc.nasa.gov/SEdecade/'}));
// Seasons in UTC (Meeus/VSOP87, ~2 min): [year, March equinox, June solstice, September equinox, December solstice]
export const SEASONS=[[2027,'03-20 20:25','06-21 14:11','09-23 06:02','12-22 02:42'],[2028,'03-20 02:17','06-20 20:02','09-22 11:45','12-21 08:20'],[2029,'03-20 08:02','06-21 01:48','09-22 17:38','12-21 14:14'],[2030,'03-20 13:52','06-21 07:31','09-22 23:27','12-21 20:09'],[2031,'03-20 19:41','06-21 13:17','09-23 05:15','12-22 01:55'],[2032,'03-20 01:22','06-20 19:09','09-22 11:11','12-21 07:56'],[2033,'03-20 07:23','06-21 01:01','09-22 16:52','12-21 13:46'],[2034,'03-20 13:17','06-21 06:44','09-22 22:39','12-21 19:34'],[2035,'03-20 19:03','06-21 12:33','09-23 04:39','12-22 01:31'],[2036,'03-20 01:03','06-20 18:32','09-22 10:23','12-21 07:13']];
export const RARE_EVENTS=[{id:'rare.apophis_2029',date:'2029-04-13',name:{de:'Vorbeiflug (99942) Apophis'},kind:'asteroid_flyby',certainty:'predicted_orbit',effectPreset:'apophis',position:null},
 {id:'rare.mercury_transit_2032',date:'2032-11-13',window:'06:41..11:07 UT',max:'08:54 UT',name:{de:'Merkurtransit'},kind:'transit',certainty:'exact_ephemeris',effectPreset:'mercury_transit',contacts:null}];
// Comet candidates: windows are forecasts with uncertainty; never a live sky object without an updated position.
export const COMETS=[['Jan 2027 (Perihel ~10.02.2027)','2P/Encke','faint'],['bis Apr 2027','C/2024 T5 (ATLAS)','faint'],['Jul–Sep 2027','45P/Honda–Mrkos–Pajdušáková','faint'],['Jun–Aug 2027','C/2025 Y1 (ATLAS)','faint'],['Jan–Mär 2028','41P/Tuttle–Giacobini–Kresák','green_coma'],['Apr 2028','67P/Churyumov–Gerasimenko','faint'],['Mai–Jul 2028','96P/Machholz','dual_tail'],['Feb–Nov 2028','22P/Kopff','gold_dust'],['Jul 2028–Apr 2029','19P/Borrelly','gold_dust'],['Dez 2028–Mai 2029','C/2026 C1 (Tsuchinshan)','dual_tail'],['Aug 2029–Jan 2030','46P/Wirtanen','green_coma'],['2030','2P/Encke','faint'],['2031-05-20','55P/Tempel–Tuttle','faint'],['Aug 2031','21P/Giacobini–Zinner','blue_ion'],['Apr 2031','C/2014 UN271 (Bernardinelli–Bernstein)','faint'],['2033','2P/Encke','faint'],['2034/2035','67P/Churyumov–Gerasimenko','faint'],['2035','8P/Tuttle','faint'],['2035','46P/Wirtanen','green_coma'],['2036/2037','2P/Encke','faint']]
 .map(([window,name,preset])=>({id:'comet.'+name.split(/[ /]/)[0],kind:'comet',window,name:{de:name},certainty:'predicted_orbit',effectPreset:'comet.'+preset,position:null}));
/* Every effect is independently selectable in the preview. Groups drive the preview menu. */
export const SKY_PREVIEW_GROUPS=[
 ['Finsternisse',[['lunar.penumbral','Mondfinsternis Halbschatten'],['lunar.partial','Mondfinsternis partiell'],['lunar.total','Totale Mondfinsternis (Blutmond)'],['solar.partial','Sonnenfinsternis partiell'],['solar.annular','Ringförmige Sonnenfinsternis'],['solar.total','Totale Sonnenfinsternis'],['solar.mercury','Merkurtransit (Teleskop)']]],
 ['Kometen',[['comet.ice_blue','Eiskomet'],['comet.green_coma','Grüner Komet'],['comet.blue_ion','Blauer Ionenschweif'],['comet.gold_dust','Goldener Staubkomet'],['comet.dual_tail','Doppelter Schweif'],['comet.faint','Schwacher Komet'],['comet.sodium','Natriumschweif'],['comet.outburst','Kometenausbruch'],['comet.antitail','Gegenschweif']]],
 ['Himmelslichter',[['aurora.high','Polarlicht'],['aurora.mid','Polarlicht Mitteleuropa'],['nlc','Leuchtende Nachtwolken'],['zodiacal','Zodiakallicht'],['gegenschein','Gegenschein'],['greenflash','Grüner Blitz']]],
 ['Mond, Planeten, Satelliten',[['moon.super','Supermond'],['moon.micro','Mikromond'],['planets.conjunction','Mond-Planet-Begegnung'],['planets.parade','Planetenparade'],['sat.iss','ISS-Überflug'],['sat.starlink','Starlink-Zug'],['apophis','Apophis 2029']]],
 ['Sternschnuppen',[['meteor.fireball','Feuerkugel']]],
 ['Fun-Gimmicks',[['ufo.silver','UFO silber'],['ufo.dark','UFO dunkel'],['ufo.amber','UFO bernstein'],['ufo.duo','UFO-Duo']]]
];
export const MOON_DEFINITIONS={supermoonKm:360000,micromoonKm:405000,note:'Projektdefinition laut Spezifikation; keine offizielle Definition.'};
