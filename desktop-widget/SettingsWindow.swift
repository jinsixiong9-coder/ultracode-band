// 设置窗口与菜单栏：乐队模式、场景时段、过热阈值、测试播放、关闭/显示、固定桌面。
import Cocoa

final class SettingsWindowController: NSWindowController, NSWindowDelegate {
    private unowned let windows: WidgetWindows
    private var config = ConfigStore.shared.config

    private var bandModeSwitch: NSButton!
    private var bandPrioritySwitch: NSButton!
    private var widgetSwitch: NSButton!
    private var pinSwitch: NSButton!
    private var coffeeSwitch: NSButton!
    private var coffeeStartField: NSTextField!
    private var coffeeEndField: NSTextField!
    private var catSwitch: NSButton!
    private var catStartField: NSTextField!
    private var catEndField: NSTextField!
    private var hotSwitch: NSButton!
    private var hotThresholdField: NSTextField!
    private var hotHysteresisField: NSTextField!
    private var codeSwitch: NSButton!
    private var clickPopup: NSPopUpButton!
    private var dodgeSwitch: NSButton!
    private var dodgeReturnField: NSTextField!

    init(windows: WidgetWindows) {
        self.windows = windows
        let win = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 460, height: 600),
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
        stack.spacing = 14
        stack.edgeInsets = NSEdgeInsets(top: 20, left: 22, bottom: 20, right: 22)
        stack.translatesAutoresizingMaskIntoConstraints = false

