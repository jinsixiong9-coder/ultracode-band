// 场景决策：点击覆盖 > 过热 > 乐队优先 > 构建 > 睡眠模式 > 下午犯困 > 夜间猫 > 待机。
// 点击播放什么由 RhythmPicker 按系统时间挑（早上咖啡/招手、周末欢呼、午饭、
// 下午揉眼睛），见 SettingsWindow.swift 的菜单栏与 ClawdWidget.swift 的 handleClick。
import Foundation
import AppKit
import IOKit.hid

enum ClawdScene: Equatable {
    case hot, code, coffee, cat
    case wave, cheer, think, pizza, burger, rice, rub, sleepy, idle, sleep
    case band(String)

    var key: String {
        switch self {
        case .hot: return "hot"
        case .code: return "code"
        case .coffee: return "coffee"
        case .cat: return "cat"
        case .wave: return "wave"
        case .cheer: return "cheer"
        case .think: return "think"
        case .pizza: return "pizza"
        case .burger: return "burger"
        case .rice: return "rice"
        case .rub: return "rub"
        case .sleepy: return "sleepy"
        case .idle: return "idle"
        case .sleep: return "sleep"
        case .band(let role): return "band:\(role)"
        }
    }

    /// 雪碧图动画；sleep 和 band 走 SVG 渲染。
    var isSprite: Bool {
        switch self {
        case .sleep, .band: return false
        default: return true
        }
    }
}

struct SceneInput {
    var now: Date
    var tempC: Double?
    var role: String
    var building: Bool
    var config: ClawdConfig
    var clickUntil: Date?
    var clickedScene: ClawdScene?
    var claudeRunning: Bool = false
    /// 点醒睡觉的 Clawd 后，暂时别再倒头就睡。
    var awakeUntil: Date?
    /// 下午 13–17 点被揉过眼睛后，当天不再回到犯困状态。
    var afternoonAwake: Bool = false
}

struct SceneResolver {
    /// 滞回状态：已进入过热后，要降到 threshold - hysteresis 才退出。
    private(set) var hotLatched = false

    mutating func resolve(_ input: SceneInput, calendar: Calendar = .current) -> ClawdScene {
        let c = input.config
        if let until = input.clickUntil, until > input.now, let scene = input.clickedScene {
            return scene
        }
        // 过热（带滞回）
        if c.hot.enabled, let t = input.tempC, c.hotWindow.contains(input.now, calendar: calendar) {
            if hotLatched {
                if t < c.hot.thresholdC - c.hot.hysteresisC { hotLatched = false }
            } else if t >= c.hot.thresholdC {
                hotLatched = true
            }
            if hotLatched { return .hot }
        }
        let workingRole = input.role != "idle"
        if c.bandMode && c.bandPriority && workingRole { return .band(input.role) }
        if c.code.enabled && input.building { return .code }
        if c.bandMode && workingRole { return .band(input.role) }

        // 睡眠模式：Claude 桌面端没开、也没有任务在跑时睡一觉。
        let busy = input.building || workingRole
        let awake = input.awakeUntil.map { $0 > input.now } ?? false
        if c.sleepMode.enabled && !input.claudeRunning && !busy && !awake {
            return .sleep
        }

        // 下午犯困：被点醒（揉过眼睛）之前一直是睡眼惺忪的样子。
        let afternoon = TimeWindow(enabled: c.rhythm.enabled,
                                   start: c.rhythm.afternoonStart,
                                   end: c.rhythm.afternoonEnd)
        if afternoon.contains(input.now, calendar: calendar), !input.afternoonAwake {
            return .sleepy
        }

        // 夜里的月光撸猫保留为待机场景。
        if c.catWindow.contains(input.now, calendar: calendar) { return .cat }
        return .idle
    }

    static func manualScene(_ name: String) -> ClawdScene? {
        switch name {
        case "hot": return .hot
        case "code": return .code
        case "coffee": return .coffee
        case "cat": return .cat
        case "wave": return .wave
        case "cheer": return .cheer
        case "think": return .think
        case "pizza": return .pizza
        case "burger": return .burger
        case "rice": return .rice
        case "rub": return .rub
        case "sleepy": return .sleepy
        case "idle": return .idle
        case "sleep": return .sleep
        default: return nil
        }
    }
}

/// 点击时段：早上（周末另有欢呼）、午饭、下午犯困、其余时间。
enum RhythmSlot {
    case morning, weekendMorning, lunch, afternoon, free
}

