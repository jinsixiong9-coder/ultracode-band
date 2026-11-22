// 场景决策：点击覆盖 > 过热 > 乐队优先 > 构建 > 时间窗口 > 待机。
import Foundation
import IOKit.hid

enum ClawdScene: Equatable {
    case hot, code, coffee, cat, band(String), idle

    var key: String {
        switch self {
        case .hot: return "hot"
        case .code: return "code"
        case .coffee: return "coffee"
        case .cat: return "cat"
        case .band(let role): return "band:\(role)"
        case .idle: return "idle"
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
}

struct SceneResolver {
    /// 滞回状态：已进入过热后，要降到 threshold - hysteresis 才退出。
    private(set) var hotLatched = false

    mutating func resolve(_ input: SceneInput, calendar: Calendar = .current) -> ClawdScene {
        let c = input.config
        if let until = input.clickUntil, until > input.now, let scene = c.clickScene,
           let clicked = SceneResolver.manualScene(scene) {
            return clicked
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
        if c.catWindow.contains(input.now, calendar: calendar) { return .cat }
        if c.coffeeWindow.contains(input.now, calendar: calendar) { return .coffee }
        return .idle
    }

    static func manualScene(_ name: String) -> ClawdScene? {
        switch name {
        case "hot": return .hot
        case "code": return .code
        case "coffee": return .coffee
        case "cat": return .cat
        default: return nil
        }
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
