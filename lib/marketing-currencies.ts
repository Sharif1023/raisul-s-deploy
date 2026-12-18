const mapping = 'AED:AE AFN:AF ALL:AL AMD:AM AOA:AO ARS:AR AUD:AU,CC,CX,HM,KI,NF,NR,TV AWG:AW AZN:AZ BAM:BA BBD:BB BDT:BD BHD:BH BIF:BI BMD:BM BND:BN BOB:BO BRL:BR BSD:BS BTN:BT BWP:BW BYN:BY BZD:BZ CAD:CA CDF:CD CHF:CH,LI CLP:CL CNY:CN COP:CO CRC:CR CUP:CU CVE:CV CZK:CZ DJF:DJ DKK:DK,FO,GL DOP:DO DZD:DZ EGP:EG ERN:ER ETB:ET EUR:EU,AD,AT,AX,BE,BG,BL,CY,DE,EA,EE,ES,FI,FR,GF,GP,GR,HR,IC,IE,IT,LT,LU,LV,MC,ME,MF,MQ,MT,NL,PM,PT,RE,SI,SK,SM,TF,VA,XK,YT FJD:FJ FKP:FK GBP:GB,GG,GS,IM,JE,TA GEL:GE GHS:GH GIP:GI GMD:GM GNF:GN GTQ:GT GYD:GY HKD:HK HNL:HN HTG:HT HUF:HU IDR:ID ILS:IL,PS INR:IN,BT IQD:IQ IRR:IR ISK:IS JMD:JM JOD:JO,PS JPY:JP KES:KE KGS:KG KHR:KH KMF:KM KPW:KP KRW:KR KWD:KW KYD:KY KZT:KZ LAK:LA LBP:LB LKR:LK LRD:LR LSL:LS LYD:LY MAD:MA,EH MDL:MD MGA:MG MKD:MK MMK:MM MNT:MN MOP:MO MRU:MR MUR:MU MVR:MV MWK:MW MXN:MX MYR:MY MZN:MZ NAD:NA NGN:NG NIO:NI NOK:NO,BV,SJ NPR:NP NZD:NZ,CK,NU,PN,TK OMR:OM PAB:PA PEN:PE PGK:PG PHP:PH PKR:PK PLN:PL PYG:PY QAR:QA RON:RO RSD:RS RUB:RU RWF:RW SAR:SA SBD:SB SCR:SC SDG:SD SEK:SE SGD:SG SHP:SH,AC SLE:SL SOS:SO SRD:SR SSP:SS STN:ST SYP:SY SZL:SZ THB:TH TJS:TJ TMT:TM TND:TN TOP:TO TRY:TR TTD:TT TWD:TW TZS:TZ UAH:UA UGX:UG USD:US,AS,BQ,DG,EC,FM,GU,HT,IO,MH,MP,PA,PR,PW,SV,TC,TL,UM,VG,VI,ZW UYU:UY UZS:UZ VES:VE VND:VN VUV:VU WST:WS XAF:CF,CG,CM,GA,GQ,TD XCD:AG,AI,DM,GD,KN,LC,MS,VC XCG:CW,SX XOF:BF,BJ,CI,GW,ML,NE,SN,TG XPF:NC,PF,WF YER:YE ZAR:ZA,LS,NA ZMW:ZM ZWG:ZW';

const aliases: Record<string,string> = {
  BDT: 'Tk|Taka|টাকা|বাংলাদেশ|Bangla Taka',
  USD: 'USA|US|America|United States of America|US Dollar|আমেরিকা|মার্কিন ডলার|ডলার',
  GBP: 'UK|Britain|Great Britain|England|Scotland|Wales|Northern Ireland|Pound Sterling|পাউন্ড',
  EUR: 'Europe|Eurozone|European Union|ইউরো',
  AED: 'UAE|Dubai|Abu Dhabi|Sharjah|Emirates|Dhs|দুবাই|দিরহাম',
  SAR: 'KSA|Saudi|Riyal|সৌদি আরব|রিয়াল|রিয়াল',
  INR: 'Rs|Rupee|ভারত|রুপি',
  PKR: 'Rs|Rupee|পাকিস্তান',
  CNY: 'RMB|Renminbi|Yuan|ইউয়ান|ইউয়ান',
  JPY: 'Yen|ইয়েন|ইয়েন',
  MYR: 'Ringgit|RM',
  KRW: 'South Korea|Republic of Korea',
  KPW: 'North Korea',
  TRY: 'Turkey|Turkiye',
  CZK: 'Czech Republic',
  MMK: 'Burma',
  XOF: 'Ivory Coast|CFA',
  XAF: 'CFA',
  CVE: 'Cape Verde',
  SZL: 'Swaziland',
  MKD: 'Macedonia',
  MOP: 'Macau',
  RUB: 'Ruble|Rouble',
  TWD: 'Taiwan|NTD',
  SGD: 'Singapore Dollar',
  QAR: 'Qatar|Doha|QR',
  KWD: 'Kuwait|KD',
  OMR: 'Oman|Muscat',
  BHD: 'Bahrain',
  ZWG: 'Zimbabwe Gold|ZiG',
  XCG: 'Caribbean Guilder',
  SLE: 'Sierra Leonean Leone'
};

const enCurrency = new Intl.DisplayNames(
  'en', { type:'currency' }
);

const bnCurrency = new Intl.DisplayNames(
  'bn', { type:'currency' }
);

const enRegion = new Intl.DisplayNames(
  'en', { type:'region' }
);

const bnRegion = new Intl.DisplayNames(
  'bn', { type:'region' }
);

const normalize = (value:string) =>
  value.normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g,'')
    .replace(/[.'\u2019]/g,'')
    .replace(/[-_,&]+/g,' ')
    .replace(/\s+/g,' ')
    .trim();

const names: Record<string,string> = {
  XCG: 'Caribbean Guilder',
  ZWG: 'Zimbabwe Gold'
};

const preferred = [
  'BDT','USD','EUR','GBP','INR','AED','SAR'
];

const rank = (code:string) => {
  const index = preferred.indexOf(code);
  return index < 0 ? preferred.length : index;
};

export const currencies = mapping.split(/\s+/).map(row => {
  const [code,regions] = row.split(':');

  const name =
    names[code] ||
    enCurrency.of(code) ||
    code;

  const symbols = ['en','bn'].flatMap(locale =>
    (['symbol','narrowSymbol'] as const).map(currencyDisplay =>
      new Intl.NumberFormat(locale,{
        style:'currency',
        currency:code,
        currencyDisplay
      })
      .formatToParts(0)
      .find(part=>part.type==='currency')?.value || ''
    )
  );

  const keys = [
    code,
    name,
    bnCurrency.of(code) || '',
    ...symbols,
    ...regions.split(',').flatMap(region=>[
      region,
      enRegion.of(region) || '',
      bnRegion.of(region) || ''
    ]),
    ...(aliases[code] || '').split('|')
  ].map(normalize).filter(Boolean);

  return {code,name,keys};
});

export function searchCurrencies(query:string) {
  const q = normalize(query);

  return currencies.map(c=>({
    c,
    score:
      !q ? 0 :
      c.keys.includes(q) ? 0 :
      c.keys.some(k=>k.startsWith(q)) ? 1 :
      q.split(' ').every(word=>
        c.keys.some(k=>k.includes(word))
      ) ? 2 : 3
  }))
  .filter(item=>item.score<3)
  .sort((a,b)=>
    a.score-b.score ||
    rank(a.c.code)-rank(b.c.code) ||
    a.c.code.localeCompare(b.c.code)
  )
  .map(item=>item.c);
}
