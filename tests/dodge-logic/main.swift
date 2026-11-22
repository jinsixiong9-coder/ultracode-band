// 避让判定纯逻辑测试（不弹窗、不移动鼠标）。
import CoreGraphics
import Foundation

var failures = 0
func check(_ cond: Bool, _ msg: String) {
    if cond { print("ok:", msg) } else { failures += 1; print("FAIL:", msg) }
}
let widget = CGRect(x: 100, y: 100, width: 200, height: 150)
let cursorIn = CGPoint(x: 200, y: 175)
let cursorOut = CGPoint(x: 10, y: 10)

check(!DodgeLogic.shouldFade(frame: widget, cursor: cursorIn, others: []), "无窗口遮挡 → 不变")
check(DodgeLogic.shouldFade(frame: widget, cursor: cursorIn, others: [widget]), "完全遮挡 + 鼠标在内 → 变半透明")
check(!DodgeLogic.shouldFade(frame: widget, cursor: cursorOut, others: [widget]), "完全遮挡但鼠标在外 → 不变")
check(!DodgeLogic.shouldFade(frame: widget, cursor: cursorIn, others: [CGRect(x: 0, y: 0, width: 10, height: 10)]),
      "无关窗口 → 不变")
let half = CGRect(x: 100, y: 100, width: 200, height: 75)
check(abs(DodgeLogic.coveredFraction(of: widget, by: [half]) - 0.5) < 0.001, "覆盖比例 = 0.5")
check(DodgeLogic.shouldFade(frame: widget, cursor: cursorIn, others: [half]), "恰好 50% → 触发（阈值含等号）")
let quarter = CGRect(x: 100, y: 100, width: 100, height: 75)
check(!DodgeLogic.shouldFade(frame: widget, cursor: cursorIn, others: [quarter]), "25% 遮挡 → 不触发")
let two = [CGRect(x: 100, y: 100, width: 100, height: 150), CGRect(x: 200, y: 100, width: 100, height: 150)]
check(DodgeLogic.shouldFade(frame: widget, cursor: cursorIn, others: two), "两块拼满 → 触发")
check(DodgeLogic.coveredFraction(of: widget, by: [CGRect(x: 0, y: 0, width: 1000, height: 1000)]) == 1, "全覆盖封顶 1")
print(failures == 0 ? "ALL PASS" : "\(failures) FAILURES")
exit(failures == 0 ? 0 : 1)
