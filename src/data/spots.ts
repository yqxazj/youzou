import type { Spot } from '../types'

export const SPOTS: Spot[] = [
  {
    id: 'bj-gugong',
    name: '故宫博物院',
    city: '北京',
    summary: '明清两代皇宫，世界文化遗产，中国古代宫廷建筑之精华。',
    history:
      '故宫始建于明永乐四年（1406），建成于永乐十八年（1420），为明清两朝二十四位皇帝居住与理政之所。1925 年成立故宫博物院，馆藏文物逾百万件，建筑本身即是宏大的木构艺术杰作。游览建议预留半日以上，沿中轴线参观太和殿、中和殿、保和殿，再视体力游览东西六宫与珍宝馆。',
    tags: ['culture', 'photo', 'family'],
    viral: true,
    visitMinutes: 240,
    ticketYuan: 60,
    lat: 39.916345,
    lng: 116.397155,
    coverGradient: 'linear-gradient(135deg,#1a1a2e,#16213e,#0f3460)',
  },
  {
    id: 'bj-tiantan',
    name: '天坛公园',
    city: '北京',
    summary: '祭天建筑群，回音壁与祈年殿极具辨识度。',
    history:
      '天坛始建于明永乐十八年，是明清皇帝祭天祈谷的场所。祈年殿为三重檐圆形攒尖顶，象征「天圆地方」。圜丘坛、回音壁等声学现象体现了古代营造智慧。园内古柏参天，适合与故宫同日安排时作为下午相对轻松的步行补充。',
    tags: ['culture', 'nature', 'family'],
    viral: true,
    visitMinutes: 120,
    ticketYuan: 34,
    lat: 39.881913,
    lng: 116.406588,
    coverGradient: 'linear-gradient(135deg,#2d3436,#636e72,#b2bec3)',
  },
  {
    id: 'bj-tiananmen',
    name: '天安门广场',
    city: '北京',
    summary: '国家礼仪地标，人民英雄纪念碑与天安门城楼轴线景观集中。',
    history:
      '天安门广场位于北京中轴线核心区域，现有格局形成于20世纪中叶，是国家重大庆典与纪念活动的重要场所。周边串联天安门城楼、国家博物馆、人民大会堂与前门历史街区，适合与故宫安排为同日步行参观。建议避开节假日高峰并预留安检时间。',
    tags: ['culture', 'photo', 'family'],
    viral: true,
    visitMinutes: 90,
    ticketYuan: 0,
    lat: 39.90318,
    lng: 116.39752,
    coverGradient: 'linear-gradient(135deg,#7f1d1d,#b91c1c,#f97316)',
  },
  {
    id: 'bj-yhy',
    name: '颐和园',
    city: '北京',
    summary: '皇家园林博物馆，昆明湖与万寿山相映成趣。',
    history:
      '颐和园前身为清漪园，咸丰十年遭毁，光绪十四年重建并改名颐和园，为慈禧太后消夏理政之所。万寿山佛香阁、长廊728间彩绘、十七孔桥皆为经典景观。园区面积较大，体力一般者可选择北宫门进、乘船横渡昆明湖以减少步行。',
    tags: ['culture', 'nature', 'photo', 'family'],
    viral: true,
    visitMinutes: 180,
    ticketYuan: 30,
    lat: 39.999982,
    lng: 116.27554,
    coverGradient: 'linear-gradient(135deg,#0984e3,#74b9ff,#dfe6e9)',
  },
  {
    id: 'sh-thebund',
    name: '外滩',
    city: '上海',
    summary: '万国建筑博览与陆家嘴天际线的经典对望。',
    history:
      '外滩北起外白渡桥，南至十六铺，全长约1.5公里，集中了哥特式、罗马式、巴洛克式等风格的历史建筑，见证上海开埠以来金融中心地位。对岸陆家嘴的东方明珠、上海中心等超高层构成现代天际线。黄昏至夜间灯光渐起，是摄影与城市漫步的黄金时段。',
    tags: ['photo', 'nightlife', 'culture'],
    viral: true,
    visitMinutes: 90,
    ticketYuan: 0,
    lat: 31.239668,
    lng: 121.490735,
    coverGradient: 'linear-gradient(135deg,#2d3436,#00cec9,#fdcb6e)',
  },
  {
    id: 'sh-yuyuan',
    name: '豫园',
    city: '上海',
    summary: '明代私家园林，城隍庙商圈美食云集。',
    history:
      '豫园始建于明嘉靖年间，为潘允端为父母颐养所筑，取「豫悦老亲」之意。园内亭台楼阁、假山池塘布局精巧，为江南古典园林代表。园外城隍庙商圈汇聚小笼包、生煎、本帮菜等沪上风味，适合安排半日「园林+美食」组合。',
    tags: ['culture', 'food', 'photo'],
    viral: true,
    visitMinutes: 120,
    ticketYuan: 40,
    lat: 31.226833,
    lng: 121.491694,
    coverGradient: 'linear-gradient(135deg,#d63031,#fab1a0,#ffeaa7)',
  },
  {
    id: 'hz-westlake',
    name: '杭州西湖',
    city: '杭州',
    summary: '世界文化遗产，苏堤春晓、断桥残雪等十景闻名。',
    history:
      '西湖文化景观2011年列入世界遗产名录，融合自然山水与人文史迹。白居易、苏轼等历代疏浚修筑留下白堤、苏堤。环湖免费，雷峰塔、三潭印月等景点单独售票。建议骑行或观光车结合步行，雨天雾西湖亦别具韵味。',
    tags: ['nature', 'culture', 'photo', 'family'],
    viral: true,
    visitMinutes: 240,
    ticketYuan: 0,
    lat: 30.248106,
    lng: 120.145434,
    coverGradient: 'linear-gradient(135deg,#00b894,#55efc4,#dfe6e9)',
  },
  {
    id: 'hz-lingyin',
    name: '灵隐寺飞来峰',
    city: '杭州',
    summary: '江南禅宗名刹，石窟造像与古刹清幽并存。',
    history:
      '灵隐寺始建于东晋咸和元年，慧理和尚以为「仙灵所隐」而名。飞来峰石窟为宋元时期重要造像群。进灵隐需先购飞来峰门票，再购香花券入寺。清晨入山游客较少，与西湖可同日「上午灵隐、下午西湖」以错开人流。',
    tags: ['culture', 'nature'],
    viral: false,
    visitMinutes: 150,
    ticketYuan: 75,
    lat: 30.240878,
    lng: 120.101306,
    coverGradient: 'linear-gradient(135deg,#2d3436,#636e72,#b2bec3)',
  },
  {
    id: 'cd-jinli',
    name: '锦里古街',
    city: '成都',
    summary: '西蜀第一街，夜景与川味小吃人气高。',
    history:
      '锦里紧邻武侯祠，传说中为西蜀历史上最古老、最具商业气息的街道之一，2004年改建为仿古商业街。虽商业化程度高，但集中体验钵钵鸡、三大炮、糖油果子等小吃仍具吸引力，适合晚间短停与拍照。',
    tags: ['food', 'photo', 'nightlife'],
    viral: true,
    visitMinutes: 90,
    ticketYuan: 0,
    lat: 30.645,
    lng: 104.048,
    coverGradient: 'linear-gradient(135deg,#e17055,#fab1a0,#fdcb6e)',
  },
  {
    id: 'cd-panda',
    name: '成都大熊猫繁育研究基地',
    city: '成都',
    summary: '近距离观察国宝，建议上午入园。',
    history:
      '基地建于1987年，以迁地保护大熊猫为主，兼科研繁育与公众教育。大熊猫上午进食活动较活跃，午后多休息，建议尽早抵达。园区坡道与观光车结合，带老人小孩可买车票节省体力。',
    tags: ['nature', 'family', 'photo'],
    viral: true,
    visitMinutes: 180,
    ticketYuan: 55,
    lat: 30.7339,
    lng: 104.1464,
    coverGradient: 'linear-gradient(135deg,#00b894,#dfe6e9,#636e72)',
  },
]

export function findSpotsByQuery(q: string): Spot[] {
  const s = q.trim().toLowerCase()
  if (!s) return []
  return SPOTS.filter(
    (spot) =>
      spot.name.toLowerCase().includes(s) ||
      spot.city.toLowerCase().includes(s) ||
      spot.summary.includes(q.trim()) ||
      spot.tags.some((t) => t.includes(s)),
  )
}

export function resolveSpotIds(
  lines: string[],
  mustVisitIds: string[],
): Spot[] {
  const byId = new Map(SPOTS.map((x) => [x.id, x]))
  const out: Spot[] = []
  const seen = new Set<string>()

  for (const id of mustVisitIds) {
    const sp = byId.get(id)
    if (sp && !seen.has(sp.id)) {
      out.push(sp)
      seen.add(sp.id)
    }
  }

  for (const line of lines) {
    const hits = findSpotsByQuery(line)
    for (const h of hits) {
      if (!seen.has(h.id)) {
        out.push(h)
        seen.add(h.id)
      }
    }
  }

  return out
}
