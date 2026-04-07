import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated, Dimensions, Easing, FlatList, Keyboard,
  Modal, SafeAreaView, ScrollView, StatusBar, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from 'react-native';

const BACKEND = 'https://lyriqs-backend-production.up.railway.app';
const { width: SW, height: SH } = Dimensions.get('window');
const GENRES = ['Rap FR','R&B','Pop','Drill','Afro','Trap','Variété','Soul','Jazz','Électro','Gospel','Funk','Reggae'];

const PALETTES = [
  { id:'blue',    label:'Bleu',       accent:'#3B82F6', light:'#EFF6FF', text:'#1D4ED8' },
  { id:'violet',  label:'Violet',     accent:'#8B5CF6', light:'#F5F3FF', text:'#6D28D9' },
  { id:'rose',    label:'Rose',       accent:'#EC4899', light:'#FDF2F8', text:'#BE185D' },
  { id:'green',   label:'Vert',       accent:'#10B981', light:'#ECFDF5', text:'#065F46' },
  { id:'orange',  label:'Orange',     accent:'#F97316', light:'#FFF7ED', text:'#C2410C' },
  { id:'yellow',  label:'Jaune',      accent:'#EAB308', light:'#FEFCE8', text:'#A16207' },
  { id:'teal',    label:'Turquoise',  accent:'#06B6D4', light:'#ECFEFF', text:'#0E7490' },
  { id:'black',   label:'Noir',       accent:'#111827', light:'#F9FAFB', text:'#111827' },
];

function getRandomPalette() {
  return PALETTES[Math.floor(Math.random() * PALETTES.length)];
}

const LOGO_TOP_0 = SH * 0.22;
const LOGO_TOP_1 = SH * 0.14;
const LOGO_TOP_2 = 12;
const LOGO_SIZE_0 = 52;
const LOGO_SIZE_1 = 36;
const LOGO_SIZE_2 = 26;

function LoadingAnimation({ accent }: { accent: string }) {
  const dots = useRef([0,1,2,3,4,5].map(() => new Animated.Value(0))).current;
  const chars = ['L','y','r','i','q','s'];
  useEffect(() => {
    const anims = dots.map((d, i) =>
      Animated.loop(Animated.sequence([
        Animated.delay(i * 100),
        Animated.timing(d, { toValue:1, duration:180, useNativeDriver:true, easing:Easing.out(Easing.quad) }),
        Animated.timing(d, { toValue:0, duration:180, useNativeDriver:true, easing:Easing.in(Easing.quad) }),
        Animated.delay(500),
      ]))
    );
    anims.forEach(a => a.start());
    return () => anims.forEach(a => a.stop());
  }, []);
  return (
    <View style={s.loadingWrap}>
      <View style={s.loadingRow}>
        {chars.map((c, i) => (
          <Animated.Text key={i} style={[
            s.loadingChar, i >= 4 && { color: accent },
            { opacity: dots[i].interpolate({ inputRange:[0,1], outputRange:[0.2,1] }),
              transform:[{ translateY: dots[i].interpolate({ inputRange:[0,1], outputRange:[0,-12] }) }] }
          ]}>{c}</Animated.Text>
        ))}
      </View>
      <Text style={s.loadingSub}>recherche en cours...</Text>
    </View>
  );
}

