// 🎨 테마: 국장·미장 테마별 종목 묶음 → 기간별 등락률(1일·5일·1개월·3개월·YTD·1년), 테마 지수(같은 비중), 52주 신고가·신저가
// 미장 테마는 대표 ETF가 있으면 ETF 등락률을 테마 값으로 쓰고, 없으면 종목 평균. 국장 테마는 종목 평균.
import { chart } from "./_stock.js";
import { redis, kstDay } from "./_redis.js";

const S = (s, n) => ({ s, n });
export const THEMES = [
  // ── 미장
  { id: "us-sec", k: "sec", m: "us", n: "사이버보안", etf: "BUG", st: [S("CRWD", "크라우드스트라이크"), S("PANW", "팔로알토"), S("FTNT", "포티넷"), S("ZS", "지스케일러"), S("OKTA", "옥타"), S("NET", "클라우드플레어")] },
  { id: "us-cloud", k: "cloud", m: "us", n: "클라우드", etf: "SKYY", st: [S("MSFT", "마이크로소프트"), S("AMZN", "아마존"), S("GOOGL", "알파벳"), S("ORCL", "오라클"), S("SNOW", "스노우플레이크")] },
  { id: "us-sw", k: "sw", m: "us", n: "소프트웨어", etf: "IGV", st: [S("CRM", "세일즈포스"), S("ADBE", "어도비"), S("NOW", "서비스나우"), S("PLTR", "팔란티어"), S("INTU", "인튜이트"), S("SHOP", "쇼피파이"), S("UBER", "우버")] },
  { id: "us-semi", k: "semi", m: "us", n: "반도체", etf: "SOXX", st: [S("NVDA", "엔비디아"), S("AVGO", "브로드컴"), S("AMD", "AMD"), S("MU", "마이크론"), S("TSM", "TSMC"), S("QCOM", "퀄컴"), S("INTC", "인텔"), S("TXN", "텍사스인스트루먼트"), S("ARM", "ARM")] },
  { id: "us-m7", k: "m7", m: "us", n: "빅테크 M7", etf: "MAGS", st: [S("AAPL", "애플"), S("MSFT", "마이크로소프트"), S("NVDA", "엔비디아"), S("AMZN", "아마존"), S("GOOGL", "알파벳"), S("META", "메타"), S("TSLA", "테슬라")] },
  { id: "us-robot", k: "robot", m: "us", n: "로봇·AI", etf: "BOTZ", st: [S("ISRG", "인튜이티브서지컬"), S("TER", "테라다인"), S("ROK", "로크웰"), S("SYM", "심보틱"), S("TSLA", "테슬라")] },
  { id: "us-quant", k: "quant", m: "us", n: "양자컴퓨터", etf: "QTUM", st: [S("IONQ", "아이온큐"), S("RGTI", "리게티"), S("QBTS", "디웨이브"), S("IBM", "IBM")] },
  { id: "us-space", k: "space", m: "us", n: "우주", etf: "UFO", st: [S("RKLB", "로켓랩"), S("ASTS", "AST스페이스모바일"), S("IRDM", "이리듐"), S("LUNR", "인튜이티브머신스")] },
  { id: "us-def", k: "def", m: "us", n: "방산·항공", etf: "ITA", st: [S("LMT", "록히드마틴"), S("RTX", "RTX"), S("NOC", "노스롭그루먼"), S("GD", "제너럴다이내믹스"), S("LHX", "L3해리스"), S("BA", "보잉")] },
  { id: "us-nuke", k: "nuke", m: "us", n: "원전·우라늄", etf: "URA", st: [S("CCJ", "카메코"), S("OKLO", "오클로"), S("SMR", "뉴스케일"), S("CEG", "컨스텔레이션"), S("VST", "비스트라")] },
  { id: "us-grid", k: "grid", m: "us", n: "전력망·전력기기", etf: "GRID", st: [S("ETN", "이튼"), S("PWR", "콴타서비스"), S("VRT", "버티브"), S("GEV", "GE버노바"), S("HUBB", "허벨")] },
  { id: "us-batt", k: "batt", m: "us", n: "리튬·배터리", etf: "LIT", st: [S("ALB", "앨버말"), S("SQM", "SQM"), S("TSLA", "테슬라")] },
  { id: "us-bio", k: "bio", m: "us", n: "바이오·제약", etf: "XBI", st: [S("LLY", "일라이릴리"), S("NVO", "노보노디스크"), S("REGN", "리제네론"), S("VRTX", "버텍스"), S("AMGN", "암젠"), S("MRNA", "모더나"), S("PFE", "화이자"), S("MRK", "머크"), S("BMY", "BMS"), S("GILD", "길리어드"), S("BIIB", "바이오젠")] },
  { id: "us-fin", k: "fin", m: "us", n: "금융·은행", etf: "XLF", st: [S("JPM", "JP모건"), S("BAC", "뱅크오브아메리카"), S("GS", "골드만삭스"), S("MS", "모건스탠리"), S("V", "비자"), S("MA", "마스터카드"), S("BRK-B", "버크셔해서웨이"), S("WFC", "웰스파고"), S("C", "씨티그룹"), S("AXP", "아메리칸익스프레스"), S("PYPL", "페이팔")] },
  { id: "us-crypto", k: "crypto", m: "us", n: "비트코인·가상자산", etf: "IBIT", st: [S("COIN", "코인베이스"), S("MSTR", "스트레티지"), S("HOOD", "로빈후드")] },
  { id: "us-energy", k: "energy", m: "us", n: "에너지·석유", etf: "XLE", st: [S("XOM", "엑슨모빌"), S("CVX", "셰브론"), S("COP", "코노코필립스"), S("SLB", "SLB")] },
  { id: "us-copper", k: "metal", m: "us", n: "구리·광산", etf: "COPX", st: [S("FCX", "프리포트맥모란"), S("SCCO", "서던코퍼"), S("TECK", "텍리소스")] },
  { id: "us-ind", k: "ind", m: "us", n: "산업재", etf: "XLI", st: [S("GE", "GE에어로스페이스"), S("CAT", "캐터필러"), S("HON", "하니웰"), S("UNP", "유니온퍼시픽"), S("DE", "디어")] },
  { id: "us-cons", k: "cons", m: "us", n: "소비·유통", etf: "XLY", st: [S("AMZN", "아마존"), S("COST", "코스트코"), S("WMT", "월마트"), S("HD", "홈디포"), S("MCD", "맥도날드"), S("NKE", "나이키"), S("SBUX", "스타벅스"), S("TGT", "타깃")] },
  { id: "us-optic", k: "optic", m: "us", n: "광통신", st: [S("LITE", "루멘텀"), S("COHR", "코히런트"), S("CIEN", "시에나"), S("AAOI", "어플라이드옵토"), S("FN", "패브리넷")] },
  { id: "us-aisrv", k: "aisrv", m: "us", n: "AI 서버", st: [S("DELL", "델"), S("SMCI", "슈퍼마이크로"), S("HPE", "HPE"), S("ANET", "아리스타"), S("CSCO", "시스코")] },
  { id: "us-mem", k: "mem", m: "us", n: "메모리·스토리지", st: [S("MU", "마이크론"), S("SNDK", "샌디스크"), S("WDC", "웨스턴디지털"), S("STX", "씨게이트")] },
  { id: "us-neo", k: "neo", m: "us", n: "네오클라우드", st: [S("CRWV", "코어위브"), S("NBIS", "네비우스"), S("IREN", "아이렌"), S("APLD", "어플라이드디지털")] },
  { id: "us-semieq", k: "semieq", m: "us", n: "반도체 장비", st: [S("AMAT", "어플라이드머티리얼즈"), S("LRCX", "램리서치"), S("ASML", "ASML"), S("KLAC", "KLA")] },
  { id: "us-aidata", k: "aidata", m: "us", n: "AI 플랫폼·데이터", st: [S("PLTR", "팔란티어"), S("SNOW", "스노우플레이크"), S("DDOG", "데이터독"), S("MDB", "몽고DB")] },
  { id: "us-solar", k: "solar", m: "us", n: "신재생에너지", etf: "ICLN", st: [S("FSLR", "퍼스트솔라"), S("ENPH", "엔페이즈"), S("SEDG", "솔라엣지"), S("NEE", "넥스트에라")] },
  { id: "us-fuel", k: "fuel", m: "us", n: "연료전지·수소", st: [S("BE", "블룸에너지"), S("PLUG", "플러그파워"), S("FCEL", "퓨얼셀에너지"), S("BLDP", "발라드파워")] },
  { id: "us-ev", k: "ev", m: "us", n: "전기차", etf: "DRIV", en: "Global X 자율주행·전기차", st: [S("TSLA", "테슬라"), S("RIVN", "리비안"), S("NIO", "니오"), S("LCID", "루시드")] },
  { id: "us-hcs", k: "hcs", m: "us", n: "헬스케어 서비스", etf: "IHF", en: "iShares 헬스케어 서비스", st: [S("UNH", "유나이티드헬스"), S("CVS", "CVS헬스"), S("ELV", "엘레반스"), S("CI", "시그나")] },
  { id: "us-trans", k: "trans", m: "us", n: "운송", etf: "IYT", st: [S("UPS", "UPS"), S("FDX", "페덱스"), S("UNP", "유니온퍼시픽"), S("CSX", "CSX")] },
  { id: "us-travel", k: "travel", m: "us", n: "여행·항공", etf: "JETS", st: [S("DAL", "델타항공"), S("UAL", "유나이티드항공"), S("BKNG", "부킹홀딩스"), S("MAR", "메리어트"), S("ABNB", "에어비앤비")] },
  { id: "us-ent", k: "ent", m: "us", n: "엔터테인먼트", st: [S("NFLX", "넷플릭스"), S("DIS", "디즈니"), S("SPOT", "스포티파이")] },
  { id: "us-comm", k: "comm", m: "us", n: "커뮤니케이션", etf: "XLC", st: [S("META", "메타"), S("GOOGL", "알파벳"), S("GOOG", "알파벳 C"), S("NFLX", "넷플릭스"), S("TMUS", "T모바일")] },
  { id: "us-health", k: "health", m: "us", n: "헬스케어", etf: "XLV", st: [S("LLY", "일라이릴리"), S("UNH", "유나이티드헬스"), S("JNJ", "존슨앤드존슨"), S("ABBV", "애브비"), S("TMO", "써모피셔"), S("ABT", "애보트")] },
  { id: "us-mat", k: "mat", m: "us", n: "소재", etf: "XLB", st: [S("LIN", "린데"), S("SHW", "셔윈윌리엄스"), S("APD", "에어프로덕츠"), S("NEM", "뉴몬트")] },
  { id: "us-util", k: "util", m: "us", n: "유틸리티", etf: "XLU", st: [S("NEE", "넥스트에라"), S("SO", "서던"), S("DUK", "듀크에너지"), S("CEG", "컨스텔레이션")] },
  { id: "us-reit", k: "reit", m: "us", n: "부동산", etf: "XLRE", st: [S("PLD", "프롤로지스"), S("AMT", "아메리칸타워"), S("EQIX", "에퀴닉스"), S("WELL", "웰타워")] },
  { id: "us-staples", k: "staples", m: "us", n: "필수소비재", etf: "XLP", st: [S("PG", "P&G"), S("KO", "코카콜라"), S("PEP", "펩시코"), S("PM", "필립모리스")] },
  { id: "us-ins", k: "ins", m: "us", n: "보험", etf: "KIE", en: "SPDR S&P 보험", st: [S("CB", "처브"), S("PGR", "프로그레시브"), S("TRV", "트래블러스"), S("ALL", "올스테이트"), S("AIG", "AIG"), S("MET", "메트라이프"), S("AJG", "아서J갤러거")] },
  { id: "us-food", k: "food", m: "us", n: "음료·식품", etf: "PBJ", en: "Invesco 음식료", st: [S("KO", "코카콜라"), S("PEP", "펩시코"), S("KDP", "큐리그닥터페퍼"), S("MNST", "몬스터 베버리지"), S("MDLZ", "몬델리즈"), S("KHC", "크래프트하인즈"), S("HSY", "허쉬"), S("GIS", "제너럴밀스")] },
  { id: "us-country", k: "country", m: "us", n: "나라별 ETF", etfOnly: true, st: [S("EWY", "MSCI 한국"), S("EWT", "MSCI 대만"), S("EWJ", "MSCI 일본"), S("EEM", "MSCI 신흥국"), S("FXI", "중국 대형주"), S("INDA", "MSCI 인도")] },
  { id: "us-index", k: "index", m: "us", n: "지수·레버리지 ETF", etfOnly: true, st: [S("SPY", "S&P500"), S("VOO", "뱅가드 S&P500"), S("QQQ", "나스닥100"), S("QLD", "나스닥100 2배"), S("TQQQ", "나스닥100 3배"), S("SOXL", "반도체 3배"), S("YINN", "중국 3배")] },
  { id: "us-safe", k: "safe", m: "us", n: "채권·금·원자재 ETF", etfOnly: true, st: [S("SGOV", "초단기 국채"), S("IEF", "미 중기채"), S("TLT", "미 장기채"), S("GLD", "금"), S("DBC", "원자재")] },
  // ── 국장
  { id: "kr-semi", k: "semi", m: "kr", n: "반도체", etf: "091160.KS", en: "KODEX 반도체", st: [S("005930.KS", "삼성전자"), S("000660.KS", "SK하이닉스"), S("042700.KS", "한미반도체"), S("058470.KQ", "리노공업"), S("039030.KQ", "이오테크닉스")] },
  { id: "kr-batt", k: "batt", m: "kr", n: "2차전지", etf: "305540.KS", en: "TIGER 2차전지테마", st: [S("373220.KS", "LG에너지솔루션"), S("006400.KS", "삼성SDI"), S("247540.KQ", "에코프로비엠"), S("086520.KQ", "에코프로"), S("003670.KS", "포스코퓨처엠")] },
  { id: "kr-def", k: "def", m: "kr", n: "방산", etf: "449450.KS", en: "PLUS K방산", st: [S("012450.KS", "한화에어로스페이스"), S("064350.KS", "현대로템"), S("079550.KS", "LIG넥스원"), S("047810.KS", "한국항공우주"), S("272210.KS", "한화시스템")] },
  { id: "kr-ship", k: "ship", m: "kr", n: "조선", etf: "466920.KS", en: "SOL 조선TOP3플러스", st: [S("009540.KS", "HD한국조선해양"), S("329180.KS", "HD현대중공업"), S("042660.KS", "한화오션"), S("010140.KS", "삼성중공업"), S("071970.KS", "HD현대마린엔진")] },
  { id: "kr-nuke", k: "nuke", m: "kr", n: "원전", etf: "433500.KS", en: "ACE 원자력TOP10", st: [S("034020.KS", "두산에너빌리티"), S("052690.KS", "한전기술"), S("051600.KS", "한전KPS"), S("000720.KS", "현대건설"), S("032820.KQ", "우리기술")] },
  { id: "kr-grid", k: "grid", m: "kr", n: "전력기기", etf: "487240.KS", en: "KODEX AI전력핵심설비", st: [S("267260.KS", "HD현대일렉트릭"), S("010120.KS", "LS ELECTRIC"), S("298040.KS", "효성중공업"), S("103590.KS", "일진전기"), S("006260.KS", "LS")] },
  { id: "kr-sec", k: "sec", m: "kr", n: "보안", st: [S("053800.KQ", "안랩"), S("263860.KQ", "지니언스"), S("053300.KQ", "한국정보인증"), S("018260.KS", "삼성에스디에스"), S("042510.KQ", "라온시큐어")] },
  { id: "kr-robot", k: "robot", m: "kr", n: "로봇", etf: "445290.KS", en: "KODEX 로봇액티브", st: [S("277810.KQ", "레인보우로보틱스"), S("454910.KS", "두산로보틱스"), S("108490.KQ", "로보티즈"), S("056080.KQ", "유진로봇")] },
  { id: "kr-bio", k: "bio", m: "kr", n: "바이오", etf: "244580.KS", en: "KODEX 바이오", st: [S("207940.KS", "삼성바이오로직스"), S("068270.KS", "셀트리온"), S("196170.KQ", "알테오젠"), S("000100.KS", "유한양행"), S("028300.KQ", "HLB")] },
  { id: "kr-net", k: "internet", m: "kr", n: "인터넷·플랫폼", st: [S("035420.KS", "NAVER"), S("035720.KS", "카카오"), S("323410.KS", "카카오뱅크"), S("377300.KS", "카카오페이")] },
  { id: "kr-game", k: "game", m: "kr", n: "게임", etf: "300950.KS", en: "KODEX 게임산업", st: [S("259960.KS", "크래프톤"), S("036570.KS", "엔씨소프트"), S("251270.KS", "넷마블"), S("263750.KQ", "펄어비스")] },
  { id: "kr-auto", k: "auto", m: "kr", n: "자동차", etf: "091180.KS", en: "KODEX 자동차", st: [S("005380.KS", "현대차"), S("000270.KS", "기아"), S("012330.KS", "현대모비스"), S("204320.KS", "HL만도")] },
  { id: "kr-fin", k: "fin", m: "kr", n: "금융·밸류업", etf: "091170.KS", en: "KODEX 은행", st: [S("105560.KS", "KB금융"), S("055550.KS", "신한지주"), S("086790.KS", "하나금융지주"), S("316140.KS", "우리금융지주"), S("138040.KS", "메리츠금융지주")] },
  { id: "kr-hold", k: "hold", m: "kr", n: "지주사", st: [S("034730.KS", "SK"), S("003550.KS", "LG"), S("028260.KS", "삼성물산"), S("267250.KS", "HD현대"), S("000880.KS", "한화")] },
  { id: "kr-beauty", k: "beauty", m: "kr", n: "화장품", etf: "228790.KS", en: "TIGER 화장품", st: [S("090430.KS", "아모레퍼시픽"), S("051900.KS", "LG생활건강"), S("278470.KS", "에이피알"), S("192820.KS", "코스맥스"), S("257720.KQ", "실리콘투")] },
  { id: "kr-semieq", k: "semieq", m: "kr", n: "반도체 장비", st: [S("240810.KQ", "원익IPS"), S("036930.KQ", "주성엔지니어링"), S("031980.KQ", "피에스케이홀딩스"), S("095610.KQ", "테스")] },
  { id: "kr-solar", k: "solar", m: "kr", n: "신재생에너지", etf: "385510.KS", en: "KODEX 신재생에너지액티브", st: [S("009830.KS", "한화솔루션"), S("112610.KS", "씨에스윈드"), S("018000.KQ", "유니슨"), S("100090.KS", "SK오션플랜트")] },
  { id: "kr-fuel", k: "fuel", m: "kr", n: "수소·연료전지", etf: "367770.KS", en: "RISE 수소경제테마", st: [S("336260.KS", "두산퓨얼셀"), S("382900.KQ", "범한퓨얼셀"), S("288620.KQ", "에스퓨얼셀"), S("298050.KS", "HS효성첨단소재")] },
  { id: "kr-space", k: "space", m: "kr", n: "우주", etf: "421320.KS", en: "PLUS 우주항공", st: [S("099320.KQ", "쎄트렉아이"), S("189300.KQ", "인텔리안테크"), S("211270.KQ", "AP위성"), S("047810.KS", "한국항공우주")] },
  { id: "kr-trans", k: "trans", m: "kr", n: "운송·항공", etf: "140710.KS", en: "KODEX 운송", st: [S("003490.KS", "대한항공"), S("086280.KS", "현대글로비스"), S("011200.KS", "HMM"), S("000120.KS", "CJ대한통운")] },
  { id: "kr-util", k: "util", m: "kr", n: "유틸리티", st: [S("015760.KS", "한국전력"), S("036460.KS", "한국가스공사"), S("071320.KS", "지역난방공사")] },
  { id: "kr-comm", k: "comm", m: "kr", n: "통신", st: [S("017670.KS", "SK텔레콤"), S("030200.KS", "KT"), S("032640.KS", "LG유플러스")] },
  { id: "kr-ent", k: "ent", m: "kr", n: "엔터", etf: "228810.KS", en: "TIGER 미디어컨텐츠", st: [S("352820.KS", "하이브"), S("035900.KQ", "JYP Ent."), S("041510.KQ", "에스엠"), S("122870.KQ", "와이지엔터테인먼트")] },
  { id: "kr-ins", k: "ins", m: "kr", n: "보험", etf: "140700.KS", en: "KODEX 보험", st: [S("032830.KS", "삼성생명"), S("000810.KS", "삼성화재"), S("005830.KS", "DB손해보험"), S("001450.KS", "현대해상"), S("088350.KS", "한화생명"), S("000370.KS", "한화손해보험")] },
  { id: "kr-food", k: "food", m: "kr", n: "음식료·담배", etf: "266410.KS", en: "KODEX 필수소비재", st: [S("097950.KS", "CJ제일제당"), S("271560.KS", "오리온"), S("004370.KS", "농심"), S("003230.KS", "삼양식품"), S("005300.KS", "롯데칠성"), S("000080.KS", "하이트진로"), S("033780.KS", "KT&G")] },
  { id: "kr-index", k: "index", m: "kr", n: "지수·레버리지 ETF", etfOnly: true, st: [S("069500.KS", "KODEX 200"), S("233740.KS", "KODEX 코스닥150레버리지"), S("494310.KS", "KODEX 반도체레버리지")] },
];
export const KNAME = { sec: "보안", cloud: "클라우드", sw: "소프트웨어", semi: "반도체", m7: "빅테크", robot: "로봇", quant: "양자", space: "우주", def: "방산", nuke: "원전", grid: "전력기기", batt: "배터리", bio: "바이오", fin: "금융", crypto: "가상자산", energy: "에너지", metal: "구리·광산", ind: "산업재", cons: "소비", country: "나라별", ship: "조선", internet: "인터넷", game: "게임", auto: "자동차", hold: "지주사", beauty: "화장품", ent: "엔터", optic: "광통신", aisrv: "AI 서버", mem: "메모리", neo: "네오클라우드", semieq: "반도체 장비", aidata: "AI 데이터", solar: "신재생", fuel: "수소", ev: "전기차", hcs: "헬스케어 서비스", trans: "운송", travel: "여행·항공", comm: "통신", health: "헬스케어", mat: "소재", util: "유틸리티", reit: "부동산", staples: "필수소비재", ins: "보험", food: "음료·식품", index: "지수·레버리지", safe: "채권·금·원자재" };

