// Display text for the world. Asset definitions and save files keep their original IDs and names.
const regions = {
  Larkhaven: '云雀港',
  Cairnwick: '石冢村',
  'The Meadows': '草甸',
  "Wren's Crown": '鹪鹩之冠',
  'Hollowmere Sound': '幽湖海峡',
  'Lace Bay': '蕾丝湾',
  'The Sisters': '姊妹岩',
  'The Shale Coast': '页岩海岸',
  'The Open Blue': '蔚蓝外海',
  'Mount Wren': '鹪鹩山',
  Longstrand: '长滩',
  'Lantern Head': '灯岬',
  'Cosmos Down': '秋英丘陵',
  'The Westbowl': '西盆地',
  Southmeadow: '南草甸',
};

const pads = {
  'larkhaven:c_observatory:0:0': { name: '观星塔', spot: '穹顶回廊' },
  'larkhaven:c_gatehouse:1:0': { name: '山门', spot: '城墙步道' },
  'larkhaven:m_couriers:7:0': { name: '信使公会', spot: '公会回廊' },
  'larkhaven:m_townhall:8:0': { name: '云雀港镇公所', spot: '公所钟楼回廊' },
  'larkhaven:m_belltower:11:0': { name: '礼拜堂钟塔', spot: '钟塔顶层' },
  'larkhaven:h_harbourmaster:13:0': { name: '港务长塔', spot: '港务塔回廊' },
  'larkhaven:h_netloft_b:15:0': { name: '鱼讯瞭望台', spot: '鱼讯瞭望台' },
  'larkhaven:h_customs:20:0': { name: '云雀港海关', spot: '海关屋顶步道' },
  'larkhaven:m_teahouse:48:0': { name: '露台茶馆', spot: '茶馆屋顶露台' },
  'larkhaven:k_shot:56:0': { name: '铅弹塔', spot: '吊运平台' },
  'larkhaven:l_narrow_c:59:0': { name: '搬运工平台', spot: '搬运工平台' },
  'larkhaven:l_narrow_f:65:0': { name: '鸦巢楼', spot: '高处瞭望台' },
  'larkhaven:l_narrow_i:69:0': { name: '公证人楼梯塔', spot: '公证人的铅皮屋顶' },
  'larkhaven:k_dryingtower:74:0': { name: '染坊晾布塔', spot: '迎风平台' },
  'larkhaven:c_towerhouse_a:80:0': { name: '守卫长塔宅', spot: '守卫长露台' },
  'larkhaven:c_dovecote:84:0': { name: '鸽舍', spot: '灯笼步道' },
  'larkhaven:l_turret_a:86:0': { name: '瞭望楼', spot: '瞭望台' },
  'larkhaven:c_oldkeep:87:0': { name: '旧堡旅舍', spot: '旅舍游廊' },
  'larkhaven:c_towerhouse_b:88:0': { name: '公证人塔宅', spot: '角楼回廊' },
  'larkhaven:c_cistern:89:0': { name: '蓄水塔', spot: '蓄水塔顶' },
  'larkhaven:c_towerhouse_c:91:0': { name: '引航员塔宅', spot: '高处瞭望台' },
  'larkhaven:c_library:92:0': { name: '学者图书馆', spot: '图书馆阳台' },
  'larkhaven:l_turret_b:93:0': { name: '灯屋', spot: '灯屋步道' },
  'larkhaven:h_light:132:0': { name: '港口灯塔', spot: '港口灯塔' },
  'cairnwick:v_signal:0:0': { name: '石冢村信号塔', spot: '信号塔回廊' },
  'cairnwick:v_lookout:1:0': { name: '观鲸瞭望台', spot: '观鲸平台' },
  'cairnwick:v_windpump:2:0': { name: '石冢村风力水泵', spot: '水泵平台' },
  'cairnwick:v_inn:5:0': { name: '最后一盏灯旅店', spot: '屋顶回廊' },
  'cairnwick:v_weather:6:0': { name: '气象屋', spot: '屋顶步道' },
  'fields:f_oast:45:0': { name: '双风帽烘房', spot: '装货平台' },
  'fields:f_dovecote:84:0': { name: '皮平鸽舍', spot: '鸽舍落脚台' },
  'fields:f_windmill:110:0': { name: '白浪风磨坊', spot: '磨坊平台' },
  'fields:f_beacon:162:0': { name: '哈罗烽火台', spot: '烽火台顶' },
  'fields:f_shrine:168:0': { name: '烛桩祭坛', spot: '墙顶' },
  'fields:f_stilt_b:180:0': { name: '鹭栖台', spot: '高处瞭望台' },
  thrift: { name: '海石竹栖台' },
  heron: { name: '苍鹭阶' },
  kestrel: { name: '红隼之冠' },
};

