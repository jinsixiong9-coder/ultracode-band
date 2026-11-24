// 设置窗口与菜单栏：乐队模式、场景时段、过热阈值、测试播放、关闭/显示、固定桌面。
import Cocoa

final class SettingsWindowController: NSWindowController, NSWindowDelegate {
    private unowned let windows: WidgetWindows
    private var config = ConfigStore.shared.config

    private var widgetSwitch: NSButton!
    private var pinSwitch: NSButton!
    private var sleepSwitch: NSButton!
    private var rhythmSwitch: NSButton!
    private var morningStartField: NSTextField!
    private var morningEndField: NSTextField!
    private var lunchStartField: NSTextField!
    private var lunchEndField: NSTextField!
    private var afternoonStartField: NSTextField!
    private var afternoonEndField: NSTextField!
    private var bandModeSwitch: NSButton!
    private var bandPrioritySwitch: NSButton!
    private var coffeeSwitch: NSButton!
    private var catSwitch: NSButton!
    private var catStartField: NSTextField!
    private var catEndField: NSTextField!
    private var hotSwitch: NSButton!
    private var hotThresholdField: NSTextField!
    private var hotHysteresisField: NSTextField!
    private var codeSwitch: NSButton!
    private var dodgeSwitch: NSButton!
    private var dodgeReturnField: NSTextField!

