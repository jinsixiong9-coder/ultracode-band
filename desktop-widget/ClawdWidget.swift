// ClawdWidget: 桌面悬浮 Clawd，读取 mod 的状态文件并实时播放对应角色的动画。
// 编译：swiftc -O ClawdWidget.swift -o ClawdWidget
// 运行：./ClawdWidget
import Cocoa
import WebKit

class ClawdWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }

    // WKWebView 吃掉了所有鼠标事件，所以 mouseDown/Dragged 永远收不到。
    // 改为在 acceptsFirstMouse 时向 window 的 contentViewController 转发 mouse 事件，
    // 让 web view 下层的 contentView 处理拖动。BUT 这还是不够——web view 仍然拦截。
    // 真正的修法：移除这个窗口的拖动，用 JS postMessage 通知 Swift 位移，或者
    // 在 webView 之上铺一层 transparent overlay view 专门接鼠标事件。
    // 这里先实现后者：overlay。
}

class DragOverlay: NSView {
    var initialLocation: NSPoint?

    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with event: NSEvent) {
        initialLocation = event.locationInWindow
    }
    override func mouseDragged(with event: NSEvent) {
        guard let initialLocation = initialLocation, let win = window else { return }
        let currentLocation = event.locationInWindow
        let newOrigin = NSPoint(
            x: win.frame.origin.x + (currentLocation.x - initialLocation.x),
            y: win.frame.origin.y + (currentLocation.y - initialLocation.y)
        )
        win.setFrameOrigin(newOrigin)
    }
}

class ClawdViewController: NSViewController {
    var webView: WKWebView!
    var stateURL: URL!
    var rendererURL: URL!
    var timer: Timer?
    var lastState: [String: Any] = [:]
    // 空串而不是 "idle"：首次 updateState() 读到 idle 时也要走一次 loadHTML，
    // 否则 WKWebView 从未加载过页面，透明窗口里什么都看不见。
    var currentRole: String = ""

