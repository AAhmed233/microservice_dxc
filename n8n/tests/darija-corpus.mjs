// Corpus de test darija / arabizi pour le pipeline Agent 3.
// action attendue : ce que 'Validate Intent Action' doit produire.
// lang attendue   : ce que le resolveur de langue doit produire (ar = ecriture arabe, ar-MA = darija latine).
export const DARIJA_AR = [   // --- darija en ecriture arabe (50) ---
  ['عطيني الريب ديالي','GET_RIB'], ['بغيت الريب ديالي','GET_RIB'], ['فين نلقى الريب ديالي','GET_RIB'],
  ['عطيني الايبان ديالي','GET_RIB'], ['بغيت نعرف الايبان','GET_RIB'], ['شنو هو الريب ديالي','GET_RIB'],
  ['وريني الريب','GET_RIB'], ['الريب ديال الحساب ديالي','GET_RIB'], ['بغيت رقم الحساب البنكي','GET_RIB'],
  ['عطيني رقم الحساب باش نتوصل بالفلوس','GET_RIB'],
  ['شحال عندي فالحساب','GET_BALANCE'], ['شحال باقي عندي','GET_BALANCE'], ['فين نلقى الرصيد','GET_BALANCE'],
  ['شنو هو الرصيد ديالي','GET_BALANCE'], ['بغيت نعرف شحال عندي','GET_BALANCE'], ['كم عندي فلوس','GET_BALANCE'],
  ['شحال بقا ليا','GET_BALANCE'], ['عندي شحال دابا','GET_BALANCE'], ['وريني الرصيد ديالي','GET_BALANCE'],
  ['شحال ف الحساب ديالي','GET_BALANCE'], ['باقي عندي شي فلوس','GET_BALANCE'], ['شحال من درهم عندي','GET_BALANCE'],
  ['وريني الحسابات ديالي','LIST_ACCOUNTS'], ['شحال من حساب عندي','LIST_ACCOUNTS'],
  ['عطيني قائمة الحسابات','LIST_ACCOUNTS'], ['بغيت نشوف الحسابات ديالي','LIST_ACCOUNTS'],
  ['عدد الحسابات ديالي','LIST_ACCOUNTS'],
  ['وريني الكارطات ديالي','GET_CARDS'], ['بغيت نعرف الكارط ديالي','GET_CARDS'], ['شحال البلافون ديال الكارط','GET_CARDS'],
  ['عطيني البطاقات ديالي','GET_CARDS'], ['واش الكارط ديالي خدامة','GET_CARDS'], ['بغيت نشوف البطاقة البنكية','GET_CARDS'],
  ['شنو هوما الكروت لي عندي','GET_CARDS'],
  ['عندي شي قرض','GET_LOANS'], ['بغيت نعرف القروض ديالي','GET_LOANS'], ['شحال باقي فالقرض','GET_LOANS'],
  ['شحال الخلاص الشهري ديال القرض','GET_LOANS'], ['وريني السلفة ديالي','GET_LOANS'], ['واش عندي شي دين','GET_LOANS'],
  ['بغيت نعرف العمليات','GET_PAYMENTS'], ['وريني التحويلات ديالي','GET_PAYMENTS'], ['فين مشاو الفلوس ديالي','GET_PAYMENTS'],
  ['شنو هوما اخر العمليات','GET_PAYMENTS'], ['بغيت نشوف الحوالات','GET_PAYMENTS'], ['واش دخل الساليغ','GET_PAYMENTS'],
  ['واش تسالا الخلاص','GET_PAYMENTS'], ['وريني اخر الدفعات','GET_PAYMENTS'], ['شحال صرفت هاد الشهر','GET_PAYMENTS'],
  ['واش دخلات ليا شي فلوس','GET_PAYMENTS'],
];
export const ARABIZI = [      // --- darija latine / arabizi (24) ---
  ['3tini rib dyali','GET_RIB'], ['atini rib dyali','GET_RIB'], ['bghit l iban dyali','GET_RIB'],
  ['fin kayn rib','GET_RIB'], ['3tini l rib dyal l compte','GET_RIB'], ['wrini rib dyali','GET_RIB'],
  ['ch7al 3ndi fl compte','GET_BALANCE'], ['chhal 3ndi','GET_BALANCE'], ['shhal andi f lhsab','GET_BALANCE'],
  ['ch7al baki 3ndi','GET_BALANCE'], ['ch7al 3ndi f l7sab','GET_BALANCE'], ['chhal 3ndi f l7issab','GET_BALANCE'],
  ['bghit n3ref ch7al 3ndi','GET_BALANCE'], ['fin kayn rasid dyali','GET_BALANCE'],
  ['wrini les comptes dyali','LIST_ACCOUNTS'], ['ch7al mn 7sab 3ndi','LIST_ACCOUNTS'],
  ['wrini lkart dyali','GET_CARDS'], ['bghit nchouf les cartes dyali','GET_CARDS'], ['ch7al plafond dyal lkart','GET_CARDS'],
  ['3ndi chi 9ard','GET_LOANS'], ['ch7al baki f l9ard','GET_LOANS'], ['bghit n3ref les credits dyali','GET_LOANS'],
  ['fin mchaw flousi','GET_PAYMENTS'], ['wach dkhl salaire','GET_PAYMENTS'],
];
export const TYPOS = [         // --- variantes orthographiques ---
  ['ch7al 3ndi','GET_BALANCE'], ['chhal 3ndi','GET_BALANCE'], ['shhal 3ndi','GET_BALANCE'],
  ['sh7al 3ndi','GET_BALANCE'], ['ch7aal 3ndi','GET_BALANCE'],
  ['3tini rib','GET_RIB'], ['atini rib','GET_RIB'], ['a3tini rib','GET_RIB'],
  ['bghit rib','GET_RIB'], ['bghiit rib','GET_RIB'], ['b8it rib','GET_RIB'],
  ['ch7al 3ndi fl compte','GET_BALANCE'], ['ch7al 3ndi f l7sab','GET_BALANCE'],
  ['ch7al 3ndi f l7issab','GET_BALANCE'], ['ch7al 3ndi f lhissab','GET_BALANCE'],
];
export const FOLLOWUPS = [     // --- relances : action heritee attendue ---
  ['3tini rib dyali','GET_RIB',['w tani?','w lakhor?','3tini lba9i','w talet','w l ossrin']],
  ['ch7al 3ndi','GET_BALANCE',['w tani?','w lakhor?','3tini lba9i']],
  ['وريني الكارطات ديالي','GET_CARDS',['والثاني؟','و الأخرى؟','عطيني الباقي']],
  ['بغيت نعرف القروض ديالي','GET_LOANS',['w tani?','والثالث؟']],
];
export const NON_REGRESSION = [
  ['Quel est mon solde ?','GET_BALANCE','fr'], ['Quel est mon RIB ?','GET_RIB','fr'],
  ['Je veux voir mes cartes','GET_CARDS','fr'], ['Montre-moi mes paiements','GET_PAYMENTS','fr'],
  ['Quels sont mes credits ?','GET_LOANS','fr'],
  ['What is my balance?','GET_BALANCE','en'], ['Show me my cards','GET_CARDS','en'],
  ['Give me my IBAN','GET_RIB','en'], ['what about my loans','GET_LOANS','en'],
  ['ماهو رصيدي','GET_BALANCE','ar'], ['أظهر لي بطاقاتي','GET_CARDS','ar'],
];
