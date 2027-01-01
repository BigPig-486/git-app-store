'use strict';

/**
 * 非 GitHub 应用数据：
 *  - STORE_APPS：主流手机应用商店里的应用（品牌色 + Simple Icons 图标 + 官方 APK 直链页）
 *  - customApps：本项目自制的应用（Git App-Store 自己）
 * 下载策略：直接解析官方页面 / 应用宝详情页里的 .apk 直链（不经应用商店），解析不到再给官网下载页。
 */
const RAW_STORE = [
  { name: '微信', developer: '腾讯', packageName: 'com.tencent.mm', category: '社交', color: '#07C160', slug: 'wechat',
    apkPages: ['https://weixin.qq.com/'], description: '聊天、支付、小程序与视频号，国民级即时通讯工具。', version: '8.0.x' },
  { name: '支付宝', developer: '蚂蚁集团', packageName: 'com.eg.android.AlipayGphone', category: '生活', color: '#1677FF', slug: 'alipay',
    apkPages: ['https://mobile.alipay.com/'], description: '支付、出行、政务与生活缴费一站式服务。', version: '10.x' },
  { name: '抖音', developer: '字节跳动', packageName: 'com.ss.android.ugc.aweme', category: '影音', color: '#161823', slug: 'tiktok',
    apkPages: ['https://www.douyin.com/download'], description: '短视频与直播社区，记录美好生活。', version: '30.x' },
  { name: 'QQ', developer: '腾讯', packageName: 'com.tencent.mobileqq', category: '社交', color: '#12B7F5', slug: 'tencentqq',
    apkPages: ['https://im.qq.com/download/'], description: '年轻人的社交平台，群聊、文件传输与频道。', version: '9.x' },
  { name: '网易云音乐', developer: '网易', packageName: 'com.netease.cloudmusic', category: '影音', color: '#D33A31', slug: 'neteasecloudmusic',
    apkPages: ['https://music.163.com/'], description: '音乐社区，歌单推荐与乐评文化。', version: '9.x' },
  { name: '哔哩哔哩', developer: '哔哩哔哩', packageName: 'tv.danmaku.bili', category: '影音', color: '#FB7299', slug: 'bilibili',
    apkPages: ['https://app.bilibili.com/'], description: '年轻人文化社区，番剧、知识与 UP 主内容。', version: '7.x' },
  { name: '高德地图', developer: '高德', packageName: 'com.autonavi.minimap', category: '出行', color: '#00A0EA', slug: '',
    apkPages: ['https://mobile.amap.com/'], description: '导航、实时路况与打车一体化出行服务。', version: '13.x' },
  { name: '钉钉', developer: '阿里巴巴', packageName: 'com.alibaba.android.rimet', category: '办公', color: '#0089FF', slug: '',
    apkPages: ['https://www.dingtalk.com/download'], description: '企业协同办公平台，考勤、审批与会议。', version: '7.x' },
  { name: '小红书', developer: '小红书', packageName: 'com.xingin.xhs', category: '社区', color: '#FF2442', slug: 'xiaohongshu',
    apkPages: ['https://www.xiaohongshu.com/'], description: '生活方式社区，笔记与好物分享。', version: '8.x' },
  { name: '淘宝', developer: '阿里巴巴', packageName: 'com.taobao.taobao', category: '购物', color: '#FF5000', slug: 'taobao',
    apkPages: ['https://www.taobao.com/'], description: '综合电商平台，直播与店铺购物。', version: '10.x' },
  { name: '京东', developer: '京东', packageName: 'com.jingdong.app.mall', category: '购物', color: '#E1251B', slug: 'jingdong',
    apkPages: ['https://app.jd.com/'], description: '自营物流与全品类零售，次日达。', version: '13.x' },
  { name: '拼多多', developer: '拼多多', packageName: 'com.xunmeng.pinduoduo', category: '购物', color: '#E02E24', slug: 'pinduoduo',
    apkPages: ['https://www.pinduoduo.com/'], description: '拼团购物，百亿补贴与农产品上行。', version: '6.x' },
  { name: '美团', developer: '美团', packageName: 'com.sankuai.meituan', category: '生活', color: '#FFD100', slug: 'meituan',
    apkPages: ['https://www.meituan.com/'], description: '外卖、到店、酒店与买菜的一站式生活服务。', version: '12.x' },
  { name: '大众点评', developer: '美团', packageName: 'com.dianping.v1', category: '生活', color: '#FF6633', slug: '',
    apkPages: ['https://www.dianping.com/'], description: '本地生活指南，评价、团购与排队。', version: '11.x' },
  { name: '快手', developer: '快手', packageName: 'com.smile.gifmaker', category: '影音', color: '#FF4906', slug: 'kuaishou',
    apkPages: ['https://www.kuaishou.com/'], description: '短视频与直播，老铁文化。', version: '12.x' },
  { name: '微博', developer: '新浪', packageName: 'com.sina.weibo', category: '社交', color: '#E6162D', slug: 'sinaweibo',
    apkPages: ['https://weibo.com/'], description: '公共话题与热点讨论的社交媒体。', version: '14.x' },
  { name: '知乎', developer: '知乎', packageName: 'com.zhihu.android', category: '社区', color: '#0084FF', slug: 'zhihu',
    apkPages: ['https://www.zhihu.com/app'], description: '问答社区，专业知识与经验分享。', version: '10.x' },
  { name: '百度地图', developer: '百度', packageName: 'com.baidu.BaiduMap', category: '出行', color: '#3385FF', slug: 'baidu',
    apkPages: ['https://map.baidu.com/'], description: '地图导航、实时公交与室内图。', version: '20.x' },
  { name: '腾讯视频', developer: '腾讯', packageName: 'com.tencent.qqlive', category: '影音', color: '#00A4FF', slug: 'tencentqq',
    apkPages: ['https://v.qq.com/'], description: '影视剧、综艺与动漫在线观看。', version: '9.x' },
  { name: '爱奇艺', developer: '爱奇艺', packageName: 'com.qiyi.video', category: '影音', color: '#00BE06', slug: 'iqiyi',
    apkPages: ['https://www.iqiyi.com/'], description: '长视频平台，剧集、电影与综艺。', version: '14.x' },
  { name: '优酷', developer: '阿里巴巴', packageName: 'com.youku.phone', category: '影音', color: '#FF3C00', slug: 'youku',
    apkPages: ['https://www.youku.com/'], description: '长视频与自制剧集，会员内容。', version: '11.x' },
  { name: '剪映', developer: '字节跳动', packageName: 'com.lemon.lv', category: '工具', color: '#0B0B0B', slug: 'capcut',
    apkPages: ['https://www.capcut.cn/'], description: '手机视频剪辑，模板、字幕与调色。', version: '12.x' },
  { name: '番茄小说', developer: '字节跳动', packageName: 'com.dragon.read', category: '阅读', color: '#FF6B35', slug: '',
    apkPages: ['https://fanqienovel.com/'], description: '免费小说阅读，海量书库与听书。', version: '6.x' },
  { name: '微信读书', developer: '腾讯', packageName: 'com.tencent.weread', category: '阅读', color: '#2F6BFF', slug: '',
    apkPages: ['https://weread.qq.com/'], description: '社交化阅读，电子书与想法笔记。', version: '4.x' },
  { name: '喜马拉雅', developer: '喜马拉雅', packageName: 'com.ximalaya.ting.android', category: '影音', color: '#F86442', slug: '',
    apkPages: ['https://www.ximalaya.com/'], description: '音频分享平台，播客、有声书与广播。', version: '9.x' },
  { name: '铁路12306', developer: '中国铁路', packageName: 'com.MobileTicket', category: '出行', color: '#1B4F9C', slug: '',
    apkPages: ['https://www.12306.cn/'], description: '火车票查询、购票与改签退票。', version: '5.x' },
  { name: '滴滴出行', developer: '滴滴', packageName: 'com.sdu.didi.psnger', category: '出行', color: '#FF7D17', slug: 'didi',
    apkPages: ['https://www.didiglobal.com/'], description: '网约车、快车与专车出行。', version: '6.x' },
  { name: '哈啰', developer: '哈啰出行', packageName: 'com.hellobike.helper', category: '出行', color: '#0DA5F5', slug: '',
    apkPages: ['https://www.hellobike.com/'], description: '共享单车、助力车与打车。', version: '14.x' },
  { name: '云闪付', developer: '中国银联', packageName: 'com.unionpay', category: '生活', color: '#E60012', slug: 'unionpay',
    apkPages: ['https://cn.unionpay.com/'], description: '银联移动支付与银行卡管理。', version: '9.x' },
  { name: '中国移动', developer: '中国移动', packageName: 'com.greenpoint.android.mc10086.activity', category: '生活', color: '#0A5CB8', slug: '',
    apkPages: ['https://www.10086.cn/'], description: '话费流量查询、套餐办理与在线客服。', version: '10.x' },
  { name: '闲鱼', developer: '阿里巴巴', packageName: 'com.taobao.idlefish', category: '购物', color: '#FFE60F', slug: '',
    apkPages: ['https://www.goofish.com/'], description: '二手闲置交易社区。', version: '7.x' },
  { name: '企业微信', developer: '腾讯', packageName: 'com.tencent.wework', category: '办公', color: '#3370FF', slug: 'wechat',
    apkPages: ['https://work.weixin.qq.com/'], description: '企业内部沟通与客户联系工具。', version: '4.x' },
  { name: 'QQ邮箱', developer: '腾讯', packageName: 'com.tencent.androidqqmail', category: '办公', color: '#1E6FFF', slug: '',
    apkPages: ['https://mail.qq.com/'], description: '邮件收发、文件中转与日程。', version: '7.x' },
  { name: 'WPS Office', developer: '金山办公', packageName: 'cn.wps.moffice_eng', category: '办公', color: '#FF6600', slug: 'wps',
    apkPages: ['https://www.wps.cn/'], description: '文档、表格、演示三合一办公套件。', version: '14.x' },
  { name: '夸克', developer: '阿里巴巴', packageName: 'com.quark.browser', category: '工具', color: '#1E90FF', slug: '',
    apkPages: ['https://quark.cn/'], description: '轻量浏览器，网盘、扫描与 AI 搜索。', version: '7.x' },
  { name: '百度', developer: '百度', packageName: 'com.baidu.searchbox', category: '工具', color: '#2932E1', slug: 'baidu',
    apkPages: ['https://www.baidu.com/'], description: '搜索、资讯与智能小程序。', version: '13.x' },
  { name: 'Keep', developer: 'Keep', packageName: 'com.gotokeep.keep', category: '健康', color: '#00D1B2', slug: 'keep',
    apkPages: ['https://www.keep.com/'], description: '健身课程、跑步记录与饮食管理。', version: '8.x' },
  { name: '饿了么', developer: '阿里巴巴', packageName: 'me.ele', category: '生活', color: '#0097FF', slug: 'eleme',
    apkPages: ['https://www.ele.me/'], description: '外卖点餐与生鲜配送。', version: '11.x' },
  { name: '携程旅行', developer: '携程', packageName: 'ctrip.android.view', category: '出行', color: '#2E5BFF', slug: 'tripdotcom',
    apkPages: ['https://www.ctrip.com/'], description: '机票、酒店、火车票与度假预订。', version: '8.x' },
  { name: '芒果TV', developer: '芒果超媒', packageName: 'com.hunantv.imgo.activity', category: '影音', color: '#FF6B00', slug: '',
    apkPages: ['https://www.mgtv.com/'], description: '综艺与剧集视频平台。', version: '8.x' },
  { name: '咪咕视频', developer: '中国移动', packageName: 'com.cmcc.cmvideo', category: '影音', color: '#E4002B', slug: '',
    apkPages: ['https://www.miguvideo.com/'], description: '体育赛事直播与影视点播。', version: '6.x' },
  { name: '京东金融', developer: '京东', packageName: 'com.jd.jrapp', category: '生活', color: '#E1251B', slug: '',
    apkPages: ['https://jr.jd.com/'], description: '理财、白条与支付服务。', version: '6.x' },
  { name: '网易新闻', developer: '网易', packageName: 'com.netease.newsreader.activity', category: '资讯', color: '#E60012', slug: '',
    apkPages: ['https://news.163.com/'], description: '新闻资讯与跟贴文化。', version: '9.x' },
  { name: '搜狐视频', developer: '搜狐', packageName: 'com.sohu.sohuvideo', category: '影音', color: '#FF5C00', slug: '',
    apkPages: ['https://tv.sohu.com/'], description: '影视剧与美剧专区。', version: '6.x' }
];

