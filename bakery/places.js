const countries='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ')
const states='Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming'.split('|')
function safe(s){
 if(typeof s!=='string'||/[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/.test(s))return false
 const normal=s.normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g,'')
 return !/https?:|www\.|@|\w+\.[a-z]{2,}\b|\w+\s+dot\s+(com|org|net|io|me)\b|(?:\d[ .()+-]*){7}|\b(kys|nudes?|porn|kill yourself|fuck you|bitch|die idiot|sext|snapchat|telegram|whatsapp|dick pic|send pics|dm me)\b/i.test(normal)
}
// Preserve country and state codes. The prefix distinguishes short city names from codes.
function validPlace(v){
 if(typeof v!=='string')return false
 if(!v.startsWith('~'))return !v||countries.includes(v)||v.startsWith('US-')&&states.includes(v.slice(3))
 const text=v.slice(1)
 return text.length<=40&&text===text.trim()&&/^\p{L}[\p{L}\p{M} ,.'’&()-]*$/u.test(text)&&safe(text)
}
