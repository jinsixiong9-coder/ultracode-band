// 避让判定的纯逻辑，便于单元测试；不依赖 AppKit 的窗口对象。
import CoreGraphics

enum DodgeLogic {
    /// rect 被 others 覆盖的面积比例（0…1）。
    static func coveredFraction(of rect: CGRect, by others: [CGRect]) -> CGFloat {
        guard rect.width > 0, rect.height > 0 else { return 0 }
        var covered: CGFloat = 0
        for other in others {
            let overlap = rect.intersection(other)
            if !overlap.isNull { covered += overlap.width * overlap.height }
        }
        return min(1, covered / (rect.width * rect.height))
    }

    /// 鼠标在浮窗内、且浮窗被遮挡到阈值以上时才变半透明。
    static func shouldFade(frame: CGRect, cursor: CGPoint, others: [CGRect],
                           threshold: CGFloat = 0.5) -> Bool {
        guard frame.contains(cursor) else { return false }
        return coveredFraction(of: frame, by: others) >= threshold
    }
}