struct RhythmPicker {
    static func slot(_ date: Date, config: ClawdConfig, calendar: Calendar = .current) -> RhythmSlot {
        let r = config.rhythm
        guard r.enabled else { return .free }
        let weekday = calendar.component(.weekday, from: date)
        let weekend = weekday == 1 || weekday == 7
        if window(r.morningStart, r.morningEnd).contains(date, calendar: calendar) {
            return weekend ? .weekendMorning : .morning
        }
        if window(r.lunchStart, r.lunchEnd).contains(date, calendar: calendar) {
            return .lunch
        }
        if window(r.afternoonStart, r.afternoonEnd).contains(date, calendar: calendar) {
            return .afternoon
        }
        return .free
    }

    /// 早上：咖啡和招手等概率；周末：欢呼、咖啡、招手三选一；
    /// 午饭：招手、披萨、汉堡、炒饭；其余时间招手。
    /// 下午单独处理（犯困时先揉眼睛），这里只列出醒着时的选择。
    static func clickChoices(_ slot: RhythmSlot) -> [ClawdScene] {
        switch slot {
        case .morning: return [.coffee, .wave]
        case .weekendMorning: return [.cheer, .coffee, .wave]
        case .lunch: return [.wave, .pizza, .burger, .rice]
        case .afternoon, .free: return [.wave]
        }
    }

    private static func window(_ start: String, _ end: String) -> TimeWindow {
        TimeWindow(enabled: true, start: start, end: end)
    }
}

/// Claude 桌面端的进程探测：开着就显示普通 Clawd，而不是睡帽版。
enum ClaudeApp {
    static let bundleIDs: Set<String> = [
        "com.anthropic.claudefordesktop",
        "com.anthropic.claude-3p",
        "com.anthropic.claude",
    ]

    static var isRunning: Bool {
        // 测试时可以固定「Claude 是否打开」，不受本机真实进程影响。
        if let fixed = ProcessInfo.processInfo.environment["CLAWD_CLAUDE_RUNNING"] {
            return fixed == "1" || fixed.lowercased() == "true"
        }
        return NSWorkspace.shared.runningApplications.contains { app in
            guard let id = app.bundleIdentifier else { return false }
            return bundleIDs.contains(id)
        }
    }

    static var appURL: URL? {
        for id in bundleIDs {
            if let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: id) {
                return url
            }
        }
        return nil
    }
}

/// 免 sudo 的温度探针：IOHID 的 PMU 温度传感器，2s 采一次最高值。
final class TemperatureProbe {
    private(set) var maxC: Double?
    private var timer: Timer?

    private typealias ClientRef = CFTypeRef
    @_silgen_name("IOHIDEventSystemClientCreate")
    private static func create(_ a: CFAllocator?) -> ClientRef?
    @_silgen_name("IOHIDEventSystemClientCopyServices")
    private static func services(_ c: ClientRef?) -> CFArray?
    @_silgen_name("IOHIDServiceClientCopyProperty")
    private static func property(_ s: CFTypeRef?, _ k: CFString?) -> CFTypeRef?
    @_silgen_name("IOHIDServiceClientCopyEvent")
    private static func event(_ s: CFTypeRef?, _ t: Int64, _ m: Int32, _ o: Int64) -> CFTypeRef?
    @_silgen_name("IOHIDEventGetFloatValue")
    private static func value(_ e: CFTypeRef?, _ f: Int32) -> Double

    static func readMaxCelsius() -> Double? {
        guard let client = create(nil) else { return nil }
        guard let list = services(client) as? [CFTypeRef] else { return nil }
        var best: Double?
        for service in list {
            guard let name = property(service, "Product" as CFString) as? String,
                  name.contains("tdie") || name.contains("tdev"),
                  !name.contains("tcal") else { continue }
            guard let ev = event(service, 15, 0, 0) else { continue }
            let v = value(ev, 15 << 16)
            if v > 1, v < 130, best == nil || v > best! { best = v }
        }
        return best
    }

    func start(interval: TimeInterval = 2, onChange: @escaping (Double?) -> Void) {
        sample(onChange)
        timer = Timer.scheduledTimer(withTimeInterval: interval, repeats: true) { [weak self] _ in
            self?.sample(onChange)
        }
    }

    func stop() { timer?.invalidate(); timer = nil }

    private func sample(_ onChange: @escaping (Double?) -> Void) {
        // 读 IOHID 很快（毫秒级），但不在主线程上赌；结果回主线程。
        DispatchQueue.global(qos: .utility).async {
            let t = TemperatureProbe.readMaxCelsius()
            DispatchQueue.main.async { onChange(t) }
        }
    }
}
