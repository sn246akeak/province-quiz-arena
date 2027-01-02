// Province, asset key, original character, signature move, motion family, effect colour.
const roster = [
  ['北京', 'bj', '糖葫芦', '糖衣三连拳', 'punch', '#ff483a'],
  ['天津', 'tj', '大麻花', '哏儿旋风', 'spin', '#ffab23'],
  ['河北', 'he', '赵州桥', '长虹架桥', 'wave', '#68b6f1'],
  ['山西', 'sx', '陈醋坛', '醋意翻腾', 'wave', '#b86140'],
  ['内蒙古', 'nm', '卷角羊', '弹力羊毛球', 'bounce', '#ffe67c'],
  ['辽宁', 'ln', '月牙蒸饺', '月牙翻身踢', 'kick', '#5aaaff'],
  ['吉林', 'jl', '人参娃', '参须扫堂腿', 'kick', '#82cc7d'],
  ['黑龙江', 'hl', '冰甲冻梨', '冰壳冲撞', 'rush', '#62e4ff'],
  ['上海', 'sh', '生煎包', '焦底铁山靠', 'rush', '#f59e36'],
  ['江苏', 'js', '大闸蟹', '横行双钳', 'punch', '#46c3ac'],
  ['浙江', 'zj', '龙井茶芽', '茶叶飞旋', 'spin', '#87d638'],
  ['安徽', 'ah', '迎客松', '迎客长拳', 'punch', '#24ac70'],
  ['福建', 'fj', '圆土楼', '围楼滚击', 'spin', '#f49934'],
  ['江西', 'jx', '青花瓷', '青花一笔', 'wave', '#4b9fff'],
  ['山东', 'sd', '章丘大葱', '一葱到底', 'rush', '#76d541'],
  ['河南', 'ha', '牡丹', '花开一拳', 'bloom', '#ff77ae'],
  ['湖北', 'hb', '热干面', '甩面长鞭', 'wave', '#ffbc24'],
  ['湖南', 'hn', '红辣椒', '微辣一拳', 'punch', '#ff491f'],
  ['广东', 'gd', '醒狮', '采青飞扑', 'leap', '#ff4c37'],
  ['广西', 'gx', '砂糖橘', '爆汁橘拳', 'punch', '#ff9a12'],
  ['海南', 'hi', '椰青', '椰风破浪', 'wave', '#51e0ae'],
  ['重庆', 'cq', '九宫格火锅', '九格沸腾', 'wave', '#ff6828'],
  ['四川', 'sc', '变脸熊猫', '变脸摆拳', 'punch', '#ffd23c'],
  ['贵州', 'gz', '折耳根', '村超凌空抽射', 'kick', '#93e357'],
  ['云南', 'yn', '牛肝菌', '菌伞弹跳', 'bounce', '#e49a55'],
  ['西藏', 'xz', '牦牛', '雪线冲锋', 'rush', '#d5915e'],
  ['陕西', 'sn', '小秦俑', '秦俑踏阵', 'punch', '#e48655'],
  ['甘肃', 'gs', '铜奔马', '飞燕踏空', 'kick', '#2fd8a9'],
  ['青海', 'qh', '盐晶', '天空之镜', 'wave', '#89deff'],
  ['宁夏', 'nx', '枸杞', '开盖冲拳', 'leap', '#f36032'],
  ['新疆', 'xj', '哈密瓜', '滚瓜冲刺', 'spin', '#bfd849'],
  ['台湾', 'tw', '珍珠奶茶', '珍珠弹射', 'wave', '#a5683f'],
  ['香港', 'hk', '叮叮车', '叮叮快线', 'rush', '#22bc96'],
  ['澳门', 'mo', '葡挞', '酥皮飞碟', 'spin', '#f8b925'],
]

export const provinces = roster.map(([province]) => province)
export const fighters = Object.fromEntries(
  roster.map(([province, id, name, move, motion, color]) => [
    province, { province, id, name, move, motion, color },
  ]),
)
export const rules = Object.freeze({ hp: 100, hit: 25, rounds: 5, seconds: 12 })
