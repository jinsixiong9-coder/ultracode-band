import Foundation

var failures = 0
func check(_ cond: Bool, _ msg: String) {
    if !cond { failures += 1; print("FAIL:", msg) } else { print("ok:", msg) }
}
func date(_ h: Int, _ m: Int) -> Date {
    var c = DateComponents()
    c.year = 2026; c.month = 11; c.day = 23; c.hour = h; c.minute = m
    return Calendar.current.date(from: c)!
}

let cfg = ClawdConfig()
let role = { (r: String) in SceneInput(now: date(9, 0), tempC: 40, role: r, building: false, config: cfg, clickUntil: nil) }

// 时间窗边界（coffee 06:00-12:00, cat 21:00-06:00）
var r = SceneResolver()
func scene(_ input: SceneInput, _ resolver: inout SceneResolver) -> String { resolver.resolve(input).key }
func at(_ h: Int, _ m: Int, role: String = "idle", temp: Double? = 40, building: Bool = false,
        mut: ((inout ClawdConfig) -> Void)? = nil) -> String {
    var c = cfg; mut?(&c)
    var x = SceneInput(now: date(h, m), tempC: temp, role: role, building: building, config: c, clickUntil: nil)
    return scene(x, &r)
}
r = SceneResolver()
check(at(5, 59) == "cat", "05:59 → cat")
check(at(6, 0) == "coffee", "06:00 → coffee")
check(at(11, 59) == "coffee", "11:59 → coffee")
r = SceneResolver()
check(at(12, 0) == "idle", "12:00 → idle")
check(at(20, 59) == "idle", "20:59 → idle")
r = SceneResolver()
check(at(21, 0) == "cat", "21:00 → cat")
check(at(0, 0) == "cat", "00:00 → cat")

// 构建优先于时间场景（band 关）
check(at(10, 0, building: true) == "code", "10:00 building → code")
r = SceneResolver()
check(at(22, 0, building: true) == "code", "22:00 building → code（构建优先于猫）")

// 过热 + 滞回
r = SceneResolver()
var hotCfg: (inout ClawdConfig) -> Void = { c in c.hot.thresholdC = 85; c.hot.hysteresisC = 5 }
check(at(10, 0, temp: 86, mut: hotCfg) == "hot", "86°C → hot")
check(at(10, 0, temp: 81, mut: hotCfg) == "hot", "81°C 仍 hot（滞回）")
check(at(10, 0, temp: 79, mut: hotCfg) == "coffee", "79°C 退出 hot")
r = SceneResolver()
check(at(10, 0, temp: 90, mut: hotCfg) == "hot", "重新过热 → hot")

// 乐队模式
r = SceneResolver()
check(at(10, 0, role: "guitarist") == "coffee", "乐队关：角色被时间场景覆盖")
r = SceneResolver()
check(at(10, 0, role: "guitarist", mut: { $0.bandMode = true }) == "band:guitarist", "乐队开：角色优先")
r = SceneResolver()
check(at(10, 0, role: "idle", mut: { $0.bandMode = true }) == "coffee", "乐队开但 idle：时间场景")
r = SceneResolver()
check(at(10, 0, role: "guitarist", temp: 99, mut: { $0.bandMode = true; $0.bandPriority = true }) == "hot",
      "过热仍优先于乐队（含 bandPriority）")
r = SceneResolver()
check(at(10, 0, role: "guitarist", temp: 60, mut: { $0.bandMode = true; $0.bandPriority = true }) == "band:guitarist",
      "未过热时 bandPriority 乐队优先")

// 点击覆盖
r = SceneResolver()
var clickInput = SceneInput(now: date(10, 0), tempC: 40, role: "idle", building: false, config: cfg,
                            clickUntil: date(10, 0).addingTimeInterval(1.4))
check(r.resolve(clickInput).key == "cat", "点击 → cat")
clickInput.clickUntil = date(10, 0).addingTimeInterval(-1)
check(r.resolve(clickInput).key == "coffee", "点击过期 → coffee")

// 时间窗关闭
r = SceneResolver()
check(at(10, 0, role: "idle", temp: 40, building: false, mut: { $0.coffee.enabled = false }) == "idle", "咖啡关闭 → idle")
r = SceneResolver()
check(at(23, 0, role: "idle", temp: 40, building: false, mut: { $0.cat.enabled = false }) == "idle", "猫关闭 → idle")

print(failures == 0 ? "ALL PASS" : "\(failures) FAILURES")
exit(failures == 0 ? 0 : 1)
