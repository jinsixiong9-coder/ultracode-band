// 配置与路径：浮窗只读，设置窗口写；两边通过 DistributedNotification 通知变更。
import Foundation

enum ClawdPaths {
    static var runtimeDir: URL {
        let home = ProcessInfo.processInfo.environment["HOME"].map { URL(fileURLWithPath: $0, isDirectory: true) }
            ?? FileManager.default.homeDirectoryForCurrentUser
        return home.appendingPathComponent(".claude/ultracode-band", isDirectory: true)
    }
    static var configFile: URL { runtimeDir.appendingPathComponent("config.json") }
    static var stateFile: URL { runtimeDir.appendingPathComponent("state.json") }
}

let clawdConfigChanged = Notification.Name("com.ultracode.band.configChanged")
/// 再启动一个 App 时，让已经在跑的实例把挂件/设置窗口唤出来。
let clawdShowWidget = Notification.Name("com.ultracode.band.showWidget")

struct TimeWindow: Equatable {
    var enabled = true
    var start = "06:00"
    var end = "12:00"

    static func minutes(_ s: String) -> Int? {
        let parts = s.split(separator: ":")
        guard parts.count == 2, let h = Int(parts[0]), let m = Int(parts[1]),
              (0...23).contains(h), (0...59).contains(m) else { return nil }
        return h * 60 + m
    }

    /// 左闭右开；start > end 表示跨午夜；start == end 视为全天。
    func contains(_ date: Date, calendar: Calendar = .current) -> Bool {
        guard enabled, let a = TimeWindow.minutes(start), let b = TimeWindow.minutes(end) else { return false }
        if a == b { return true }
        let c = calendar.dateComponents([.hour, .minute], from: date)
        let now = (c.hour ?? 0) * 60 + (c.minute ?? 0)
        return a < b ? (now >= a && now < b) : (now >= a || now < b)
    }
}

struct ClawdConfig: Codable, Equatable {
    struct SceneToggle: Codable, Equatable {
        var enabled = true
        var start = "06:00"
        var end = "12:00"
        var thresholdC = 85.0
        var hysteresisC = 5.0

        enum CodingKeys: String, CodingKey { case enabled, start, end, thresholdC, hysteresisC }

        init(enabled: Bool = true, start: String = "06:00", end: String = "12:00",
             thresholdC: Double = 85, hysteresisC: Double = 5) {
            self.enabled = enabled; self.start = start; self.end = end
            self.thresholdC = thresholdC; self.hysteresisC = hysteresisC
        }