        stack.addArrangedSubview(section("挂件"))
        widgetSwitch = check("显示挂件", action: #selector(toggleWidget(_:)))
        pinSwitch = check("固定到当前桌面（跟随所在 Space）", action: #selector(changed(_:)))
        stack.addArrangedSubview(widgetSwitch)
        stack.addArrangedSubview(pinSwitch)

        stack.addArrangedSubview(section("乐队模式"))
        bandModeSwitch = check("启用乐队角色（Claude 干活时显示乐手）", action: #selector(changed(_:)))
        bandPrioritySwitch = check("乐队优先于时段场景", action: #selector(changed(_:)))
        stack.addArrangedSubview(bandModeSwitch)
        stack.addArrangedSubview(bandPrioritySwitch)

        stack.addArrangedSubview(section("场景时段"))
        (coffeeSwitch, coffeeStartField, coffeeEndField) = windowRow("喝咖啡", action: #selector(changed(_:)))
        stack.addArrangedSubview(coffeeSwitch.superview!)
        (catSwitch, catStartField, catEndField) = windowRow("月光撸猫", action: #selector(changed(_:)))
        stack.addArrangedSubview(catSwitch.superview!)

        stack.addArrangedSubview(section("触发条件"))
        codeSwitch = check("构建/安装时显示「敲代码」", action: #selector(changed(_:)))
        stack.addArrangedSubview(codeSwitch)
        (hotSwitch, hotThresholdField, hotHysteresisField) = hotRow()
        stack.addArrangedSubview((hotSwitch.superview!.superview)!)

        let clickRow = NSStackView()
        clickRow.orientation = .horizontal
        clickRow.spacing = 8
        clickRow.addArrangedSubview(label("点击播放", width: 150))
        clickPopup = NSPopUpButton(frame: .zero, pullsDown: false)
        clickPopup.addItems(withTitles: ["猫（默认）", "好热", "敲代码", "喝咖啡", "打开 Claude"])
        clickPopup.target = self
        clickPopup.action = #selector(changed(_:))
        clickRow.addArrangedSubview(clickPopup)
        stack.addArrangedSubview(clickRow)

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
        for (title, scene) in [("好热", "hot"), ("敲代码", "code"), ("喝咖啡", "coffee"), ("撸猫", "cat")] {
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

        let hint = label("设置即时生效，保存在 ~/.claude/ultracode-band/config.json", width: 400)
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
        let b = NSButton(checkboxWithTitle: title, target: self, action: action)
        return b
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
        // 把开关的 superview 指成 outer 便于外层插入
        sw.removeFromSuperview()
        row.insertArrangedSubview(sw, at: 0)
        return (sw, t, h)
    }

    // MARK: - 读写

    private func loadValues() {
        bandModeSwitch.state = config.bandMode ? .on : .off
        bandPrioritySwitch.state = config.bandPriority ? .on : .off
        widgetSwitch.state = windows.window != nil ? .on : .off
        pinSwitch.state = config.pin.enabled ? .on : .off
        coffeeSwitch.state = config.coffee.enabled ? .on : .off
        coffeeStartField.stringValue = config.coffee.start
        coffeeEndField.stringValue = config.coffee.end
        catSwitch.state = config.cat.enabled ? .on : .off
        catStartField.stringValue = config.cat.start
        catEndField.stringValue = config.cat.end
        hotSwitch.state = config.hot.enabled ? .on : .off
        hotThresholdField.stringValue = String(format: "%.0f", config.hot.thresholdC)
        hotHysteresisField.stringValue = String(format: "%.0f", config.hot.hysteresisC)
        codeSwitch.state = config.code.enabled ? .on : .off
        let names = ["cat", "hot", "code", "coffee", nil]
        let idx = names.firstIndex { $0 == config.clickScene } ?? 0
        clickPopup.selectItem(at: idx)
        dodgeSwitch.state = config.dodge.enabled ? .on : .off
        dodgeReturnField.stringValue = "\(config.dodge.returnMs)"
    }

    private func collect() {
        config.bandMode = bandModeSwitch.state == .on
        config.bandPriority = bandPrioritySwitch.state == .on
        config.pin.enabled = pinSwitch.state == .on
        config.coffee.enabled = coffeeSwitch.state == .on
        if TimeWindow.minutes(coffeeStartField.stringValue) != nil { config.coffee.start = coffeeStartField.stringValue }
        if TimeWindow.minutes(coffeeEndField.stringValue) != nil { config.coffee.end = coffeeEndField.stringValue }
        config.cat.enabled = catSwitch.state == .on
        if TimeWindow.minutes(catStartField.stringValue) != nil { config.cat.start = catStartField.stringValue }
        if TimeWindow.minutes(catEndField.stringValue) != nil { config.cat.end = catEndField.stringValue }
        config.hot.enabled = hotSwitch.state == .on
        if let v = Double(hotThresholdField.stringValue) { config.hot.thresholdC = v }
        if let v = Double(hotHysteresisField.stringValue) { config.hot.hysteresisC = v }
        config.code.enabled = codeSwitch.state == .on
        let names: [String?] = ["cat", "hot", "code", "coffee", nil]
        config.clickScene = names[max(0, min(clickPopup.indexOfSelectedItem, names.count - 1))]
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
        windows.controller?.playOverride(scene, seconds: 1.6)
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

/// 菜单栏常驻：设置、显示/隐藏挂件、退出。
final class MenuBarController: NSObject, NSApplicationDelegate {
    private unowned let windows: WidgetWindows
    private unowned let settings: SettingsWindowController
    private var statusItem: NSStatusItem?

    init(windows: WidgetWindows, settings: SettingsWindowController) {
        self.windows = windows
        self.settings = settings
        super.init()
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        item.button?.title = "🦀"
        item.button?.toolTip = "Clawd 挂件"
        let menu = NSMenu()
        menu.addItem(withTitle: "Clawd 设置…", action: #selector(openSettings), keyEquivalent: ",").target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "显示/隐藏挂件", action: #selector(toggleWidget), keyEquivalent: "w").target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "退出", action: #selector(quit), keyEquivalent: "q").target = self
        item.menu = menu
        statusItem = item
    }

    @objc private func openSettings() { settings.show() }
    @objc private func toggleWidget() { windows.toggle() }
    @objc private func quit() { NSApp.terminate(nil) }
}