const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const r2 = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 100) / 100);

async function rowsOf(sym) {
  let g = await chart(sym, "2y").catch(() => null);
  if ((!g || !g.rows?.length) && /\.(KS|KQ)$/.test(sym)) { const alt = sym.endsWith(".KS") ? sym.replace(/\.KS$/, ".KQ") : sym.replace(/\.KQ$/, ".KS"); g = await chart(alt, "2y").catch(() => null); }
  return (g?.rows || []).filter((r) => r.c > 0).map((r) => ({ d: r.d, c: r.c, h: r.h, l: r.l }));
}
// 일봉 RSI(14, 와일더) · MACD(12,26,9): 골든/데드크로스가 며칠 전이었는지 (5거래일 안만)
function tech(R) {
  const c = R.map((r) => r.c), n = c.length; if (n < 40) return {};
  let ag = 0, al = 0; for (let i = 1; i <= 14; i++) { const d = c[i] - c[i - 1]; ag += Math.max(d, 0); al += Math.max(-d, 0); } ag /= 14; al /= 14;
  for (let i = 15; i < n; i++) { const d = c[i] - c[i - 1]; ag = (ag * 13 + Math.max(d, 0)) / 14; al = (al * 13 + Math.max(-d, 0)) / 14; }
  const rsi = al ? 100 - 100 / (1 + ag / al) : 100;
  const ema = (arr, k) => { const a = 2 / (k + 1), o = [arr[0]]; for (let i = 1; i < arr.length; i++) o.push(arr[i] * a + o[i - 1] * (1 - a)); return o; };
  const e12 = ema(c, 12), e26 = ema(c, 26), m = c.map((_, i) => e12[i] - e26[i]), sg = ema(m, 9), h = m.map((v, i) => v - sg[i]);
  let gc = null, dc = null; for (let k = 0; k < 5 && n - 2 - k >= 0; k++) { const i = n - 1 - k; if (gc == null && h[i] > 0 && h[i - 1] <= 0) gc = k; if (dc == null && h[i] < 0 && h[i - 1] >= 0) dc = k; }
  return { rsi: Math.round(rsi * 10) / 10, macd: { m: r2(m[n - 1]), s: r2(sg[n - 1]), gc, dc, zero: m[n - 1] < 0 ? "below" : "above", hs: h[n - 1] > h[n - 2] ? 1 : 0 } };
}
function stat(R) {
  if (R.length < 2) return null;
  const n = R.length, last = R[n - 1], back = (k) => (n > k ? (last.c / R[n - 1 - k].c - 1) * 100 : null);
  const yStart = R.filter((r) => r.d < last.d.slice(0, 4) + "-01-01").at(-1);
  const y1 = R.filter((r) => r.d <= String(+last.d.slice(0, 4) - 1) + last.d.slice(4)).at(-1);
  const w = R.slice(-252), hi = Math.max(...w.slice(0, -1).map((r) => r.h || r.c)), lo = Math.min(...w.slice(0, -1).map((r) => r.l || r.c));
  return { d: last.d, c: last.c, r: { d1: r2(back(1)), d5: r2(back(5)), m1: r2(back(21)), m3: r2(back(63)), ytd: yStart ? r2((last.c / yStart.c - 1) * 100) : null, y1: y1 ? r2((last.c / y1.c - 1) * 100) : null }, hi52: r2(hi), lo52: r2(lo), fromHi: r2((last.c / Math.max(hi, last.c) - 1) * 100), newHi: (last.h || last.c) >= hi, newLo: (last.l || last.c) <= lo, ...tech(R) };
}

