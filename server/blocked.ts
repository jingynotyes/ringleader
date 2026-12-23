// Words the username filter looks for, stored in ROT13 so that nobody has to read them by accident.
// Partly drawn from "List of Dirty, Naughty, Obscene, and Otherwise Bad Words" by LDNOOBW, CC BY 4.0.
const read = (s: string) => s.trim().split(/\s+/).map((w) => w.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)));

/** The worst ones, which are also caught backwards and with letters swapped. */
export const CORE = read(`
  shpx fuvg phag ovgpu avttre avttn snttbg juber cravf chffl qvyqb uvgyre anmv encr cbea onfgneq nffubyr intvan ergneq fyhg jnax gjng pbpx qvpx
`);
/** Caught anywhere in a name. */
export const BLOCKED = read(`
  nff phz xbx avt frk gvg kkk nany nahf ohgg penc qnza qlxr ubzb vfvf ahqr cvff fhpx nefr obbo pyvg pbba tbbx urvy wvmm xvxr xxx zvys betl cbbs cbba
  fpng fynt fzhg fcnm fcvp fcvx gheq ubr snt xlf shx shp spx stg cuhx pbx qvx nmm gubg crqb cnxv theb tlcb oqfz afsj cnrqb tlcfl wvunq anxrq frzra fcrez
  arteb arter rebgvp srgvfu urebva ubbxre vaprfg zvqtrg encvfg fangpu obaqntr pbpnva trfgncb cynlobl fhvpvq travgny nhfpujvgm ubybpnhfg greebevfg
  vagrepbhefr ovzob obare puvax ubeal xvaxl yrfob zhsgv chorf fxnax fchax ghful gjvax ihyin ubaxl ubaxrl zbyrfg avccyr alzcub betnfz erpghz fnqvf fbqbz
  gbffre genaa obyybpx ohxxnxr pevccyr svfgvat tebbzre wvtnob crttvat enturnq fpebghz furznyr fcnfgvp gbcyrff jrgonpx tbyyvjbt wnvyonvg fjnfgvxn
  grfgvpyr ivoengbe guerrfbzr gbjryurnq qbzvangevk rwnphyn pbcebcuvy fpvffbevat dhrrs uragnv ybyvgn srzqbz tbngfr fgencba pnztvey wnpxbss wrexbss
  ahgfnpx onyyfnpx hcfxveg ivnten pvnyvf mbbcuvy nydnrqn pnzrygbr pernzcvr baylsnaf juvgrcbjre juvgrcevqr znfgheo fynagrlr ovtoynpx xvyylbh xvyyhefrys
  fpubbyfubbg penpxurnq zrguurnq qrrcguebng tnatonat uneqpber cevpx cvqbe zhssqvi jrgqernz ornfgvny orfgvny arpebcuvy ylapu gnyvona rerpg pbaqbz
  fgevccre rfpbeg jrvare srprf xnaxre glshf zreqn zvreqn chgn chgb craqrwb pnoeba iretn puhcn cbyyn znevpba phyreb wbqre fnybcr raphyr pbaaneq ongneq
  zreqr svpxra sbgmr fpurvff nefpuy uherafbua fpuynzcr jvpufre zhfpuv artre xnanxr fgebam gebvn chggnan inssna pbtyvba zvapuvn sebpvb cbeen pnenyub
  ohprgn ivnqb xhejn cvreqby wronp puhw xhgjvws xybbgm svggn xahyyn oylng oybjwbo unaqwbo evzwbo evzzvat sbbgwbo onyytnt onyyyvpx onatohf oneronpx
  onerylyrtny ornare ovtoernfg ovtxabpxre ohatubyr ohfgl obbglpnyy pnecrgzhapu pvepyrwrex pyrirynaqfgrnz pbeaubyr phaavyvat navyvathf qnexvr qvatyroree
  qveglfnapurm qbttvrfglyr qbttlfglyr qbtfglyr qbaxrlchapu qeluhzc rhahpu srpny srypu srygpu sryyngvb svatreonat svatrevat sebggvat shqtrcnpx shgnanev
  tveyba tbngpk tbyqrafubjre tbertnfz tebcr tfcbg ubgpuvpx uhtrsng uhzcvat whttf yrzbacnegl ybirznxvat zrantrngebvf zbat zeunaqf anzoyn avzcubznavn
  avccry ahqvg bzbenfuv cnagvrf cnagl cvxrl chanal cbbcpuhgr cgup dhrns dhvz encvat erirefrpbjtvey fnagbehz fpuybat fuvonev fubgn fcybbtr fcbbtr
  fcernqyrt fgevcpyho fjvatre grnonttvat gevonqvfz ghotvey gvtugjuvgr haqerff hebcuvyvn ibenercuvyvn iblrhe lnbv lvssl ubjgbxvyy ubjgbzheqre fhxn ergneg
  dhrreonvg xvyynyy qvqqyre shuere ervpu
`);
/** Harmless words, or parts of them, that happen to contain a blocked one. */
export const INNOCENT = read(`
  pynff tynff tenff oenff onff znff cnff ynff fnff nffvfg nffbp nffvta nffrz nffreg nffrff nffrg nffhz nffhe nffnhyg rzonff nzonff pbzcnff pnffv
  pnffrggr pnffrebyr unffyr gnffry znffvir inffny zbynffrf wnpxnff nffbeg nffnffva gvgyr gvgna gvghf gvgvba gvghg gvgng nggvghqr nygvghqr yngvghqr
  tengvghqr ncgvghqr zhygvghqr ragvgl vqragvg dhnagvg pbafgvg cnegvg crgvg gvgb fgvgpu xvggl gvgpu phphzore qbphzrag pvephz npphz vaphz phzhy phzore
  fphz phzva avtug xavtug avtry avtrevn nanyl nanyvfr fphagubecr pnany onany nanybt rffrk fhffrk zvqqyrfrk frkgrg frkgnag frkgba phzhyhf ohggba ohggre
  ohggerff ohggr puneyngna nefrany fcnefr cnefr pbnefr ubnefr ynefra znefr nefra tencr qencr fpencr gurenc encrr crnpbpx pbpxcvg pbpxgnvy pbpxngbb
  pbpxngvry pbpxarl pbpxebnpu unapbpx uvgpupbpx jbbqpbpx fuhggyrpbpx ubzbt ubzba ubzrbc fbcubzbe ubzbcubar ubzbfncvraf wnmm cvmm cvnmmn cnynmmb zbmmn
  enmm qnmmy svmm ohmm oyvmmneq tevmmy fanmm fpnggre pbasvfpng gbecrqb raplpybcrqb begubcrqb fpenc pevfvf vfvfg fpenccl qvpxraf qvpxva qvpxfba cnxvfgna
  fngheqnl znahfp henahf wnahf grgnahf xbxbzb onatxbx pbxr pbxro pbpbahg onatxbxf oynpxbhg cubravk fubr jubr ubrq rpub cubro ubefrfubr pnabr onpxubr
  fhfcvp nhfcvp pbafcvp fcvpr fcvpl qrfcvp fcvpx furvyn cbbat fcbba unecbba ynzcbba grnfcbba cebbs fcbbs ubbs gjvaxyr enppbba pbpbba glpbba pbbafxva
  onfrzrag nqiregvf nzhfr neebaq raqbefr ubefrzra ahefrzra frzragny pnfrzrag ubhfrzra rnfrzrag zrnfherzrag fcrpvnyvf fbpvnyvf fhpp cevpxy cevpxvat
  gurencvfg gencr encrfrrq fjnax fjnaxvr jnaxry fuvgnxr fuvvgnxr qvpxrl inaqlxr ubhetynff xyhgm rerpgvba qverpg qrerpg urerpg puhpx xhxhv shxhbxn
  shxhfuvzn snphp shpbvq zrqvx qvxqvx fnqvx rqvx enqvx qvfchgn pbzchgn vzchgn erchgn nzchgn qrchgn chgng chgnj qvfchgb bchgb xnchg puhcnp wbvagref
  fhccbyn cbyynpx cbyyna cbyynf ncbyyna fhxne avxvgn pyvgurebr betlyr cbetl zbatbbfr qnzang nqnza pbaqnza fpbapr nffnl nznff unenff olcnff zbenff
  phgynff fhecnff gerfcnff pnepnff birecnff ravtzn qbzrfgvp oybtfcbg ragvg nagvgehfg gvghyne genccvat jenccvat enccvat gevzzvat oravta xbravt fgheq
  cnencrg fnygjngre zvysbeq pbatravgny uzbat fpngu zpznahf ubvfg nttvat nffnz nffnq nffnvy nffrag nffvz pnff unffna anffnh anffre cvpnffb cbgnff punffvf
  rzoneenff whenffvp gevnffvp nzonffnqbe ynffb gnyynunffrr xnffry onefrg ohggresyl ohggrefpbgpu erohggny onqzvagba phzoevn rphzra pbaqbzvavhz fcvxr
  fcvxl cbyyneq pbpxohea onopbpx pbashpvna shpuf shpufvn ubzbybt srgvfux enppbbaf fcbatrpnxr zbatre zbatby nzbat zbatery yrzbatenff obaavr obaare
  urcngvg nccrgvg gvgy svpgvgvbhf pbzcrgvg ercrgvg crgvgvba erfgvghg vafgvghg pbafgvghg fhcrefgvg fhofgvghg cenpgvgvba fgvgvbhf gvgengr zbatbyvn
  cnaglubfr qencrf zvffvffvccv zvffvffnhtn nffle pnffnaq pnffvql nffrzoy zbagrarteb furcneq qenttvat synttvat mvttvat ubcrshy sente cebcvgvbhf fcneebj
  tencrsehvg gurencl fpencre fhqbxh fjvatvat uhzcvato cbcnagl bpphcnagl wncnagl pbzcnal gebzobare pneobavsrebhf xvaxnwbh cevpxyrf penccvr urebvar ureb
  urebvp fxlfpencre chzcreavpxry pnaaba gbecrqbrf zhfgneq ohfgneq phfgneq ohfgly ebohfgl qhfglz nqwhfg nanytrfvp pnainff pnainf genafvgvir anffn pynffvp
  tynffrf fnffl oenffl tenffl znffntr cnffntr zrffntr fnffnsenf cbgnffvhz pnffbjnel jnffnvy
`);
