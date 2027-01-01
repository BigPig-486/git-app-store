'use strict';

/**
 * 非 GitHub 应用数据：
 *  - STORE_APPS：主流手机应用商店里的应用（自带品牌色 / Simple Icons slug / 官方 APK 直链页）
 *  - customApps：本项目自制的应用（Git App-Store 自己）
 * 下载策略：直接解析官方页面里的 .apk 直链（不经应用商店），解析不到再给官网下载页。
 */
const STORE_APPS = [
  { name: '微信', developer: '腾讯', packageName: 'com.tencent.mm', category: '社交', color: '#07C160',
    slug: 'wechat', apkPages: ['https://weixin.qq.com/'],
    description: '腾讯出品的即时通讯工具，支持聊天、支付、小程序与视频号。', version: '8.0.x' },
  { name: '支付宝', developer: '蚂蚁集团', packageName: 'com.eg.android.AlipayGphone', category: '生活', color: '#1677FF',
    slug: 'alipay', apkPages: ['https://mobile.alipay.com/', 'https://www.alipay.com/'],
    description: '支付、出行、政务与生活缴费一站式服务。', version: '10.x' },
  { name: '抖音', developer: '字节跳动', packageName: 'com.ss.android.ugc.aweme', category: '影音', color: '#161823',
    slug: 'tiktok', apkPages: ['https://www.douyin.com/download', 'https://www.douyin.com/'],
    description: '短视频与直播社区，记录美好生活。', version: '30.x' },
  { name: 'QQ', developer: '腾讯', packageName: 'com.tencent.mobileqq', category: '社交', color: '#12B7F5',
    slug: 'qq', apkPages: ['https://im.qq.com/download/'],
    description: '年轻人的社交平台，支持群聊、文件传输与频道。', version: '9.x' },
  { name: '网易云音乐', developer: '网易', packageName: 'com.netease.cloudmusic', category: '影音', color: '#D33A31',
    slug: 'neteasecloudmusic', apkPages: ['https://music.163.com/'],
    description: '音乐社区，歌单推荐与乐评文化。', version: '9.x' },
  { name: '哔哩哔哩', developer: '哔哩哔哩', packageName: 'tv.danmaku.bili', category: '影音', color: '#FB7299',
    slug: 'bilibili', apkPages: ['https://app.bilibili.com/'],
    description: '年轻人文化社区，番剧、知识与 UP 主内容。', version: '7.x' },
  { name: '高德地图', developer: '高德', packageName: 'com.autonavi.minimap', category: '出行', color: '#00A0EA',
    slug: '', apkPages: ['https://mobile.amap.com/'],
    description: '导航、实时路况与打车一体化出行服务。', version: '13.x' },
  { name: '钉钉', developer: '阿里巴巴', packageName: 'com.alibaba.android.rimet', category: '办公', color: '#0089FF',
    slug: '', apkPages: ['https://www.dingtalk.com/download'],
    description: '企业协同办公平台，考勤、审批与会议。', version: '7.x' },
  { name: '小红书', developer: '小红书', packageName: 'com.xingin.xhs', category: '社区', color: '#FF2442',
    slug: 'xiaohongshu', apkPages: ['https://www.xiaohongshu.com/'],
    description: '生活方式社区，笔记与好物分享。', version: '8.x' },
  { name: '淘宝', developer: '阿里巴巴', packageName: 'com.taobao.taobao', category: '购物', color: '#FF5000',
    slug: 'taobao', apkPages: ['https://www.taobao.com/'],
    description: '综合电商平台，直播与店铺购物。', version: '10.x' }
].map((a, i) => Object.assign({
  id: 'store:' + a.packageName, type: 'store', icon: '', sourceUrl: '', featured: i < 4,
  shots: [], size: 0, license: '专有软件（非开源）', platform: ['android', 'ios']
}, a, {
  icon: a.slug ? '/api/icon?u=' + encodeURIComponent('https://cdn.simpleicons.org/' + a.slug + '/' + String(a.color).replace('#', '')) : '',
  downloadUrl: '/api/store/apk?id=' + encodeURIComponent('store:' + a.packageName),
  storeUrl: (a.apkPages && a.apkPages[0]) || ''
}));

function customApps(base) {
  return [
    {
      id: 'custom:git-app-store-android', type: 'custom', name: 'Git App-Store', developer: 'Git App-Store 团队',
      description: '本商店的安卓客户端：浏览 GitHub 开源应用、检测更新、评分评论、内置浏览器查看开源地址，支持图片与视频评论。',
      category: '工具', color: '#7A5900', platform: ['android'], version: '1.2.0', packageName: 'com.gitappstore.nativeapp',
      downloadUrl: '/downloads/GitAppStore-1.2.0.apk', size: 11014172, featured: true, license: 'Apache-2.0',
      icon: '/icon.svg', shots: ['/shots/mobile-home.png', '/shots/mobile-detail.png', '/shots/mobile-settings.png'],
      sourceUrl: 'https://github.com/sam-reza/Github-Store',
      changelog: '1.1.0：Material 3 Expressive 全新界面、开源印章、历史版本下载、评论支持图片视频、验证码覆盖。'
    },
    {
      id: 'custom:git-app-store-windows', type: 'custom', name: 'Git App-Store 电脑版', developer: 'Git App-Store 团队',
      description: 'Windows 原生桌面客户端（WPF/.NET 8）：无边框自绘窗口、矢量按钮、页面转场动画、内置浏览器，功能与手机端、网页端一致。',
      category: '工具', color: '#7A5900', platform: ['windows'], version: '1.2.0',
      downloadUrl: '/downloads/GitAppStore-1.2.0-Setup.exe', size: 60509446, featured: true, license: 'Apache-2.0',
      icon: '/icon.svg', shots: ['/shots/desktop-home.png', '/shots/mobile-home.png'],
      sourceUrl: 'https://github.com/sam-reza/Github-Store',
      changelog: '1.2.0：原生 WPF 重写、矢量图标按钮、页面打开/返回转场动画、去焦点虚线框、内置浏览器电脑版。'
    }
  ];
}
module.exports = { STORE_APPS, customApps };
