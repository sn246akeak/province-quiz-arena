// Each line break is part of the poster composition. These are playful game lines,
// mixing dialect, user suggestions and wordplay on each fighter's local reference.
// Fields: text, accent for lettering, deep, mid, flare and contrasting spark.
export const finishers = {
  北京: ['地地地', '道道道', '#ffb817', '#260947', '#ec123a', '#ffa021', '#4affff'],
  天津: ['介奏是', '实力！', '#ffb832', '#130955', '#3955ed', '#18d7ed', '#ff51ac'],
  河北: ['这么近，', '那么快！', '#36f1ff', '#141055', '#5e27d9', '#ff3d96', '#ffe51c'],
  山西: ['这波，', '醋不及防！', '#ffc833', '#31092b', '#cf2229', '#ff840f', '#49fff4'],
  内蒙古: ['咩有', '对手！', '#ffdb21', '#0f1758', '#00806e', '#23de7a', '#ff5940'],
  辽宁: ['我是废废', '已废废', '#50f8ff', '#20094b', '#6435ea', '#ff3889', '#fff247'],
  吉林: ['人参', '赢家！', '#d9ff24', '#0a193d', '#008c84', '#52d656', '#fb51bd'],
  黑龙江: ['尔滨', '冻真格了！', '#36faff', '#0d0b46', '#1846cf', '#12dafa', '#ff5159'],
  上海: ['册那', '超人！', '#ff80d1', '#1a084f', '#a60cd5', '#ff426a', '#4efffa'],
  江苏: ['散装江苏', '合体！', '#ffdc23', '#0d1252', '#1364df', '#18d6ce', '#ff4372'],
  浙江: ['浙么快，', '还包邮！', '#b9ff35', '#031f48', '#0a8286', '#41df80', '#ff578f'],
  安徽: ['迎客，', '不送分！', '#ffde3c', '#0b1a41', '#00789a', '#00ce8e', '#ffc635'],
  福建: ['有福气，', '有手速！', '#ffd63c', '#2e0a42', '#d51948', '#fe832a', '#3cffe7'],
  江西: ['赣得', '漂亮！', '#61f7ff', '#0c114b', '#2256ca', '#23aeff', '#ffc526'],
  山东: ['拿下了，', '这不就！', '#caff31', '#09164d', '#077879', '#66d820', '#ff4c3d'],
  河南: ['中不中，', '中不中', '#ffce27', '#300952', '#d90c61', '#ff6425', '#35fff3'],
  湖北: ['先赢一把，', '再过早！', '#ffdc33', '#31134d', '#e23736', '#ff9216', '#68fff6'],
  湖南: ['这才', '微辣！', '#ffdf25', '#300631', '#d10036', '#ff5029', '#62ff69'],
  广东: ['搞掂，', '饮茶先！', '#ffd025', '#300b55', '#ea1239', '#ff7317', '#29ffcc'],
  广西: ['靓仔，', '嗦粉去！', '#ffdc1b', '#101056', '#8134d3', '#ff5251', '#52ffde'],
  海南: ['椰！', '拿下咯！', '#fcff38', '#071455', '#0960dc', '#17dad6', '#ff5e56'],
  重庆: ['要得，', '火锅走起！', '#ffd834', '#28073c', '#bd0844', '#ff5512', '#00ffeb'],
  四川: ['巴适', '得板！', '#ffe130', '#180938', '#7132c7', '#ff284e', '#71ffcc'],
  贵州: ['村超', '世界波！', '#d6ff2a', '#0c1c45', '#06747a', '#24d783', '#ff5549'],
  云南: ['菌子熟了，', '我也赢了！', '#ff92ea', '#25084e', '#6516dd', '#fa30a3', '#dfff42'],
  西藏: ['扎西', '德勒！', '#ffca18', '#12114c', '#2851d8', '#14cde9', '#ff5142'],
  陕西: ['美得很，', '嘹咋咧！', '#ffce3a', '#280742', '#b53149', '#ff6a21', '#3effee'],
  甘肃: ['来碗牛大，', '加肉！', '#50fff3', '#0d1750', '#1261a9', '#08b7af', '#ffcd37'],
  青海: ['盐值', '爆表！', '#49f0ff', '#170644', '#4229dc', '#13caf0', '#ff598c'],
  宁夏: ['保温杯里', '泡枸杞！', '#ffe342', '#220c4d', '#ae064f', '#fe3249', '#3bf4eb'],
  新疆: ['攒劲', '得很！', '#dfff40', '#170e51', '#055399', '#12bc87', '#ff6c52'],
  台湾: ['这杯', '全糖啦！', '#ffca44', '#230b52', '#a422ba', '#ff5281', '#32ffeb'],
  香港: ['叮叮，', '搞掂晒！', '#50ffe2', '#1d074b', '#4c20c6', '#eb2597', '#ffdf2f'],
  澳门: ['葡挞', '要趁热！', '#ffde1c', '#31114b', '#c13254', '#ff8f33', '#52fff4'],
}

export const finishDuration = 2750
export function victory(receipt) {
  if (!receipt || receipt.ruleset !== 'hp' || !receipt.outcome || receipt.forfeit) return null
  const won = receipt.outcome === 1
  const winner = won ? receipt.home : receipt.away
  const loser = won ? receipt.away : receipt.home
  return {
    winner,
    loser,
    won,
    ko: Math.min(receipt.score, receipt.other) === 0,
    line: finishers[winner].slice(0, 2).join(''),
  }
}