function FlipCard({ quote, artist, title, year, accent }: any) {
  const flip = useRef(new Animated.Value(0)).current;
  const [flipped, setFlipped] = useState(false);
  const frontInterp = flip.interpolate({ inputRange:[0,1], outputRange:['0deg','180deg'] });
  const backInterp  = flip.interpolate({ inputRange:[0,1], outputRange:['180deg','360deg'] });
  function doFlip() {
    Animated.spring(flip, { toValue:flipped?0:1, useNativeDriver:true, friction:8, tension:10 }).start();
    setFlipped(f => !f);
  }
  return (
    <TouchableOpacity onPress={doFlip} activeOpacity={1} style={s.flipOuter}>
      <Animated.View style={[s.flipCard, s.flipFront, { transform:[{rotateY:frontInterp}], borderLeftColor:accent }]}>
        <Text style={s.flipQuote}>❝ {quote}</Text>
        <Text style={[s.flipHint, { color:accent }]}>Appuie pour savoir qui</Text>
      </Animated.View>
      <Animated.View style={[s.flipCard, s.flipBack, { transform:[{rotateY:backInterp}], backgroundColor:accent }]}>
        <Text style={s.flipBackArtist}>{artist}</Text>
        <Text style={s.flipBackTitle}>{title}</Text>
        <Text style={s.flipBackYear}>{year}</Text>
        <Text style={s.flipBackHint}>Appuie pour relire</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

function ResultCard({ item, keyword, accent, onExpand, expanded }: any) {
  function highlight(text: string) {
    if (!text || !keyword) return <Text style={s.rLyric}>{text}</Text>;
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return (
      <Text style={s.rLyric}>
        {parts.map((p, i) =>
          p.toLowerCase() === keyword.toLowerCase()
            ? <Text key={i} style={[s.rLyricBold, { color:accent }]}>{p}</Text>
            : p
        )}
      </Text>
    );
  }
  return (
    <TouchableOpacity onPress={onExpand} activeOpacity={0.85}
      style={[s.rCard, expanded && { borderLeftColor:accent, borderLeftWidth:3 }]}>
      <Text style={s.rTitle}>{item.title}</Text>
      <Text style={s.rMeta}>{item.artist}{item.album?` · ${item.album}`:''}{item.year?` · ${item.year}`:''}</Text>
      {item.sentence
        ? <>
            {expanded && item.sentenceBefore ? <Text style={s.rContext}>{item.sentenceBefore}</Text> : null}
            {highlight(item.sentence)}
            {expanded && item.sentenceAfter ? <Text style={s.rContext}>{item.sentenceAfter}</Text> : null}
          </>
        : <Text style={s.rNoLyric}>paroles non disponibles</Text>
      }
    </TouchableOpacity>
  );
}

function MenuPanel({ visible, onClose, accent, history, onChangePalette }: any) {
  const slideAnim = useRef(new Animated.Value(SW)).current;
  const [tab, setTab] = useState<'main'|'history'|'palette'|'prefs'|'ideas'>('main');
  useEffect(() => {
    Animated.timing(slideAnim, { toValue:visible?0:SW, duration:300, easing:Easing.out(Easing.cubic), useNativeDriver:true }).start();
    if (!visible) setTab('main');
  }, [visible]);
  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <TouchableOpacity style={s.menuOverlay} activeOpacity={1} onPress={onClose} />
      <Animated.View style={[s.menuPanel, { transform:[{translateX:slideAnim}] }]}>
        <SafeAreaView style={{ flex:1 }}>
          <View style={s.menuHeader}>
            <Text style={[s.menuTitle, { color:accent }]}>Lyri<Text style={{ color:'#111' }}>qs</Text></Text>
            <TouchableOpacity onPress={onClose}><Text style={s.menuClose}>✕</Text></TouchableOpacity>
          </View>
          {tab === 'main' && (
            <ScrollView>
              {[
                { key:'history', icon:'🕐', label:'Historique' },
                { key:'palette', icon:'🎨', label:'Couleurs & thème' },
                { key:'prefs',   icon:'⚙️', label:'Préférences' },
                { key:'ideas',   icon:'💡', label:'Boîte à idées' },
              ].map(item => (
                <TouchableOpacity key={item.key} style={s.menuItem} onPress={() => setTab(item.key as any)}>
                  <Text style={s.menuItemIcon}>{item.icon}</Text>
                  <Text style={s.menuItemLabel}>{item.label}</Text>
                  <Text style={s.menuItemArrow}>›</Text>
                </TouchableOpacity>
              ))}
              <View style={s.menuDivider} />
              <TouchableOpacity style={s.menuItem}>
                <Text style={s.menuItemIcon}>👤</Text>
                <Text style={s.menuItemLabel}>Se connecter</Text>
                <Text style={s.menuItemArrow}>›</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
          {tab === 'history' && (
            <View style={{ flex:1 }}>
              <TouchableOpacity onPress={() => setTab('main')} style={s.backRow}><Text style={[s.backTxt,{color:accent}]}>← Retour</Text></TouchableOpacity>
              <Text style={s.menuSectionTitle}>Historique</Text>
              {history.length === 0
                ? <Text style={s.menuEmpty}>Aucune recherche encore</Text>
                : history.map((h:string,i:number) => (
                    <View key={i} style={s.historyItem}>
                      <Text style={s.historyIcon}>🔍</Text>
                      <Text style={s.historyText}>{h}</Text>
                    </View>
                  ))
              }
            </View>
          )}
          {tab === 'palette' && (
            <View style={{ flex:1 }}>
              <TouchableOpacity onPress={() => setTab('main')} style={s.backRow}><Text style={[s.backTxt,{color:accent}]}>← Retour</Text></TouchableOpacity>
              <Text style={s.menuSectionTitle}>Couleurs</Text>
              <View style={[s.pickerGrid,{paddingHorizontal:16}]}>
                {PALETTES.map(p => (
                  <TouchableOpacity key={p.id} onPress={() => { onChangePalette(p); setTab('main'); }}
                    style={[s.pickerSwatch,{backgroundColor:p.light,borderColor:p.accent}]}>
                    <View style={[s.swatchDot,{backgroundColor:p.accent}]} />
                    <Text style={[s.swatchLabel,{color:p.text}]}>{p.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
          {tab === 'prefs' && (
            <View style={{ flex:1 }}>
              <TouchableOpacity onPress={() => setTab('main')} style={s.backRow}><Text style={[s.backTxt,{color:accent}]}>← Retour</Text></TouchableOpacity>
              <Text style={s.menuSectionTitle}>Préférences</Text>
              <View style={s.menuItem}><Text style={s.menuItemIcon}>🌍</Text><Text style={s.menuItemLabel}>Langue</Text><Text style={[s.menuItemArrow,{color:accent}]}>Français</Text></View>
              <View style={s.menuItem}><Text style={s.menuItemIcon}>🔔</Text><Text style={s.menuItemLabel}>Notifications</Text><Text style={[s.menuItemArrow,{color:accent}]}>Activées</Text></View>
            </View>
          )}
          {tab === 'ideas' && (
            <View style={{ flex:1, padding:20 }}>
              <TouchableOpacity onPress={() => setTab('main')} style={s.backRow}><Text style={[s.backTxt,{color:accent}]}>← Retour</Text></TouchableOpacity>
              <Text style={s.menuSectionTitle}>Boîte à idées</Text>
              <TextInput style={[s.ideaInput,{borderColor:accent}]} placeholder="Dis-nous tout..." placeholderTextColor="#ccc" multiline numberOfLines={5} textAlignVertical="top" />
              <TouchableOpacity style={[s.ideaBtn,{backgroundColor:accent}]}><Text style={s.ideaBtnTxt}>Envoyer</Text></TouchableOpacity>
            </View>
          )}
        </SafeAreaView>
      </Animated.View>
    </Modal>
  );
}

export default function App() {
  const [palette, setPalette]           = useState(() => getRandomPalette());
  const [keyword, setKeyword]           = useState('');
  const [artiste, setArtiste]           = useState('');
  const [genre, setGenre]               = useState('');
  const [artisteSugs, setArtisteSugs]   = useState<any[]>([]);
  const [genreOpen, setGenreOpen]       = useState(false);
  const [filtersOpen, setFiltersOpen]   = useState(false);
  const [results, setResults]           = useState<any[]>([]);
  const [total, setTotal]               = useState(0);
  const [loading, setLoading]           = useState(false);
  const [searched, setSearched]         = useState(false);
  const [expandedId, setExpandedId]     = useState<string|null>(null);
  const [history, setHistory]           = useState<string[]>([]);
  const [menuOpen, setMenuOpen]         = useState(false);
  const [activeTab, setActiveTab]       = useState<'search'|'discover'|'fav'>('search');
  const [discoverData, setDiscoverData] = useState<any[]>([]);
  const [discoverRefreshing, setDiscoverRefreshing] = useState(false);
  const [keywordError, setKeywordError] = useState(false);
  const [position, setPosition]         = useState<0|1|2>(0);

  const logoTopAnim    = useRef(new Animated.Value(LOGO_TOP_0)).current;
  const logoSizeAnim   = useRef(new Animated.Value(LOGO_SIZE_0)).current;
  const barOpacity     = useRef(new Animated.Value(0)).current;
  const menuOpacity    = useRef(new Animated.Value(0)).current;
  const filtersOpacity = useRef(new Animated.Value(0)).current;
  const resultsFade    = useRef(new Animated.Value(0)).current;
  const tabFade        = useRef(new Animated.Value(1)).current;
  const shakeAnim      = useRef(new Animated.Value(0)).current;
  const artisteTimer   = useRef<any>(null);
  const inputRef       = useRef<TextInput>(null);

  const accent      = palette.accent;
  const accentLight = palette.light;

  useEffect(() => {
    fetch(`${BACKEND}/discover`).then(r=>r.json()).then(d=>setDiscoverData(d.punchlines||[])).catch(()=>{});
  }, []);

  async function refreshDiscover() {
    setDiscoverRefreshing(true);
    try {
      const r = await fetch(`${BACKEND}/discover`);
      const d = await r.json();
      setDiscoverData(d.punchlines||[]);
    } catch {}
    setDiscoverRefreshing(false);
  }

  function slideTo(pos: 0|1|2, cb?: () => void) {
    setPosition(pos);
    const logoTop  = pos === 0 ? LOGO_TOP_0 : pos === 1 ? LOGO_TOP_1 : LOGO_TOP_2;
    const logoSize = pos === 0 ? LOGO_SIZE_0 : pos === 1 ? LOGO_SIZE_1 : LOGO_SIZE_2;
    Animated.parallel([
      Animated.timing(logoTopAnim,     { toValue:logoTop,    duration:500, easing:Easing.out(Easing.cubic), useNativeDriver:false }),
      Animated.timing(logoSizeAnim,    { toValue:logoSize,   duration:450, easing:Easing.out(Easing.cubic), useNativeDriver:false }),
      Animated.timing(barOpacity,      { toValue:pos>0?1:0,  duration:400, useNativeDriver:false }),
      Animated.timing(menuOpacity,     { toValue:pos>0?1:0,  duration:400, useNativeDriver:false }),
      Animated.timing(filtersOpacity,  { toValue:pos>0?1:0,  duration:350, useNativeDriver:false }),
    ]).start(() => cb && cb());
  }

  function onBarPress() {
    if (position === 0) {
      slideTo(1, () => { inputRef.current?.focus(); setFiltersOpen(true); });
    } else if (position === 2) {
      slideTo(1, () => { inputRef.current?.focus(); });
    } else {
      inputRef.current?.focus();
    }
  }

  function shakeBar() {
    setKeywordError(true);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue:12,  duration:50, useNativeDriver:true }),
      Animated.timing(shakeAnim, { toValue:-12, duration:50, useNativeDriver:true }),
      Animated.timing(shakeAnim, { toValue:8,   duration:50, useNativeDriver:true }),
      Animated.timing(shakeAnim, { toValue:-8,  duration:50, useNativeDriver:true }),
      Animated.timing(shakeAnim, { toValue:0,   duration:50, useNativeDriver:true }),
    ]).start();
    setTimeout(() => setKeywordError(false), 1500);
  }

  const onArtisteType = useCallback((val: string) => {
    setArtiste(val); setArtisteSugs([]);
    if (!val.trim() || val.length < 2) return;
    if (artisteTimer.current) clearTimeout(artisteTimer.current);
    artisteTimer.current = setTimeout(async () => {
      try {
        const r = await fetch(`${BACKEND}/artists?q=${encodeURIComponent(val)}`);
        const d = await r.json();
        setArtisteSugs(d.artists||[]);
      } catch { setArtisteSugs([]); }
    }, 350);
  }, []);

  const doSearch = useCallback(async (overrides?: { artiste?:string; genre?:string }) => {
    const kw = keyword.trim();
    if (!kw) { shakeBar(); return; }
    Keyboard.dismiss();
    setKeywordError(false);
    const newHistory = [kw, ...history.filter(h=>h!==kw)].slice(0,20);
    setHistory(newHistory);
    setLoading(true); setSearched(true); setResults([]); setExpandedId(null);
    resultsFade.setValue(0);
    try {
      const params = new URLSearchParams({ q:kw });
      const a = overrides?.artiste ?? artiste;
      const g = overrides?.genre   ?? genre;
      if (a) params.append('artiste', a);
      if (g) params.append('genre', g);
      const r = await fetch(`${BACKEND}/search?${params.toString()}`);
      const d = await r.json();
      setResults(d.results||[]); setTotal(d.total||0);
      slideTo(2);
      Animated.timing(resultsFade, { toValue:1, duration:500, useNativeDriver:true }).start();
    } catch { setResults([]); }
    setLoading(false);
  }, [keyword, artiste, genre, history]);

  function reset() {
    Keyboard.dismiss();
    setKeyword(''); setArtiste(''); setGenre('');
    setArtisteSugs([]); setFiltersOpen(false);
    setResults([]); setSearched(false); setTotal(0); setExpandedId(null);
    resultsFade.setValue(0);
    slideTo(0);
  }

  function switchTab(tab: 'search'|'discover'|'fav') {
    Animated.sequence([
      Animated.timing(tabFade, { toValue:0, duration:150, useNativeDriver:true }),
      Animated.timing(tabFade, { toValue:1, duration:250, useNativeDriver:true }),
    ]).start();
    setTimeout(() => setActiveTab(tab), 150);
  }

  const noResultMsg = () => {
    const words = keyword.trim().split(/\s+/).length;
    if (words > 3) return "Cette phrase exacte n'a pas été trouvée. Essaie avec moins de mots ou vérifie l'orthographe.";
    return "Ce mot n'a pas été trouvé. Essaie un autre mot ou une autre orthographe.";
  };

  const FALLBACK_PUNCHES = [
    { quote:"Je construis mes rêves ou je construis ceux des autres", artist:"SCH", title:"JVLIVS II", year:"2017" },
    { quote:"Le silence est l'arme des forts, les faibles ont besoin de bruit", artist:"Damso", title:"Batterie Faible", year:"2016" },
    { quote:"On n'est pas du même monde mais on partage le même ciel", artist:"Nekfeu", title:"Cyborg", year:"2015" },
    { quote:"Tout ce qui brille n'est pas or, mais tout l'or ne brille pas", artist:"PNL", title:"Dans la légende", year:"2016" },
    { quote:"Mes erreurs m'ont construit autant que mes victoires", artist:"Vald", title:"NQNT", year:"2017" },
  ];

  const navBar = (
    <View style={[s.navBar,{borderTopColor:accentLight}]}>
      {(['search','discover','fav'] as const).map((tab,i) => {
        const icons=['⌕','✨','♡']; const labels=['Recherche','Découvrir','Favoris'];
        return (
          <TouchableOpacity key={tab} style={s.navItem} onPress={() => switchTab(tab)}>
            <Text style={[s.navIcon, activeTab===tab&&{color:accent}]}>{icons[i]}</Text>
            <Text style={[s.navLabel, activeTab===tab&&{color:accent}]}>{labels[i]}</Text>
            {activeTab===tab && <View style={[s.navDot,{backgroundColor:accent}]} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="dark-content" />
      <MenuPanel visible={menuOpen} onClose={() => setMenuOpen(false)} accent={accent} history={history} onChangePalette={(p:any) => setPalette(p)} />

      {activeTab === 'search' ? (
        <View style={{ flex:1 }}>

          {/* LOGO centré horizontalement, position animée verticalement */}
          <Animated.View style={[s.logoWrap, { top:logoTopAnim, alignItems: position < 2 ? 'center' : 'flex-start', paddingLeft: position === 2 ? 22 : 0 }]}>
            <Animated.Text style={[s.logo, { fontSize:logoSizeAnim, color:'#ccc' }]}>
              Lyri<Text style={{ color:accent }}>qs</Text>
            </Animated.Text>
          </Animated.View>

          {/* BURGER */}
          <Animated.View style={[s.burgerWrap, { opacity:menuOpacity }]}>
            <TouchableOpacity onPress={() => setMenuOpen(true)} style={s.menuBtnWrap}>
              {[0,1,2].map(i => <View key={i} style={[s.menuLineIcon,{backgroundColor:'#999'}]} />)}
            </TouchableOpacity>
          </Animated.View>

          {/* BARRE — suit le logo */}
          <Animated.View style={[s.barWrap, { opacity:barOpacity, top:logoTopAnim }]}>
            <View style={{ height: position === 2 ? 38 : 54 }} />

            <Animated.View style={{ transform:[{translateX:shakeAnim}] }}>
              <TouchableOpacity activeOpacity={1} onPress={onBarPress}
                style={[s.mainBar, { borderColor: keywordError?'#EF4444':accentLight }]}>
                <Text style={s.searchIco}>⌕</Text>
                <TextInput
                  ref={inputRef}
                  style={s.mainInput}
                  placeholder="mot-clé, phrase..."
                  placeholderTextColor="#ccc"
                  value={keyword}
                  onChangeText={v => { setKeyword(v); setKeywordError(false); }}
                  onFocus={() => { if (position===0) slideTo(1); setFiltersOpen(true); }}
                  returnKeyType="search"
                  onSubmitEditing={() => doSearch()}
                />
                {keyword.length > 0 && (
                  <TouchableOpacity onPress={reset}>
                    <Text style={[s.resetIco,{color:accent}]}>↺</Text>
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            </Animated.View>

            <Animated.View style={{ opacity:filtersOpacity }}>
              {filtersOpen && (
                <View>
                  <View style={[s.subBar,{borderColor:accentLight}]}>
                    <Text style={[s.subLbl,{color:accent}]}>ARTISTE</Text>
                    <TextInput style={s.subInput} value={artiste} onChangeText={onArtisteType}
                      placeholder="Optionnel..." placeholderTextColor="#ddd"
                      returnKeyType="search" onSubmitEditing={() => doSearch()} />
                  </View>
                  {artisteSugs.length > 0 && (
                    <View style={[s.sugsList,{borderColor:accentLight}]}>
                      {artisteSugs.map((sg:any) => (
                        <TouchableOpacity key={sg.id} style={s.sugItem}
                          onPress={() => { setArtiste(sg.name); setArtisteSugs([]); doSearch({artiste:sg.name}); }}>
                          <Text style={s.sugText}>{sg.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                  <TouchableOpacity style={[s.subBar,{borderColor:accentLight}]} onPress={() => setGenreOpen(v=>!v)}>
                    <Text style={[s.subLbl,{color:accent}]}>GENRE</Text>
                    <Text style={[s.subInput, genre?{color:accent,fontWeight:'600'}:{color:'#ddd'}]}>{genre||'Optionnel...'}</Text>
                  </TouchableOpacity>
                  {genreOpen && (
                    <View style={s.pillsWrap}>
                      {GENRES.map(g => (
                        <TouchableOpacity key={g}
                          style={[s.pill, genre===g&&{backgroundColor:accent,borderColor:accent}]}
                          onPress={() => { const ng=genre===g?'':g; setGenre(ng); setGenreOpen(false); Keyboard.dismiss(); if(keyword.trim()) doSearch({genre:ng}); }}>
                          <Text style={[s.pillTxt, genre===g&&{color:'#fff'}]}>{g}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              )}
              {searched && (artiste||genre) && (
                <View style={s.activeTags}>
                  {artiste?<View style={[s.tag,{backgroundColor:accentLight,borderColor:accent+'44'}]}><Text style={[s.tagTxt,{color:accent}]}>🎤 {artiste}</Text></View>:null}
                  {genre?<View style={[s.tag,{backgroundColor:accentLight,borderColor:accent+'44'}]}><Text style={[s.tagTxt,{color:accent}]}>🎵 {genre}</Text></View>:null}
                </View>
              )}
              {searched && !loading && results.length > 0 && (
                <View style={s.countRow}>
                  <Text style={s.countQuery}>résultats pour <Text style={{color:'#111',fontWeight:'700'}}>"{keyword}"</Text></Text>
                  <Text style={s.countNum}>{total>0?`${total}+ titres`:`${results.length} titres`}</Text>
                </View>
              )}
            </Animated.View>
          </Animated.View>

          {/* Zone cliquable état 0 */}
          {position === 0 && (
            <TouchableOpacity style={StyleSheet.absoluteFillObject} activeOpacity={1}
              onPress={() => slideTo(1, () => { inputRef.current?.focus(); setFiltersOpen(true); })} />
          )}

          {/* RÉSULTATS */}
          <Animated.View style={[s.resultsWrap, { opacity:tabFade }]}>
            {loading
              ? <LoadingAnimation accent={accent} />
              : searched && results.length === 0
                ? <View style={s.emptyWrap}>
                    <Text style={s.emptyIcon}>🎵</Text>
                    <Text style={s.emptyTxt}>{noResultMsg()}</Text>
                    <Text style={[s.emptyHint,{color:accent}]}>Essaie avec d'autres mots</Text>
                  </View>
                : !searched ? null
                : (
                  <Animated.FlatList
                    style={{ opacity:resultsFade }}
                    data={results}
                    keyExtractor={(item,index) => `${item.id}-${index}`}
                    contentContainerStyle={{ padding:16, paddingBottom:80 }}
                    renderItem={({ item }) => (
                      <ResultCard item={item} keyword={keyword} accent={accent}
                        expanded={expandedId===item.id}
                        onExpand={() => setExpandedId(expandedId===item.id?null:item.id)} />
                    )}
                  />
                )
            }
          </Animated.View>
        </View>

      ) : (
        <Animated.View style={[{ flex:1 }, { opacity:tabFade }]}>
          {activeTab === 'discover' && (
            <View style={{ flex:1 }}>
              <View style={s.discHeader}>
                <Text style={s.discTitle}>Découvrir</Text>
                <Text style={s.discSub}>Qui a dit ça ?</Text>
              </View>
              <FlatList
                data={discoverData.length>0?discoverData:FALLBACK_PUNCHES}
                keyExtractor={(_,i) => String(i)}
                contentContainerStyle={{ padding:16, paddingBottom:80 }}
                refreshing={discoverRefreshing}
                onRefresh={refreshDiscover}
                renderItem={({ item }) => (
                  <FlipCard quote={item.quote} artist={item.artist} title={item.title} year={item.year} accent={accent} />
                )}
              />
            </View>
          )}
          {activeTab === 'fav' && (
            <View style={{ flex:1 }}>
              <View style={s.discHeader}><Text style={s.discTitle}>Favoris</Text></View>
              <View style={s.emptyWrap}><Text style={s.emptyIcon}>♡</Text><Text style={s.emptyTxt}>Tes phrases sauvegardées ici</Text></View>
            </View>
          )}
        </Animated.View>
      )}

      {navBar}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:           { flex:1, backgroundColor:'#fff' },
  logoWrap:       { position:'absolute', left:0, right:0, zIndex:10 },
  logo:           { fontWeight:'900', letterSpacing:-1.5 },
  burgerWrap:     { position:'absolute', top:16, right:22, zIndex:20 },
  menuBtnWrap:    { padding:6, gap:5, alignItems:'flex-end' },
  menuLineIcon:   { width:22, height:2, borderRadius:2 },
  barWrap:        { position:'absolute', left:22, right:22, zIndex:10 },
  mainBar:        { flexDirection:'row', alignItems:'center', backgroundColor:'#f8f8f6', borderWidth:1.5, borderRadius:16, paddingHorizontal:18, paddingVertical:15, marginBottom:8 },
  searchIco:      { fontSize:18, color:'#ccc', marginRight:10 },
  mainInput:      { flex:1, fontSize:16, color:'#111' },
  resetIco:       { fontSize:22, paddingLeft:8 },
  subBar:         { flexDirection:'row', alignItems:'center', backgroundColor:'#fff', borderWidth:1.5, borderRadius:12, paddingHorizontal:14, paddingVertical:12, gap:10, marginBottom:7 },
  subLbl:         { fontSize:10, letterSpacing:1, minWidth:54, fontWeight:'700' },
  subInput:       { flex:1, fontSize:14, color:'#111' },
  sugsList:       { backgroundColor:'#fff', borderWidth:1, borderRadius:11, overflow:'hidden', marginBottom:7 },
  sugItem:        { paddingHorizontal:16, paddingVertical:12, borderTopWidth:0.5, borderTopColor:'#f5f5f3' },
  sugText:        { fontSize:14, color:'#444' },
  pillsWrap:      { flexDirection:'row', flexWrap:'wrap', gap:7, paddingVertical:4, marginBottom:7 },
  pill:           { paddingHorizontal:14, paddingVertical:7, borderRadius:20, borderWidth:1.5, borderColor:'#ebebea', backgroundColor:'#fff' },
  pillTxt:        { fontSize:13, color:'#888' },
  activeTags:     { flexDirection:'row', flexWrap:'wrap', gap:7, marginTop:4, marginBottom:4 },
  tag:            { paddingHorizontal:11, paddingVertical:4, borderRadius:20, borderWidth:1 },
  tagTxt:         { fontSize:12, fontWeight:'500' },
  countRow:       { flexDirection:'row', justifyContent:'space-between', marginTop:4, marginBottom:4 },
  countQuery:     { fontSize:13, color:'#aaa' },
  countNum:       { fontSize:12, color:'#ccc' },
  resultsWrap:    { flex:1, marginTop: SH * 0.22 },
  loadingWrap:    { flex:1, alignItems:'center', justifyContent:'center', gap:18 },
  loadingRow:     { flexDirection:'row', gap:3 },
  loadingChar:    { fontSize:38, fontWeight:'700', color:'#ddd' },
  loadingSub:     { fontSize:14, color:'#ccc' },
  emptyWrap:      { flex:1, alignItems:'center', justifyContent:'center', gap:10, paddingHorizontal:40 },
  emptyIcon:      { fontSize:36 },
  emptyTxt:       { fontSize:14, color:'#bbb', textAlign:'center', lineHeight:22 },
  emptyHint:      { fontSize:13, fontWeight:'600', marginTop:4 },
  rCard:          { paddingHorizontal:18, paddingVertical:16, borderBottomWidth:0.5, borderBottomColor:'#f5f5f3', borderLeftWidth:0, borderLeftColor:'transparent' },
  rTitle:         { fontSize:17, fontWeight:'800', color:'#111', marginBottom:4 },
  rMeta:          { fontSize:12, color:'#bbb', marginBottom:10 },
  rLyric:         { fontSize:15, color:'#444', fontStyle:'italic', lineHeight:24 },
  rLyricBold:     { fontSize:15, fontWeight:'800', fontStyle:'italic' },
  rContext:       { fontSize:13, color:'#bbb', fontStyle:'italic', lineHeight:22 },
  rNoLyric:       { fontSize:13, color:'#ddd', fontStyle:'italic' },
  discHeader:     { paddingHorizontal:22, paddingTop:22, paddingBottom:10 },
  discTitle:      { fontSize:26, fontWeight:'900', color:'#111', letterSpacing:-0.5 },
  discSub:        { fontSize:13, color:'#bbb', marginTop:2 },
  flipOuter:      { marginBottom:14, height:155 },
  flipCard:       { backfaceVisibility:'hidden', position:'absolute', width:'100%' },
  flipFront:      { backgroundColor:'#fff', borderRadius:16, padding:20, borderWidth:0.5, borderColor:'#f0f0f0', borderLeftWidth:3, height:155, justifyContent:'space-between' },
  flipBack:       { borderRadius:16, padding:20, height:155, alignItems:'center', justifyContent:'center' },
  flipQuote:      { fontSize:15, fontWeight:'700', color:'#111', lineHeight:22 },
  flipHint:       { fontSize:12, fontWeight:'600' },
  flipBackArtist: { fontSize:20, fontWeight:'900', color:'#fff', marginBottom:5 },
  flipBackTitle:  { fontSize:14, color:'rgba(255,255,255,0.8)', marginBottom:4 },
  flipBackYear:   { fontSize:12, color:'rgba(255,255,255,0.6)', marginBottom:12 },
  flipBackHint:   { fontSize:11, color:'rgba(255,255,255,0.5)' },
  navBar:         { flexDirection:'row', justifyContent:'space-around', paddingVertical:10, borderTopWidth:0.5, backgroundColor:'#fff' },
  navItem:        { alignItems:'center', gap:3, paddingHorizontal:18 },
  navIcon:        { fontSize:22, color:'#ccc' },
  navLabel:       { fontSize:10, color:'#ccc' },
  navDot:         { width:5, height:5, borderRadius:2.5, marginTop:1 },
  menuOverlay:    { ...StyleSheet.absoluteFillObject, backgroundColor:'rgba(0,0,0,0.3)' },
  menuPanel:      { position:'absolute', right:0, top:0, bottom:0, width:SW*0.82, backgroundColor:'#fff', elevation:20 },
  menuHeader:     { flexDirection:'row', justifyContent:'space-between', alignItems:'center', padding:22, borderBottomWidth:0.5, borderBottomColor:'#f0f0f0' },
  menuTitle:      { fontSize:24, fontWeight:'900', letterSpacing:-0.5 },
  menuClose:      { fontSize:20, color:'#bbb' },
  menuItem:       { flexDirection:'row', alignItems:'center', padding:20, borderBottomWidth:0.5, borderBottomColor:'#f9f9f9' },
  menuItemIcon:   { fontSize:20, marginRight:16 },
  menuItemLabel:  { flex:1, fontSize:16, color:'#111' },
  menuItemArrow:  { fontSize:20, color:'#ccc' },
  menuDivider:    { height:0.5, backgroundColor:'#f0f0f0', marginVertical:8 },
  menuSectionTitle: { fontSize:14, fontWeight:'700', color:'#bbb', letterSpacing:0.5, paddingHorizontal:22, paddingVertical:14 },
  menuEmpty:      { fontSize:14, color:'#bbb', paddingHorizontal:22, paddingBottom:14 },
  backRow:        { paddingHorizontal:22, paddingVertical:14 },
  backTxt:        { fontSize:15, fontWeight:'600' },
  historyItem:    { flexDirection:'row', alignItems:'center', paddingHorizontal:22, paddingVertical:12, borderBottomWidth:0.5, borderBottomColor:'#f9f9f9', gap:14 },
  historyIcon:    { fontSize:16 },
  historyText:    { fontSize:15, color:'#444' },
  ideaInput:      { borderWidth:1.5, borderRadius:14, padding:14, fontSize:15, color:'#111', minHeight:130, marginVertical:14 },
  ideaBtn:        { borderRadius:14, padding:16, alignItems:'center', marginTop:4 },
  ideaBtnTxt:     { color:'#fff', fontWeight:'700', fontSize:16 },
  pickerGrid:     { flexDirection:'row', flexWrap:'wrap', gap:11, justifyContent:'center', marginTop:10 },
  pickerSwatch:   { width:(SW-100)/4, aspectRatio:1, borderRadius:16, borderWidth:2, alignItems:'center', justifyContent:'center', gap:7 },
  swatchDot:      { width:26, height:26, borderRadius:13 },
  swatchLabel:    { fontSize:11, fontWeight:'600' },
});
