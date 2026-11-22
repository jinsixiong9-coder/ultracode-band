// ClawdWidget: 桌面悬浮 Clawd，读取 mod 的状态文件并播放对应场景/角色动画。
// 场景优先级：点击覆盖 > CPU 过热 > 乐队优先 > 构建 > 夜间猫 > 上午咖啡 > 待机。
// 编译并运行：./launch.sh
import Cocoa
import WebKit

final class ClawdWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

/// 铺在 WKWebView 之上接鼠标：短按算点击，移动算拖动。
final class DragOverlay: NSView {
    var onClick: (() -> Void)?
    private var initialLocation: NSPoint?
    private var initialOrigin: NSPoint?
    private var moved = false

    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    override func mouseDown(with event: NSEvent) {
        initialLocation = event.locationInWindow
        initialOrigin = window?.frame.origin
        moved = false
    }

    override func mouseDragged(with event: NSEvent) {
        guard let start = initialLocation, let origin = initialOrigin, let win = window else { return }
        let p = event.locationInWindow
        let dx = p.x - start.x, dy = p.y - start.y
        if abs(dx) > 3 || abs(dy) > 3 { moved = true }
        win.setFrameOrigin(NSPoint(x: origin.x + dx, y: origin.y + dy))
    }

    override func mouseUp(with event: NSEvent) {
        defer { initialLocation = nil; initialOrigin = nil }
        if !moved { onClick?() }
    }
}

/// Clawd 四组动画：帧数、帧间隔、画布尺寸。
struct SpriteState {
    static let artW: CGFloat = 72
    static let artH: CGFloat = 52
    static let frames: [String: (count: Int, ms: Int)] = [
        "hot": (10, 110), "code": (8, 110), "coffee": (8, 120), "cat": (12, 120),
    ]
}

final class ClawdViewController: NSViewController {
    var webView: WKWebView!
    var overlay: DragOverlay!
    var timer: Timer?
    var tempTimer: TemperatureProbe?
    var lastState: [String: Any] = [:]
    var currentSceneKey: String = ""
    var sceneResolver = SceneResolver()
    var avoidance: Avoidance?
    var clickUntil: Date?
    var overrideSceneName: String?
    var currentTempC: Double?
    var building = false
    var currentRole = "idle"

    private var rendererURL: URL!
    private var assetDir: URL!
    private var pngCache: [String: String] = [:]
    private var sceneHTML: [String: String] = [:]
    private var lastGoodSvg: String = ""
    private var configObserverToken: NSObjectProtocol?

    override func loadView() {
        view = NSView(frame: NSRect(x: 0, y: 0, width: 216, height: 156))
    }