export async function themesGet(force) {
  if (!force) { const [c] = await redis([["GET", "stk:themes"]]); const j = json(c); if (j && Date.now() - j.at < 20 * 60e3) return j; }
  const syms = [...new Set(THEMES.flatMap((t) => [...(t.etf ? [t.etf] : []), ...t.st.map((x) => x.s)]))];
  const R = {};
  for (let i = 0; i < syms.length; i += 24) { const part = syms.slice(i, i + 24); const got = await Promise.all(part.map(rowsOf)); part.forEach((s, k) => (R[s] = got[k])); }
  const one = Object.fromEntries(syms.map((s) => [s, stat(R[s])]).filter(([, v]) => v));
  const avg = (arr) => { const v = arr.filter((x) => x != null); return v.length ? r2(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const since = kstDay(new Date(Date.now() - 400 * 864e5));
  const themes = THEMES.map((t) => {
    const mem = t.st.filter((x) => one[x.s]);
    const ravg = Object.fromEntries(["d1", "d5", "m1", "m3", "ytd", "y1"].map((k) => [k, avg(mem.map((x) => one[x.s].r[k]))]));
    const base = t.etf && one[t.etf] ? one[t.etf].r : ravg;
    // 테마 지수: 같은 비중으로 400일 전부터 산 값(1.0 시작), 종목마다 빠진 날은 앞날 값으로 채움
    const days = [...new Set(mem.flatMap((x) => R[x.s].filter((r) => r.d >= since).map((r) => r.d)))].sort();
    const idx = []; const pos = mem.map(() => 0), lastC = mem.map(() => null), c0 = mem.map(() => null);
    for (const d of days) {
      let sum = 0, cnt = 0;
      mem.forEach((x, i) => { const rr = R[x.s]; while (pos[i] < rr.length && rr[pos[i]].d <= d) { lastC[i] = rr[pos[i]].c; pos[i]++; } if (lastC[i] != null) { if (c0[i] == null) c0[i] = lastC[i]; sum += lastC[i] / c0[i]; cnt++; } });
      if (cnt) idx.push([d, Math.round((sum / cnt) * 1e4) / 1e4]);
    }
    const etfS = t.etf && R[t.etf]?.length ? R[t.etf].filter((r) => r.d >= since).map((r) => [r.d, Math.round(r.c * 1e4) / 1e4]) : null;
    return { id: t.id, k: t.k, m: t.m, n: t.n, etf: t.etf || "", en: t.en || "", e: t.etf && one[t.etf] ? one[t.etf] : null, etfOnly: !!t.etfOnly, r: base, ravg, st: t.st.map((x) => ({ ...x, ...(one[x.s] || { none: true }) })), idx, etfS };
  });
  const out = { at: Date.now(), themes, knames: KNAME };
  await redis([["SET", "stk:themes", JSON.stringify(out)]]);
  return out;
}