    override func loadView() {
        view = NSView(frame: NSRect(x: 0, y: 0, width: 200, height: 200))
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        let config = WKWebViewConfiguration()
        config.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")
        // 明确禁用 inspector
        config.preferences.setValue(false, forKey: "developerExtrasEnabled")
        config.suppressesIncrementalRendering = false
        // 禁止 WebView 打开新窗口
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.setValue(false, forKey: "drawsBackground")
        view.addSubview(webView)

        // Overlay：透明 view 铺在 webView 之上专门接鼠标事件，让窗口可拖
        let overlay = DragOverlay(frame: view.bounds)
        overlay.autoresizingMask = [.width, .height]
        view.addSubview(overlay)

        // 动画目录：可执行文件在 <插件根>/desktop-widget/ 里，往上一级就是插件根。
        // 状态文件放在固定位置 ~/.claude/ultracode-band/state.json，和 hook 写的是同一个，
        // 不管插件是从开发目录还是安装后的副本运行。
        let exe = URL(fileURLWithPath: CommandLine.arguments[0]).resolvingSymlinksInPath()
        rendererURL = exe.deletingLastPathComponent().appendingPathComponent("render-role.mjs")
        let home = ProcessInfo.processInfo.environment["HOME"].map { URL(fileURLWithPath: $0, isDirectory: true) }
        stateURL = (home ?? FileManager.default.homeDirectoryForCurrentUser)
            .appendingPathComponent(".claude/ultracode-band/state.json")

        // 每秒轮询一次状态
        timer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
            self?.updateState()
        }
        updateState()
    }

    func updateState() {
        let state = (try? Data(contentsOf: stateURL)).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }
        // 首次启动先画待机；遇到未写完的 JSON 则保留上一帧。
        guard let json = state ?? (currentRole.isEmpty ? [:] : nil) else { return }

        let role = json["role"] as? String ?? "idle"
        let needsInput = json["needsInput"] as? Bool ?? false
        let blockedTask = json["blockedTask"] as? String
        let newNeedsInput = needsInput && !(lastState["needsInput"] as? Bool ?? false)

        if newNeedsInput {
            NSSound.beep()
            animateBounce()
        }

        if role != currentRole || needsInput != (lastState["needsInput"] as? Bool ?? false)
            || blockedTask != lastState["blockedTask"] as? String {
            currentRole = role
            loadHTML(role: role, needsInput: needsInput, blockedTask: blockedTask)
        }

        lastState = json
    }

    /// 上一次成功渲染出的 SVG，node 失败时沿用它而不是显示 emoji
    var lastGoodSvg: String = ""

    func loadHTML(role: String, needsInput: Bool, blockedTask: String?) {
        // 所有角色都交给 render-role.mjs：它从 hooks/art/roles/ 里取真正的 Clawd 像素画，
        // 只往 stdout 写 SVG。以前演奏角色走的 ../dev/render-role.mjs 路径不存在，
        // 每次都退回成系统 emoji（一架钢琴、一把红吉他），根本看不到 Clawd。
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/env")
        process.arguments = ["node", rendererURL.path, role]
        // 从 Finder / launch.sh 启动时 PATH 里可能没有 node
        var env = ProcessInfo.processInfo.environment
        env["PATH"] = "/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:" + (env["PATH"] ?? "")
        process.environment = env
        let pipe = Pipe()
        process.standardOutput = pipe
        var svgContent = lastGoodSvg
        do {
            try process.run()
            // 先读再等，否则超过管道容量的 SVG 会让子进程和主线程互相等待。
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            process.waitUntilExit()
            if process.terminationStatus == 0, let output = String(data: data, encoding: .utf8), output.hasPrefix("<svg") {
                svgContent = output
                lastGoodSvg = output
            } else {
                fputs("render-role.mjs \(role) failed (exit \(process.terminationStatus))\n", stderr)
            }
        } catch {
            fputs("render-role.mjs \(role): \(error)\n", stderr)
        }

        let pulse = needsInput ? "animation: pulse 0.8s ease-in-out infinite;" : ""
        let html = """
        <!DOCTYPE html><html><head><style>
        body {
            margin:0;
            background: transparent;
            overflow:hidden;
            cursor:move;
        }
        #container {
            width:100%;
            height:100%;
            display:flex;
            align-items:center;
            justify-content:center;
            \(pulse)
        }
        @keyframes pulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.15)} }
        html, body { width:100%; height:100%; }
        /* 80x64 的像素画放大铺满窗口宽度，保持锐利像素边 */
        svg { width:92%; height:auto; image-rendering:pixelated; }
        </style></head><body>
        <div id="container" onclick="window.webkit.messageHandlers.click.postMessage('')">
        \(svgContent)
        </div>
        </body></html>
        """
        webView.loadHTMLString(html, baseURL: nil)
        // 调试：设置 CLAWD_SNAPSHOT=路径 时，加载 1.5s 后把 webView 实际画面存成 PNG
        if let snapPath = ProcessInfo.processInfo.environment["CLAWD_SNAPSHOT"] {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
                self?.webView.takeSnapshot(with: nil) { image, _ in
                    guard let image = image, let tiff = image.tiffRepresentation,
                          let rep = NSBitmapImageRep(data: tiff),
                          let png = rep.representation(using: .png, properties: [:]) else { return }
                    try? png.write(to: URL(fileURLWithPath: snapPath), options: .atomic)
                }
            }
        }
        webView.configuration.userContentController.removeAllScriptMessageHandlers()
        webView.configuration.userContentController.add(ClickHandler(vc: self, blockedTask: blockedTask), name: "click")
    }

    func animateBounce() {
        NSAnimationContext.runAnimationGroup({ ctx in
            ctx.duration = 0.15
            view.animator().frame = view.frame.offsetBy(dx: 0, dy: -20)
        }, completionHandler: {
            NSAnimationContext.runAnimationGroup({ ctx in
                ctx.duration = 0.15
                self.view.animator().frame = self.view.frame.offsetBy(dx: 0, dy: 20)
            })
        })
    }
}