const places = {
  blossom_sister: { name: '花之姊妹岩', hint: '页岩海岸以北的姊妹岩中，有一座四季都披着粉色。' },
  farewell_bridge: { name: '辞别桥', hint: '河水跃下瀑布之前，水面上方悬着一抹紫色。' },
  shipless_mast: { name: '无船桅杆', hint: '灯岬的山脊上，一根桅杆仍挂着船旗，底下却没有船。' },
  marigold_wreck: { name: '万寿菊号残骸', hint: '很久以前，一艘蓝色小船搁浅在长滩，从那以后便一直开着花。' },
  clock_meadow: { name: '时钟草甸', hint: '西盆地的蒲公英长得比骑手还高，却依然报着时。' },
  open_hand: { name: '摊开的石掌', hint: '西侧的断崖上，一只石手仍向大海摊开。' },
  wish_pine: { name: '千愿松', hint: '山的西肩高处，有什么在风里飘动，却不是叶子。' },
  kettle_pools: { name: '壶泉', hint: '东边山麓的一处青翠褶谷里，温暖的碧水沿山坡叠成一级级水池。' },
  starfall: { name: '坠星地', hint: '很久以前，有东西坠入东北的草甸，落地前还从断崖上啃去了一块。' },
  conch_garden: { name: '海螺花园', hint: '最小的岛藏着最大的贝壳，还有人在壳边种起了花。' },
  lantern_roots: { name: '灯树之根', hint: '有棵树涉进了潟湖，便再也没有回来。至今仍有人为它点灯。' },
  whalebone_arbour: { name: '鲸骨花棚', hint: '东南的长长海滩上歇着一位远行者。它曾歌唱的地方，如今长着海石竹。' },
};

const treasures = {
  unspilled_cup: { name: '不洒的茶杯', lore: '任凭狂风在花之姊妹岩周围呼啸，杯里的茶也从未泛起一丝涟漪。' },
  rain_thimble: { name: '初雨顶针', lore: '岛上落下的第一场雨至今还盛满这枚顶针。从那时起，雨水便一心想流进大海。' },
  gale_whistle: { name: '唤风哨', lore: '吹一声，风便记住你的名字。再吹一声，它就会来找你。' },
  tide_knot: { name: '七潮结', lore: '有人想留住大海，便把七道潮汐系进这段绳子。至今没人敢解开它。' },
  lost_hour: { name: '溜走的一小时', lore: '一只黄铜沙漏，沙粒极慢极慢地往上流。从来没人见它流完。' },
  storm_marble: { name: '风暴弹珠', lore: '玻璃弹珠里藏着一场指甲盖大的雷暴。巨人输了比赛，却留下了奖品。' },
  windwrights_bell: { name: '造风匠的铜铃', lore: '小铜铃被拇指磨得溜光，里头没有铃舌。每逢风在夜里变了主意，松树照样把它摇响。' },
  ember_egg: { name: '余烬蛋', lore: '一块从未凉过的河卵石。牧人们把它揣在衣兜里熬过了七个冬天，还常争论该轮到谁。' },
  sky_splinter: { name: '天穹碎片', lore: '坠在这里的那颗星留下的一片碎屑。贴近耳边，仍能听见它坠落时哼的那个音。' },
  moon_pearl: { name: '月光珍珠', lore: '一粒沙恰好被满月照过。百年潮起潮落，终于在它外面养出了一颗珍珠。' },
  ferrylight: { name: '渡船灯', lore: '镇子尚未建起时，这盏灯就已随渡船往来。自那以来，它只点过一次。' },
  song_bone: { name: '歌骨', lore: '鲸的耳骨，被潮水磨得光滑。风平浪静的黄昏，它会把听过的歌一点一点唱回来。' },
};

function lookup(entries, key, language) {
  return language?.startsWith('zh') && Object.hasOwn(entries, key) ? entries[key] : undefined;
}

export function regionName(name, language) {
  return lookup(regions, name, language) ?? name;
}

export function padName(pad, language) {
  return lookup(pads, pad.id, language)?.name ?? pad.name;
}

export function padSpot(pad, language) {
  return lookup(pads, pad.id, language)?.spot ?? pad.spot;
}

export function placeName(place, language) {
  return lookup(places, place.id, language)?.name ?? place.def.name;
}

export function placeHint(place, language) {
  return lookup(places, place.id, language)?.hint ?? place.def.hint;
}

export function treasureName(treasure, language) {
  return lookup(treasures, treasure.id, language)?.name ?? treasure.def.name;
}

export function treasureLore(treasure, language) {
  return lookup(treasures, treasure.id, language)?.lore ?? treasure.def.lore;
}
