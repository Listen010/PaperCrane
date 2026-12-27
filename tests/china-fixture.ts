// Invented titles and synthetic links. Never package or replay a live index.
import type { Platform } from '../src/inspiration/china.ts'
export const stamp = Date.parse('2026-12-26T10:00:00Z')
export function sampleIndex() {
  const row = (id: Platform, title: string, url: string) => ({
    id,
    status: 'ok',
    update_time: '实时',
    items: [{ rank: 1, title, url, image: 'https://example.net/unlicensed.jpg', content: '不得带入正文' }],
  })
  return {
    last_update: '2026-12-26 17:52:05',
    platforms: [
      row(
        'weibo',
        '机器人的校园体验日今天开始报名',
        'https://s.weibo.com/weibo?q=%23机器人体验日%23&extra=removed',
      ),
      row('baidu', '来参加春运高铁摄影比赛吧', 'https://www.baidu.com/s?wd=高铁新线路'),
      row(
        'zhihu',
        '如何为亲子共读挑选一本好书，读书要记笔记吗？',
        'https://www.zhihu.com/question/1234567890123456789',
      ),
      row('douyin', '校园篮球赛里的高光时刻', 'https://www.douyin.com/hot/123456789'),
    ],
  }
}
export function backupSample() {
  return {
    type: 'douyin',
    update_time: '2026-12-26T09:59:38.004Z',
    list: [
      {
        index: 1,
        title: '社区里的夏季篮球赛',
        url: 'https://www.douyin.com/search/篮球赛?client=mobile',
        hot_value: 500,
        cover: 'https://example.net/must-be-ignored.jpg',
      },
    ],
  }
}