const STORE_APPS = RAW_STORE.map((a, i) => Object.assign({
  id: 'store:' + a.packageName, type: 'store', icon: '', sourceUrl: '', featured: i < 4,
  shots: [], size: 0, license: '专有软件（非开源）', platform: ['android', 'ios'], adult: false
}, a, {
  /* 真实官方图标：服务端从应用宝取并缓存；取不到时客户端回落到品牌色首字 */
  icon: '/api/store/icon?id=' + encodeURIComponent('store:' + a.packageName),
  downloadUrl: '/api/store/apk?id=' + encodeURIComponent('store:' + a.packageName),
  storeUrl: (a.apkPages && a.apkPages[0]) || '',
  /* 版本解析兜底页：应用宝详情页结构稳定，能取到 version_name / apk 直链 */
  versionPages: (a.apkPages || []).concat(['https://sj.qq.com/appdetail/' + a.packageName])
}));

function customApps(base) {
  return [
    {
      id: 'custom:git-app-store-android', type: 'custom', name: 'Git App-Store', developer: 'Git App-Store 团队',
      description: '本商店的安卓客户端：浏览 GitHub 开源应用、检测更新、评分评论、内置浏览器查看开源地址，支持图片与视频评论。',
      category: '工具', color: '#7A5900', platform: ['android'], version: '1.4.1', packageName: 'com.gitappstore.nativeapp',
      downloadUrl: '/downloads/GitAppStore-1.4.1.apk', size: 11158900, featured: true, license: 'Apache-2.0',
      icon: '/icon.svg', shots: ['/shots/mobile-home.png', '/shots/mobile-detail.png', '/shots/mobile-settings.png'],
      sourceUrl: 'https://github.com/BigPig-486/git-app-store',
      changelog: '1.4.1：修「点下载下不动 / 下下来装不上」。应用宝的下载 CDN 现在会先回一段 988 字节的 JS 挑战页，旧版把它当安装包存了，安装必然报解析失败；新版用不上屏的 WebView 跑完这段挑战拿通行 Cookie，再带 Cookie 重下，并且落盘前校验是否为真 APK（PK 头），某条直链被拦就自动换下一个来源。'
    },
    {
      id: 'custom:git-app-store-windows', type: 'custom', name: 'Git App-Store 电脑版', developer: 'Git App-Store 团队',
      description: 'Windows 原生桌面客户端（WPF/.NET 8）：无边框自绘窗口、矢量按钮、页面转场动画、内置浏览器，功能与手机端、网页端一致。单文件安装包，双击装好直接打开。',
      category: '工具', color: '#7A5900', platform: ['windows'], version: '1.4.1',
      downloadUrl: '/downloads/GitAppStore-1.4.1-Setup.exe', size: 63539782, featured: true, license: 'Apache-2.0',
      icon: '/icon.svg', shots: ['/shots/desktop-home.png', '/shots/mobile-home.png'],
      sourceUrl: 'https://github.com/BigPig-486/git-app-store',
      changelog: '1.4.1：下载改走服务端代理——商店应用的安装包不再由客户端直连 CDN（那样只会拿到一段 988 字节的拦截网页），服务端把挑战跑完再把真包转过来，列表与详情页的下载都能真正拿到文件；顺带修了商店应用「解析不到下载地址」的空地址问题。'
    }
  ];
}
module.exports = { STORE_APPS, customApps };