        // 缺字段用默认值，避免一段不全就把整个时间窗退回默认。
        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            let d = SceneToggle()
            enabled = (try? c.decodeIfPresent(Bool.self, forKey: .enabled)) ?? d.enabled
            start = (try? c.decodeIfPresent(String.self, forKey: .start)) ?? d.start
            end = (try? c.decodeIfPresent(String.self, forKey: .end)) ?? d.end
            thresholdC = (try? c.decodeIfPresent(Double.self, forKey: .thresholdC)) ?? d.thresholdC
            hysteresisC = (try? c.decodeIfPresent(Double.self, forKey: .hysteresisC)) ?? d.hysteresisC
        }
    }
    struct Dodge: Codable, Equatable {
        var enabled = true
        var returnMs = 1500
    }
    struct Pin: Codable, Equatable {
        var enabled = false
    }
    struct WidgetSize: Codable, Equatable {
        var visible = true
        var scale = 3.0
    }
    /// 睡眠模式：Claude 桌面端没打开、也没有任务在跑时，显示戴睡帽睡觉的 Clawd。
    struct SleepMode: Codable, Equatable {
        var enabled = true
    }
    /// 全天作息：早上、午饭、下午三个点击时段，以及下午犯困状态。
    struct Rhythm: Codable, Equatable {
        var enabled = true
        var morningStart = "06:00"
        var morningEnd = "12:00"
        var lunchStart = "12:00"
        var lunchEnd = "13:00"
        var afternoonStart = "13:00"
        var afternoonEnd = "17:00"

        init() {}

        enum CodingKeys: String, CodingKey {
            case enabled, morningStart, morningEnd, lunchStart, lunchEnd,
                 afternoonStart, afternoonEnd
        }

        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            let d = Rhythm()
            enabled = (try? c.decodeIfPresent(Bool.self, forKey: .enabled)) ?? d.enabled
            morningStart = (try? c.decodeIfPresent(String.self, forKey: .morningStart)) ?? d.morningStart
            morningEnd = (try? c.decodeIfPresent(String.self, forKey: .morningEnd)) ?? d.morningEnd
            lunchStart = (try? c.decodeIfPresent(String.self, forKey: .lunchStart)) ?? d.lunchStart
            lunchEnd = (try? c.decodeIfPresent(String.self, forKey: .lunchEnd)) ?? d.lunchEnd
            afternoonStart = (try? c.decodeIfPresent(String.self, forKey: .afternoonStart)) ?? d.afternoonStart
            afternoonEnd = (try? c.decodeIfPresent(String.self, forKey: .afternoonEnd)) ?? d.afternoonEnd
        }
    }

    var version = 2
    var bandMode = false
    var bandPriority = false
    var clickScene: String? = "cat"
    var sleepMode = SleepMode()
    var rhythm = Rhythm()
    var coffee = SceneToggle(enabled: true, start: "06:00", end: "12:00")
    var cat = SceneToggle(enabled: true, start: "21:00", end: "06:00")
    var code = SceneToggle()
    var hot = SceneToggle(start: "00:00", end: "00:00", thresholdC: 85, hysteresisC: 5)
    var dodge = Dodge()
    var pin = Pin()
    var widget = WidgetSize()

    var hotWindow: TimeWindow { .init(enabled: hot.enabled, start: hot.start, end: hot.end) }
    var coffeeWindow: TimeWindow { .init(enabled: coffee.enabled, start: coffee.start, end: coffee.end) }
    var catWindow: TimeWindow { .init(enabled: cat.enabled, start: cat.start, end: cat.end) }

    init() {}

    // 宽松解码：缺字段用默认值，未知字段忽略，版本不匹配也继续读。
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let d = ClawdConfig()
        version = (try? c.decode(Int.self, forKey: .version)) ?? d.version
        bandMode = (try? c.decode(Bool.self, forKey: .bandMode)) ?? d.bandMode
        bandPriority = (try? c.decode(Bool.self, forKey: .bandPriority)) ?? d.bandPriority
        clickScene = (try? c.decodeIfPresent(String.self, forKey: .clickScene)) ?? d.clickScene
        sleepMode = (try? c.decode(SleepMode.self, forKey: .sleepMode)) ?? d.sleepMode
        rhythm = (try? c.decode(Rhythm.self, forKey: .rhythm)) ?? d.rhythm
        coffee = (try? c.decode(SceneToggle.self, forKey: .coffee)) ?? d.coffee
        cat = (try? c.decode(SceneToggle.self, forKey: .cat)) ?? d.cat
        code = (try? c.decode(SceneToggle.self, forKey: .code)) ?? d.code
        hot = (try? c.decode(SceneToggle.self, forKey: .hot)) ?? d.hot
        dodge = (try? c.decode(Dodge.self, forKey: .dodge)) ?? d.dodge
        pin = (try? c.decode(Pin.self, forKey: .pin)) ?? d.pin
        widget = (try? c.decode(WidgetSize.self, forKey: .widget)) ?? d.widget
    }
}

final class ConfigStore {
    static let shared = ConfigStore()
    private(set) var config = ClawdConfig()
    private var observer: NSObjectProtocol?

    private init() { reload() }

    func startObserving(_ onChange: @escaping (ClawdConfig) -> Void) {
        observer = DistributedNotificationCenter.default().addObserver(
            forName: clawdConfigChanged, object: nil, queue: .main
        ) { [weak self] _ in
            guard let self else { return }
            self.reload()
            onChange(self.config)
        }
    }

    func reload() {
        guard let data = try? Data(contentsOf: ClawdPaths.configFile) else { return }
        guard let decoded = try? JSONDecoder().decode(ClawdConfig.self, from: data) else { return }
        if decoded != config { config = decoded }
    }

    static func save(_ config: ClawdConfig) throws {
        let dir = ClawdPaths.runtimeDir
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let enc = JSONEncoder()
        enc.outputFormatting = [.prettyPrinted, .sortedKeys]
        let data = try enc.encode(config)
        let tmp = dir.appendingPathComponent(".config.json.tmp")
        try data.write(to: tmp, options: .atomic)
        _ = try FileManager.default.replaceItemAt(ClawdPaths.configFile, withItemAt: tmp)
        DistributedNotificationCenter.default().postNotificationName(
            clawdConfigChanged, object: nil, userInfo: nil, deliverImmediately: true
        )
    }
}