    var windowSize: NSSize {
        let s = CGFloat(ConfigStore.shared.config.widget.scale)
        return NSSize(width: SpriteState.artW * s, height: SpriteState.artH * s)
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        let config = WKWebViewConfiguration()
        config.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")
        config.preferences.setValue(false, forKey: "developerExtrasEnabled")
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.setValue(false, forKey: "drawsBackground")
        view.addSubview(webView)

        overlay = DragOverlay(frame: view.bounds)
        overlay.autoresizingMask = [.width, .height]
        overlay.onClick = { [weak self] in self?.handleClick() }
        view.addSubview(overlay)

        let exe = URL(fileURLWithPath: CommandLine.arguments[0]).resolvingSymlinksInPath()
        let base = exe.deletingLastPathComponent()
        rendererURL = base.appendingPathComponent("render-role.mjs")
        assetDir = base.appendingPathComponent("assets/clawd", isDirectory: true)

        ConfigStore.shared.startObserving { [weak self] _ in self?.tick(force: true) }

        tempTimer = TemperatureProbe()
        tempTimer?.start { [weak self] t in
            guard let self else { return }
            let changed = (self.currentTempC == nil) != (t == nil)
                || abs((self.currentTempC ?? 0) - (t ?? 0)) > 0.5
            self.currentTempC = t
            if changed { self.tick() }
        }

        avoidance = Avoidance(viewController: self)
        avoidance?.start()

        // 每秒读状态，0.5 秒核对场景（时间整点、点击到期都要及时）。
        timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
            self?.tick()
        }
        tick(force: true)
    }

    deinit {
        timer?.invalidate()
        tempTimer?.stop()
        avoidance?.stop()
    }

    // MARK: - 状态与场景

    func readState() {
        let state = (try? Data(contentsOf: ClawdPaths.stateFile))
            .flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }
        guard let json = state else { return }
        let role = json["role"] as? String ?? "idle"
        let needsInput = json["needsInput"] as? Bool ?? false
        let blockedTask = json["blockedTask"] as? String
        let wasNeedsInput = lastState["needsInput"] as? Bool ?? false
        building = json["building"] as? Bool ?? false
        currentRole = role
        lastState = json

        if needsInput && !wasNeedsInput {
            NSSound.beep()
            animateBounce()
        }
        _ = blockedTask
    }

    func tick(force: Bool = false) {
        readState()
        var input = SceneInput(
            now: Date(), tempC: currentTempC, role: currentRole,
            building: building, config: ConfigStore.shared.config, clickUntil: clickUntil
        )
        // 点击/测试只覆盖一轮：到期即清掉。
        if let until = clickUntil, until <= input.now {
            clickUntil = nil
            overrideSceneName = nil
            input.clickUntil = nil
        }
        var scene = sceneResolver.resolve(input)
        if input.clickUntil != nil, let name = overrideSceneName, let manual = SceneResolver.manualScene(name) {
            scene = manual
        }
        if force || scene.key != currentSceneKey {
            currentSceneKey = scene.key
            render(scene: scene)
        }
    }

    /// 设置窗口的测试按钮：强制播放某个场景一轮。
    func playOverride(_ scene: String, seconds: TimeInterval) {
        overrideSceneName = scene
        clickUntil = Date().addingTimeInterval(seconds)
        tick(force: true)
    }

    func handleClick() {
        // 单击：播放一轮选中的场景（默认猫）；滚动窗口内连按交给原有互动。
        if let name = ConfigStore.shared.config.clickScene,
           SceneResolver.manualScene(name) != nil {
            playOverride(name, seconds: 1.5)
            return
        }
        let needsInput = lastState["needsInput"] as? Bool ?? false
        let blockedTask = lastState["blockedTask"] as? String
        ClickHandler.shared.handle(needsInput: needsInput, blockedTask: blockedTask, vc: self)
    }

    // MARK: - 渲染

    private func render(scene: ClawdScene) {
        switch scene {
        case .band(let role):
            webView.loadHTMLString(htmlFrame(svg: svg(for: role)), baseURL: nil)
        case .idle:
            webView.loadHTMLString(htmlFrame(svg: svg(for: "idle")), baseURL: nil)
        case .hot, .code, .coffee, .cat:
            webView.loadHTMLString(scenePlayerHTML(name: scene.key), baseURL: nil)
        }
        // 调试：CLAWD_SNAPSHOT=/path 时把当前画面存成 PNG（每个场景名一个文件）。
        if let base = ProcessInfo.processInfo.environment["CLAWD_SNAPSHOT"] {
            let path = base.contains("{scene}")
                ? base.replacingOccurrences(of: "{scene}", with: scene.key.replacingOccurrences(of: ":", with: "_"))
                : base
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { [weak self] in
                self?.webView.takeSnapshot(with: nil) { image, _ in
                    guard let image, let tiff = image.tiffRepresentation,
                          let rep = NSBitmapImageRep(data: tiff),
                          let png = rep.representation(using: .png, properties: [:]) else { return }
                    try? png.write(to: URL(fileURLWithPath: path), options: .atomic)
                }
            }
        }
    }

    private func htmlFrame(svg: String) -> String {
        let needsInput = lastState["needsInput"] as? Bool ?? false
        let pulse = needsInput ? "animation: pulse 0.8s ease-in-out infinite;" : ""
        return """
        <!DOCTYPE html><html><head><meta charset="utf-8"><style>
        html, body { width:100%; height:100%; margin:0; background:transparent; overflow:hidden; }
        #container { width:100%; height:100%; display:flex; align-items:center; justify-content:center; \(pulse) }
        @keyframes pulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.15)} }
        svg { width:92%; height:auto; image-rendering:pixelated; }
        </style></head><body><div id="container">\(svg)</div></body></html>
        """
    }

    /// 角色 SVG：缓存，不重复 spawn node。
    private func svg(for role: String) -> String {
        if let cached = sceneHTML["svg:\(role)"] { return cached }
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/env")
        process.arguments = ["node", rendererURL.path, role]
        var env = ProcessInfo.processInfo.environment
        env["PATH"] = "/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:" + (env["PATH"] ?? "")
        process.environment = env
        let pipe = Pipe()
        process.standardOutput = pipe
        var content = lastGoodSvg
        do {
            try process.run()
            let data = pipe.fileHandleForReading.readDataToEndOfFile()
            process.waitUntilExit()
            if process.terminationStatus == 0, let out = String(data: data, encoding: .utf8), out.hasPrefix("<svg") {
                content = out
            }
        } catch {
            fputs("render-role.mjs \(role): \(error)\n", stderr)
        }
        if content.hasPrefix("<svg") {
            lastGoodSvg = content
            sceneHTML["svg:\(role)"] = content
        }
        return content
    }

    /// 四场景的 CSS 雪碧图播放器，图片以 base64 内嵌，避免 file:// 读取限制。
    private func scenePlayerHTML(name: String) -> String {
        if let cached = sceneHTML[name] { return cached }
        guard let meta = SpriteState.frames[name],
              let png = pngDataURL(name) else {
            return htmlFrame(svg: svg(for: "idle"))
        }
        let w = SpriteState.artW, h = SpriteState.artH
        let total = Double(meta.count * meta.ms)
        let html = """
        <!DOCTYPE html><html><head><meta charset="utf-8"><style>
        html, body { width:100%; height:100%; margin:0; background:transparent; overflow:hidden; }
        .stage { width:100%; height:100%; display:flex; align-items:center; justify-content:center; }
        .sprite {
          width:\(Int(w * 3))px; height:\(Int(h * 3))px;
          background-image:url("\(png)");
          background-repeat:no-repeat;
          background-size:\((w * CGFloat(meta.count) * 3))px \(h * 3)px;
          image-rendering:pixelated;
          animation: play \(total)ms steps(\(meta.count)) infinite;
        }
        @keyframes play { from { background-position-x: 0; } to { background-position-x: \(-w * CGFloat(meta.count) * 3)px; } }
        </style></head><body><div class="stage"><div class="sprite"></div></div></body></html>
        """
        sceneHTML[name] = html
        return html
    }

    private func pngDataURL(_ name: String) -> String? {
        if let cached = pngCache[name] { return cached }
        var candidates = [
            assetDir.appendingPathComponent("clawd-\(name)-transparent.png"),
            assetDir.appendingPathComponent("clawd-\(name).png"),
            rendererURL.deletingLastPathComponent().appendingPathComponent("assets/clawd/clawd-\(name).png"),
        ]
        // .app 打包后资源在 Contents/Resources/clawd/
        if let res = Bundle.main.resourceURL {
            candidates.append(res.appendingPathComponent("clawd/clawd-\(name)-transparent.png"))
            candidates.append(res.appendingPathComponent("clawd/clawd-\(name).png"))
        }
        for url in candidates {
            guard let data = try? Data(contentsOf: url) else { continue }
            let url = "data:image/png;base64,\(data.base64EncodedString())"
            pngCache[name] = url
            return url
        }
        return nil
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

/// 单击/多击互动：保留原有的旋转、抖动、阻碍弹窗与打开 Claude。
final class ClickHandler: NSObject {
    static let shared = ClickHandler()
    private var clickCount = 0
    private var lastClickTime: Date?

    func handle(needsInput: Bool, blockedTask: String?, vc: ClawdViewController?) {
        let now = Date()
        if let last = lastClickTime, now.timeIntervalSince(last) < 0.6 {
            clickCount += 1
        } else {
            clickCount = 1
        }
        lastClickTime = now
        guard let vc else { return }
        if clickCount == 2 {
            spin(vc)
        } else if clickCount >= 3 {
            shake(vc)
            clickCount = 0
        } else if let task = blockedTask {
            showBlockedAlert(task: task)
        } else {
            openClaudeApp()
        }
    }

    private func spin(_ vc: ClawdViewController) {
        NSAnimationContext.runAnimationGroup({ ctx in
            ctx.duration = 0.4
            vc.view.layer?.anchorPoint = CGPoint(x: 0.5, y: 0.5)
            let rotate = CABasicAnimation(keyPath: "transform.rotation.z")
            rotate.toValue = Double.pi * 2
            vc.view.layer?.add(rotate, forKey: "spin")
        })
    }

    private func shake(_ vc: ClawdViewController) {
        let offsets: [CGFloat] = [0, -10, 10, -10, 10, 0]
        for (i, dx) in offsets.enumerated() {
            DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.05) {
                let f = vc.view.frame
                vc.view.frame = NSRect(x: f.origin.x + dx, y: f.origin.y, width: f.width, height: f.height)
            }
        }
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

final class WidgetWindows: NSObject, NSWindowDelegate {
    private(set) var window: ClawdWindow?
    private(set) var controller: ClawdViewController?
    private var lastFrame: NSRect?

    static let shared = WidgetWindows()

    func makeWindow() -> Bool {
        if window != nil { return true }
        guard let screen = NSScreen.main ?? NSScreen.screens.first else { return false }
        let size = ClawdViewController().windowSize
        let screenFrame = screen.visibleFrame
        let initial = NSRect(x: screenFrame.maxX - size.width - 24,
                             y: screenFrame.minY + 24,
                             width: size.width, height: size.height)
        let frame = lastFrame.flatMap { f in
            NSScreen.screens.contains { $0.visibleFrame.intersects(f) } ? f : nil
        } ?? initial
        let win = ClawdWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
        win.isReleasedWhenClosed = false
        win.delegate = self
        win.isOpaque = false
        win.backgroundColor = .clear
        win.level = .floating
        win.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
        win.hidesOnDeactivate = false
        let vc = ClawdViewController()
        win.contentViewController = vc
        window = win
        controller = vc
        win.orderFrontRegardless()
        return true
    }

    func closeWidget() {
        window?.close()
    }

    func toggle() {
        if window != nil { closeWidget() } else { _ = makeWindow() }
    }

    /// 配置变化后应用：固定桌面策略与尺寸。
    func applyConfig(_ config: ClawdConfig) {
        guard let window else { return }
        var behavior: NSWindow.CollectionBehavior = [.stationary, .fullScreenAuxiliary, .ignoresCycle]
        // 未固定：跟随所有桌面；固定：只留在当前 Space。
        if !config.pin.enabled { behavior.insert(.canJoinAllSpaces) }
        window.collectionBehavior = behavior
        let scale = CGFloat(config.widget.scale)
        let size = NSSize(width: SpriteState.artW * scale, height: SpriteState.artH * scale)
        if window.frame.size != size {
            window.setContentSize(size)
        }
    }

    func windowWillClose(_ notification: Notification) {
        guard let win = notification.object as? ClawdWindow, win === window else { return }
        lastFrame = win.frame
        controller?.timer?.invalidate()
        controller?.tempTimer?.stop()
        window = nil
        controller = nil
    }
}
