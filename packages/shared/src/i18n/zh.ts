import type { en } from "./en";

export const zh = {
  "app.title": "Kaki照顾",
  "senior.home.greeting": "阿公，你好！",
  "senior.home.nextDose": "下一次吃药",
  "senior.home.holdToTalk": "按住讲话",
  "senior.tile.checkMessage": "查看信息",
  "senior.tile.myMedicine": "我的药",
  "senior.tile.family": "家人",
  "senior.loading": "Kaki在想……",
  "senior.error.retry": "哎呀，出了点问题。再试一次好吗？",
  "verdict.HIGH": "这个是骗子！",
  "verdict.MEDIUM": "小心啊——先问清楚",
  "verdict.LOW": "看起来没问题，但不用回复",
  "verdict.SAFE": "这个信息是安全的",
  "verdict.whenInDoubt": "不确定的话，先问家人啊。",
  "care.overview.doses": "今天的药",
  "care.overview.lastCheckIn": "最近一次问候",
  "care.overview.scamAttempts": "本周诈骗企图",
  "care.alerts.title": "提醒",
  "care.alerts.empty": "没有新提醒——阿公今天很好 ✓",
} as const satisfies Record<keyof typeof en, string>;