class ClickHandler: NSObject, WKScriptMessageHandler {
    weak var vc: ClawdViewController?
    var blockedTask: String?
    var clickCount = 0
    var lastClickTime: Date?

    init(vc: ClawdViewController, blockedTask: String?) { self.vc = vc; self.blockedTask = blockedTask }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        let now = Date()
        if let last = lastClickTime, now.timeIntervalSince(last) < 0.5 {
            clickCount += 1
        } else {
            clickCount = 1
        }
        lastClickTime = now

        // 双击或三连击：小互动（旋转、缩放）
        if clickCount == 2 {
            spinAnimation()
        } else if clickCount >= 3 {
            shakeAnimation()
        } else if let task = blockedTask {
            showBlockedAlert(task: task)
        } else {
            openClaudeApp()
        }
    }

    func spinAnimation() {
        guard let vc = vc else { return }
        NSAnimationContext.runAnimationGroup({ ctx in
            ctx.duration = 0.4
            vc.view.layer?.anchorPoint = CGPoint(x: 0.5, y: 0.5)
            let rotate = CABasicAnimation(keyPath: "transform.rotation.z")
            rotate.toValue = Double.pi * 2
            vc.view.layer?.add(rotate, forKey: "spin")
        })
    }

    func shakeAnimation() {
        guard let vc = vc else { return }
        let positions: [CGFloat] = [0, -10, 10, -10, 10, 0]
        NSAnimationContext.runAnimationGroup({ ctx in
            ctx.duration = 0.05
            for (i, offset) in positions.enumerated() {
                DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.05) {
                    let f = vc.view.frame
                    vc.view.frame = NSRect(x: f.origin.x + offset, y: f.origin.y, width: f.width, height: f.height)
                }
            }
        })
    }

    func showBlockedAlert(task: String) {
        let alert = NSAlert()
        alert.messageText = "Clawd 遇到阻碍"
        alert.informativeText = "任务描述（可复制去 ChatGPT）：\n\n\(task)"
        alert.addButton(withTitle: "复制并打开 ChatGPT")
        alert.addButton(withTitle: "取消")
        if alert.runModal() == .alertFirstButtonReturn {
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(task, forType: .string)
            NSWorkspace.shared.open(URL(string: "chatgpt://")!)
        }
    }

    func openClaudeApp() {
        if let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.anthropic.claude-3p") {
            NSWorkspace.shared.open(url)
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)

// 获取主屏幕中心位置
let screen = NSScreen.main ?? NSScreen.screens[0]
let screenFrame = screen.visibleFrame
let windowSize = NSSize(width: 200, height: 200)
let windowOrigin = NSPoint(
    x: screenFrame.midX - windowSize.width / 2,
    y: screenFrame.midY - windowSize.height / 2
)

let window = ClawdWindow(
    contentRect: NSRect(origin: windowOrigin, size: windowSize),
    styleMask: [.borderless],
    backing: .buffered, defer: false)
window.isOpaque = false
window.backgroundColor = .clear
window.level = .floating
// 闪现的原因：原来是 [.canJoinAllSpaces, .stationary]。用户的 Claude 是全屏应用，
// 全屏空间里 macOS 会把这种"跨空间但不固定在全屏上"的浮窗当成普通窗口，
// 每次空间切换/滑动动画就把它从屏外滑进来又滑出去（实测 x 从 -2878 一路滑回 1333）。
// .fullScreenAuxiliary 允许它和全屏窗口待在同一个空间里，.ignoresCycle 不进 ⌘` 循环。
window.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
window.hidesOnDeactivate = false
window.contentViewController = ClawdViewController()
window.makeKeyAndOrderFront(nil)

// 打印调试信息
print("ClawdWidget started at \(windowOrigin)")
print("Window frame: \(window.frame)")

app.run()
