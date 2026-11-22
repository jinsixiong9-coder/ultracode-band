// 遮挡避让：被别的应用窗口盖住、鼠标移入浮窗时，临时半透明并让点击穿透；
// 鼠标离开后按配置的延时恢复。只用 CGWindowListCopyWindowInfo，不需要额外权限。
import Cocoa

final class Avoidance {
    private weak var vc: ClawdViewController?
    private var timer: Timer?
    private var monitor: Any?
    private var mouseWasInside = false
    private var leftAt: Date?
    private var faded = false
    private var lastCursor = NSPoint(x: -1, y: -1)

    init(viewController: ClawdViewController) {
        vc = viewController
    }

    func start() {
        // 后台进程轮询 NSEvent.mouseLocation 会读到缓存值；全局事件里的坐标是实时的。
        monitor = NSEvent.addGlobalMonitorForEvents(matching: [.mouseMoved, .leftMouseDragged]) { [weak self] _ in
            self?.lastCursor = NSEvent.mouseLocation
            self?.step()
        }
        timer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in
            self?.tick()
        }
    }

    func stop() {
        timer?.invalidate(); timer = nil
        if let monitor { NSEvent.removeMonitor(monitor); self.monitor = nil }
    }

    private func cursorLocation() -> NSPoint {
        lastCursor.x >= 0 ? lastCursor : NSEvent.mouseLocation
    }

    /// 鼠标事件驱动：移入且被遮挡 → 半透明 + 点击穿透。
    private func step() {
        guard let vc, let window = vc.view.window else { return }
        let config = ConfigStore.shared.config
        guard config.dodge.enabled, !config.pin.enabled, window.isVisible else { return }

        let inside = window.frame.contains(cursorLocation())
        if inside && !mouseWasInside {
            mouseWasInside = true
            leftAt = nil
            if !faded, DodgeLogic.shouldFade(frame: window.frame, cursor: cursorLocation(),
                                             others: otherWindowRects()) {
                window.alphaValue = 0.25
                window.ignoresMouseEvents = true
                faded = true
            }
        } else if !inside && mouseWasInside {
            mouseWasInside = false
            leftAt = Date()
        }
    }

    /// 只负责「移出后延时恢复」。
    private func tick() {
        guard let vc, let window = vc.view.window else { return }
        let config = ConfigStore.shared.config
        guard faded, !mouseWasInside, let left = leftAt else { return }
        guard config.dodge.enabled else { restore(window); return }
        if Int(Date().timeIntervalSince(left) * 1000) >= config.dodge.returnMs {
            restore(window)
        }
    }

    private func restore(_ window: NSWindow) {
        window.alphaValue = 1
        window.ignoresMouseEvents = false
        faded = false
        leftAt = nil
    }

    /// 其他应用的可见窗口（AppKit 坐标）。
    private func otherWindowRects() -> [CGRect] {
        let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
        guard let list = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else { return [] }
        let ownPid = Int(getpid())
        let primaryH = NSScreen.screens.first?.frame.height ?? 0
        var rects: [CGRect] = []
        for w in list {
            guard let pid = w[kCGWindowOwnerPID as String] as? Int, pid != ownPid else { continue }
            guard let layer = w[kCGWindowLayer as String] as? Int, layer == 0 else { continue }
            guard let alpha = w[kCGWindowAlpha as String] as? Double, alpha > 0.05 else { continue }
            guard let b = w[kCGWindowBounds as String] as? [String: CGFloat] else { continue }
            let cg = CGRect(x: b["X"] ?? 0, y: b["Y"] ?? 0, width: b["Width"] ?? 0, height: b["Height"] ?? 0)
            rects.append(NSRect(x: cg.origin.x, y: primaryH - cg.origin.y - cg.height,
                                width: cg.width, height: cg.height))
        }
        return rects
    }
}
