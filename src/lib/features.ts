import { numbered } from './styles'
export const roles = ['body', 'heading', 'subheading', 'quote', 'note'] as const
export type Role = (typeof roles)[number]
// Empty and structured blocks are excluded by the caller.
export function features(line: string) {
  const s = line.trim(),
    len = Array.from(s).length
  return [
    1,
    Math.min(len / 40, 1.5),
    len <= 8,
    len <= 18,
    len > 32,
    len > 60,
    numbered.test(s),
    /^(?:[（(][\d一二三四五六七八九十]+[）)]|[0-9]+\.[0-9]+[ 、.]|步骤.{1,3}[：:])/.test(s),
    /[。；！!;.]$/.test(s),
    /[？?]$/.test(s),
    /[：:]$/.test(s),
    /^["“「『《]/.test(s),
    /[”"」』》]$/.test(s),
    /^(?:>|——|— |引言|摘自)/.test(s),
    /^(?:提示|说明|注意|备注|提醒|须知|重要|注[：:]|温馨|小贴士|划重点|特别|Tips?|PS|友情|本期要点|核心观点|关键结论|活动时间|时间[：:]|地点[：:])/i.test(
      s,
    ),
    /[，、,；;：:]/.test(s),
    /^[•\-*·●]/.test(s),
    /^[【\[].+[】\]]$/.test(s),
    /^(?:前言|引子|小结|结语|写在最后|后记|结尾|目录|背景|缘起|尾声|导读|总结|序言|附录|推荐阅读|推荐书目)$/.test(
      s,
    ),
    /^(?:为什么|如何|怎么|怎样|什么是|从|当|走进|认识|学会|写给|关于|走近|寻找|发现|让|回到|把|打造|探访|读懂|告别)/.test(
      s,
    ),
    /^[\d年月日时点分:./\-—\s]+$/.test(s),
    /^(?:而|但|因此|所以|我们|我|你|这|他|她|它|请|也|再|就|如果|只要|这里|今天|昨天|明天|然后|因为)/.test(s),
  ].map((v) => +v)
}
export function probabilities(line: string, weights: number[][]) {
  const x = features(line)
  const raw = weights.map((row) => row.reduce((sum, w, i) => sum + w * x[i], 0))
  const max = Math.max(...raw),
    p = raw.map((n) => Math.exp(n - max)),
    total = p.reduce((a, b) => a + b, 0)
  return p.map((n) => n / total)
}