    init(windows: WidgetWindows) {
        self.windows = windows
        let win = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 480, height: 660),
            styleMask: [.titled, .closable, .miniaturizable],
            backing: .buffered, defer: false
        )
        win.title = "Clawd 挂件设置"
        win.isReleasedWhenClosed = false
        win.center()
        super.init(window: win)
        win.delegate = self
        buildUI()
        window = win
    }

    required init?(coder: NSCoder) { fatalError() }

    func show() {
        config = ConfigStore.shared.config
        loadValues()
        NSApp.activate(ignoringOtherApps: true)
        window?.makeKeyAndOrderFront(nil)
    }

    // MARK: - UI

    private func buildUI() {
        guard let content = window?.contentView else { return }
        let scroll = NSScrollView(frame: content.bounds)
        scroll.autoresizingMask = [.width, .height]
        scroll.hasVerticalScroller = true
        let stack = NSStackView()
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 12
        stack.edgeInsets = NSEdgeInsets(top: 20, left: 22, bottom: 20, right: 22)
        stack.translatesAutoresizingMaskIntoConstraints = false

        stack.addArrangedSubview(section("挂件"))
        widgetSwitch = check("显示挂件", action: #selector(toggleWidget(_:)))
        pinSwitch = check("固定到当前桌面（跟随所在 Space）", action: #selector(changed(_:)))
        stack.addArrangedSubview(widgetSwitch)
        stack.addArrangedSubview(pinSwitch)

        stack.addArrangedSubview(section("睡眠模式"))
        sleepSwitch = check("Claude 未打开且没有任务时显示睡眠 Clawd", action: #selector(changed(_:)))
        stack.addArrangedSubview(sleepSwitch)
        let sleepHint = label("Claude 桌面端一打开就自动换成普通 Clawd；点击睡帽 Clawd 会揉眼睛醒来。", width: 420)
        sleepHint.textColor = .secondaryLabelColor
        sleepHint.font = .systemFont(ofSize: 11)
        stack.addArrangedSubview(sleepHint)

        stack.addArrangedSubview(section("作息时段（点击 Clawd 时生效）"))
        rhythmSwitch = check("启用时段点击规则", action: #selector(changed(_:)))
        stack.addArrangedSubview(rhythmSwitch)
        (morningStartField, morningEndField) = timeRangeRow("早上 咖啡 / 招手", into: stack,
            hint: "周末变为 欢呼 / 咖啡 / 招手")
        (lunchStartField, lunchEndField) = timeRangeRow("午饭 招手 / 披萨 / 汉堡 / 炒饭", into: stack)
        (afternoonStartField, afternoonEndField) = timeRangeRow("下午 犯困 / 揉眼睛", into: stack,
            hint: "犯困时点击先揉眼睛，再回到普通状态")

        stack.addArrangedSubview(section("乐队模式"))
        bandModeSwitch = check("启用乐队角色（Claude 干活时显示乐手）", action: #selector(changed(_:)))
        bandPrioritySwitch = check("乐队优先于时段场景", action: #selector(changed(_:)))
        stack.addArrangedSubview(bandModeSwitch)
        stack.addArrangedSubview(bandPrioritySwitch)

        stack.addArrangedSubview(section("其他场景"))
        coffeeSwitch = check("早上自动播放喝咖啡", action: #selector(changed(_:)))
        stack.addArrangedSubview(coffeeSwitch)
        (catSwitch, catStartField, catEndField) = windowRow("月光撸猫", action: #selector(changed(_:)))
        stack.addArrangedSubview(catSwitch.superview!)

        stack.addArrangedSubview(section("触发条件"))
        codeSwitch = check("构建/安装时显示「敲代码」", action: #selector(changed(_:)))
        stack.addArrangedSubview(codeSwitch)
        (hotSwitch, hotThresholdField, hotHysteresisField) = hotRow()
        stack.addArrangedSubview((hotSwitch.superview!.superview!))

        stack.addArrangedSubview(section("避让"))
        dodgeSwitch = check("被窗口遮挡且鼠标移入时半透明、点击穿透", action: #selector(changed(_:)))
        stack.addArrangedSubview(dodgeSwitch)
        let returnRow = NSStackView()
        returnRow.orientation = .horizontal
        returnRow.spacing = 8
        returnRow.addArrangedSubview(label("鼠标离开后回位（毫秒）", width: 210))
        dodgeReturnField = smallField()
        returnRow.addArrangedSubview(dodgeReturnField)
        stack.addArrangedSubview(returnRow)

        stack.addArrangedSubview(section("测试"))
        let testRow = NSStackView()
        testRow.orientation = .horizontal
        testRow.spacing = 8
        for (title, scene) in [("招手", "wave"), ("欢呼", "cheer"), ("思考", "think"),
                               ("披萨", "pizza"), ("汉堡", "burger"), ("炒饭", "rice"),
                               ("揉眼", "rub"), ("犯困", "sleepy"), ("睡眠", "sleep")] {
            let b = NSButton(title: title, target: self, action: #selector(testScene(_:)))
            b.identifier = NSUserInterfaceItemIdentifier(scene)
            b.bezelStyle = .rounded
            testRow.addArrangedSubview(b)
        }
        stack.addArrangedSubview(testRow)

        let footer = NSStackView()
        footer.orientation = .horizontal
        footer.spacing = 10
        let reset = NSButton(title: "恢复默认", target: self, action: #selector(resetDefaults))
        let openFolder = NSButton(title: "打开配置文件夹", target: self, action: #selector(openConfigFolder(_:)))
        reset.bezelStyle = .rounded
        openFolder.bezelStyle = .rounded
        footer.addArrangedSubview(reset)
        footer.addArrangedSubview(openFolder)
        stack.addArrangedSubview(footer)

        let hint = label("所有开关也在屏幕右上角的菜单栏里；这里改时段并即时生效。", width: 420)
        hint.textColor = .secondaryLabelColor
        hint.font = .systemFont(ofSize: 11)
        stack.addArrangedSubview(hint)

        scroll.documentView = stack
        content.addSubview(scroll)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: scroll.contentView.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: scroll.contentView.trailingAnchor),
            stack.topAnchor.constraint(equalTo: scroll.contentView.topAnchor),
            stack.widthAnchor.constraint(equalTo: scroll.contentView.widthAnchor),
        ])
        loadValues()
    }

    private func section(_ title: String) -> NSView {
        let l = NSTextField(labelWithString: title)
        l.font = .boldSystemFont(ofSize: 13)
        return l
    }

    private func label(_ text: String, width: CGFloat) -> NSTextField {
        let l = NSTextField(labelWithString: text)
        l.frame.size.width = width
        l.translatesAutoresizingMaskIntoConstraints = false
        l.widthAnchor.constraint(equalToConstant: width).isActive = true
        return l
    }

    private func check(_ title: String, action: Selector) -> NSButton {
        NSButton(checkboxWithTitle: title, target: self, action: action)
    }

    private func smallField() -> NSTextField {
        let f = NSTextField(string: "")
        f.translatesAutoresizingMaskIntoConstraints = false
        f.widthAnchor.constraint(equalToConstant: 72).isActive = true
        f.target = self
        f.action = #selector(changed(_:))
        return f
    }

    private func timeField(_ value: String) -> NSTextField {
        let f = NSTextField(string: value)
        f.translatesAutoresizingMaskIntoConstraints = false
        f.widthAnchor.constraint(equalToConstant: 58).isActive = true
        f.target = self
        f.action = #selector(changed(_:))
        return f
    }

    @discardableResult
    private func timeRangeRow(_ title: String, into stack: NSStackView, hint: String? = nil)
        -> (NSTextField, NSTextField) {
        let row = NSStackView()
        row.orientation = .horizontal
        row.spacing = 8
        row.addArrangedSubview(label(title, width: 190))
        row.addArrangedSubview(label("从", width: 20))
        let start = timeField("06:00")
        row.addArrangedSubview(start)
        row.addArrangedSubview(label("到", width: 20))
        let end = timeField("12:00")
        row.addArrangedSubview(end)
        stack.addArrangedSubview(row)
        if let hint {
            let l = label(hint, width: 400)
            l.textColor = .secondaryLabelColor
            l.font = .systemFont(ofSize: 11)
            stack.addArrangedSubview(l)
        }
        return (start, end)
    }

    /// 「名称 [开关] 从 06:00 到 12:00」
    private func windowRow(_ title: String, action: Selector) -> (NSButton, NSTextField, NSTextField) {
        let row = NSStackView()
        row.orientation = .horizontal
        row.spacing = 8
        row.addArrangedSubview(label(title, width: 90))
        let sw = check("", action: action)
        row.addArrangedSubview(sw)
        row.addArrangedSubview(label("从", width: 20))
        let start = timeField("06:00")
        row.addArrangedSubview(start)
        row.addArrangedSubview(label("到", width: 20))
        let end = timeField("12:00")
        row.addArrangedSubview(end)
        return (sw, start, end)
    }

    private func hotRow() -> (NSButton, NSTextField, NSTextField) {
        let outer = NSStackView()
        outer.orientation = .vertical
        outer.spacing = 6
        let row = NSStackView()
        row.orientation = .horizontal
        row.spacing = 8
        let sw = check("CPU 过热时显示「好热」", action: #selector(changed(_:)))
        row.addArrangedSubview(sw)
        row.addArrangedSubview(label("阈值 °C", width: 60))
        let t = smallField()
        row.addArrangedSubview(t)
        row.addArrangedSubview(label("滞回 °C", width: 60))
        let h = smallField()
        row.addArrangedSubview(h)
        outer.addArrangedSubview(row)
        sw.removeFromSuperview()
        row.insertArrangedSubview(sw, at: 0)
        return (sw, t, h)
    }

    // MARK: - 读写

    private func loadValues() {
        widgetSwitch.state = windows.window != nil ? .on : .off
        pinSwitch.state = config.pin.enabled ? .on : .off
        sleepSwitch.state = config.sleepMode.enabled ? .on : .off
        rhythmSwitch.state = config.rhythm.enabled ? .on : .off
        morningStartField.stringValue = config.rhythm.morningStart
        morningEndField.stringValue = config.rhythm.morningEnd
        lunchStartField.stringValue = config.rhythm.lunchStart
        lunchEndField.stringValue = config.rhythm.lunchEnd
        afternoonStartField.stringValue = config.rhythm.afternoonStart
        afternoonEndField.stringValue = config.rhythm.afternoonEnd
        bandModeSwitch.state = config.bandMode ? .on : .off
        bandPrioritySwitch.state = config.bandPriority ? .on : .off
        coffeeSwitch.state = config.coffee.enabled ? .on : .off
        catSwitch.state = config.cat.enabled ? .on : .off
        catStartField.stringValue = config.cat.start
        catEndField.stringValue = config.cat.end
        hotSwitch.state = config.hot.enabled ? .on : .off
        hotThresholdField.stringValue = String(format: "%.0f", config.hot.thresholdC)
        hotHysteresisField.stringValue = String(format: "%.0f", config.hot.hysteresisC)
        codeSwitch.state = config.code.enabled ? .on : .off
        dodgeSwitch.state = config.dodge.enabled ? .on : .off
        dodgeReturnField.stringValue = "\(config.dodge.returnMs)"
    }

    private func collect() {
        // 以当前磁盘配置为底，避免覆盖菜单栏刚改过的开关。
        config = ConfigStore.shared.config
        config.pin.enabled = pinSwitch.state == .on
        config.sleepMode.enabled = sleepSwitch.state == .on
        config.rhythm.enabled = rhythmSwitch.state == .on
        if TimeWindow.minutes(morningStartField.stringValue) != nil { config.rhythm.morningStart = morningStartField.stringValue }
        if TimeWindow.minutes(morningEndField.stringValue) != nil { config.rhythm.morningEnd = morningEndField.stringValue }
        if TimeWindow.minutes(lunchStartField.stringValue) != nil { config.rhythm.lunchStart = lunchStartField.stringValue }
        if TimeWindow.minutes(lunchEndField.stringValue) != nil { config.rhythm.lunchEnd = lunchEndField.stringValue }
        if TimeWindow.minutes(afternoonStartField.stringValue) != nil { config.rhythm.afternoonStart = afternoonStartField.stringValue }
        if TimeWindow.minutes(afternoonEndField.stringValue) != nil { config.rhythm.afternoonEnd = afternoonEndField.stringValue }
        config.bandMode = bandModeSwitch.state == .on
        config.bandPriority = bandPrioritySwitch.state == .on
        config.coffee.enabled = coffeeSwitch.state == .on
        config.cat.enabled = catSwitch.state == .on
        if TimeWindow.minutes(catStartField.stringValue) != nil { config.cat.start = catStartField.stringValue }
        if TimeWindow.minutes(catEndField.stringValue) != nil { config.cat.end = catEndField.stringValue }
        config.hot.enabled = hotSwitch.state == .on
        if let v = Double(hotThresholdField.stringValue) { config.hot.thresholdC = v }
        if let v = Double(hotHysteresisField.stringValue) { config.hot.hysteresisC = v }
        config.code.enabled = codeSwitch.state == .on
        config.dodge.enabled = dodgeSwitch.state == .on
        if let v = Int(dodgeReturnField.stringValue) { config.dodge.returnMs = max(0, v) }
    }

    private func persist() {
        collect()
        do {
            try ConfigStore.save(config)
        } catch {
            let alert = NSAlert()
            alert.messageText = "保存配置失败"
            alert.informativeText = String(describing: error)
            alert.runModal()
        }
        windows.applyConfig(config)
        windows.controller?.tick(force: true)
    }

    // MARK: - 动作

    @objc private func changed(_ sender: Any?) { persist() }

    @objc private func toggleWidget(_ sender: NSButton) {
        if sender.state == .on { _ = windows.makeWindow() } else { windows.closeWidget() }
        persist()
    }

    @objc private func testScene(_ sender: NSButton) {
        guard let scene = sender.identifier?.rawValue else { return }
        if windows.window == nil { _ = windows.makeWindow() }
        windows.controller?.playOverride(scene, seconds: 2.4)
    }

    @objc private func resetDefaults() {
        config = ClawdConfig()
        loadValues()
        persist()
    }

    @objc private func openConfigFolder(_ sender: Any?) {
        try? FileManager.default.createDirectory(at: ClawdPaths.runtimeDir, withIntermediateDirectories: true)
        NSWorkspace.shared.open(ClawdPaths.runtimeDir)
    }
}

/// 菜单栏常驻：所有开关、场景测试和设置入口都挂在右上角状态栏。
final class MenuBarController: NSObject, NSApplicationDelegate, NSMenuDelegate {
    private unowned let windows: WidgetWindows
    private unowned let settings: SettingsWindowController
    private var statusItem: NSStatusItem?
    private let menu = NSMenu()
    private var showItem: NSMenuItem!
    private var pinItem: NSMenuItem!
    private var sleepItem: NSMenuItem!
    private var rhythmItem: NSMenuItem!
    private var claudeStatus: NSMenuItem!

    init(windows: WidgetWindows, settings: SettingsWindowController) {
        self.windows = windows
        self.settings = settings
        super.init()
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        item.button?.title = "🦀"
        item.button?.toolTip = "Clawd 挂件"

        menu.delegate = self

        showItem = menuItem("显示挂件", #selector(toggleWidget), key: "w")
        menu.addItem(showItem)
        pinItem = menuItem("固定到当前桌面", #selector(togglePin))
        menu.addItem(pinItem)
        menu.addItem(.separator())

        // 睡眠模式
        let sleepMenu = NSMenu()
        sleepItem = menuItem("启用睡眠模式", #selector(toggleSleep))
        sleepMenu.addItem(sleepItem)
        claudeStatus = NSMenuItem(title: "Claude 桌面端：检测中…", action: nil, keyEquivalent: "")
        claudeStatus.isEnabled = false
        sleepMenu.addItem(.separator())
        sleepMenu.addItem(claudeStatus)
        let sleepParent = NSMenuItem(title: "睡眠模式（Claude 未打开时）", action: nil, keyEquivalent: "")
        sleepParent.submenu = sleepMenu
        menu.addItem(sleepParent)

        // 时段规则
        let rhythmMenu = NSMenu()
        rhythmItem = menuItem("启用时段点击规则", #selector(toggleRhythm))
        rhythmMenu.addItem(rhythmItem)
        rhythmMenu.addItem(.separator())
        for text in ["06:00–12:00 咖啡 / 招手（周末加欢呼）",
                     "12:00–13:00 招手 / 披萨 / 汉堡 / 炒饭",
                     "13:00–17:00 犯困，点击后揉眼睛"] {
            let hint = NSMenuItem(title: text, action: nil, keyEquivalent: "")
            hint.isEnabled = false
            rhythmMenu.addItem(hint)
        }
        let rhythmParent = NSMenuItem(title: "时段规则", action: nil, keyEquivalent: "")
        rhythmParent.submenu = rhythmMenu
        menu.addItem(rhythmParent)

        // 动画测试
        let playMenu = NSMenu()
        let scenes: [(String, String)] = [
            ("wave", "招手"), ("cheer", "欢呼雀跃"), ("think", "思考"),
            ("pizza", "吃披萨"), ("burger", "吃汉堡"), ("rice", "吃炒饭"),
            ("rub", "揉眼睛"), ("sleepy", "犯困"), ("idle", "普通 Clawd"),
            ("coffee", "喝咖啡"), ("hot", "好热"), ("code", "敲代码"),
            ("cat", "月光撸猫"), ("sleep", "睡眠（睡帽）"),
        ]
        for (key, title) in scenes {
            let mi = NSMenuItem(title: title, action: #selector(playScene(_:)), keyEquivalent: "")
            mi.target = self
            mi.representedObject = key
            playMenu.addItem(mi)
        }
        let playParent = NSMenuItem(title: "播放动画", action: nil, keyEquivalent: "")
        playParent.submenu = playMenu
        menu.addItem(playParent)
        menu.addItem(.separator())

        menu.addItem(menuItem("Clawd 设置…", #selector(openSettings), key: ","))
        menu.addItem(menuItem("打开配置文件夹", #selector(openConfigFolder)))
        menu.addItem(.separator())
        menu.addItem(menuItem("退出 Clawd", #selector(quit), key: "q"))

        item.menu = menu
        statusItem = item
        ClawdMenuHost.menu = menu
    }

    private func menuItem(_ title: String, _ action: Selector, key: String = "") -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
        item.target = self
        return item
    }

    func menuWillOpen(_ menu: NSMenu) {
        let config = ConfigStore.shared.config
        showItem.state = windows.window != nil ? .on : .off
        pinItem.state = config.pin.enabled ? .on : .off
        sleepItem.state = config.sleepMode.enabled ? .on : .off
        rhythmItem.state = config.rhythm.enabled ? .on : .off
        if ClaudeApp.isRunning {
            claudeStatus.title = "Claude 桌面端：运行中（显示普通 Clawd）"
        } else {
            claudeStatus.title = "Claude 桌面端：未打开（显示睡眠 Clawd）"
        }
    }

    private func save(_ mutate: (inout ClawdConfig) -> Void) {
        var config = ConfigStore.shared.config
        mutate(&config)
        do {
            try ConfigStore.save(config)
        } catch {
            fputs("save config: \(error)\n", stderr)
        }
        windows.applyConfig(config)
        windows.controller?.tick(force: true)
    }

    @objc private func openSettings() { settings.show() }

    @objc private func toggleWidget() {
        windows.toggle()
        showItem.state = windows.window != nil ? .on : .off
        if windows.window != nil { windows.controller?.tick(force: true) }
    }

    @objc private func togglePin() {
        save { $0.pin.enabled.toggle() }
        pinItem.state = ConfigStore.shared.config.pin.enabled ? .on : .off
    }

    @objc private func toggleSleep() {
        save { $0.sleepMode.enabled.toggle() }
        sleepItem.state = ConfigStore.shared.config.sleepMode.enabled ? .on : .off
    }

    @objc private func toggleRhythm() {
        save { $0.rhythm.enabled.toggle() }
        rhythmItem.state = ConfigStore.shared.config.rhythm.enabled ? .on : .off
    }

    @objc private func playScene(_ sender: NSMenuItem) {
        guard let key = sender.representedObject as? String else { return }
        if windows.window == nil { _ = windows.makeWindow() }
        windows.controller?.playOverride(key, seconds: 2.4)
    }

    @objc private func openConfigFolder() {
        try? FileManager.default.createDirectory(at: ClawdPaths.runtimeDir, withIntermediateDirectories: true)
        NSWorkspace.shared.open(ClawdPaths.runtimeDir)
    }

    @objc private func quit() { NSApp.terminate(nil) }
}
