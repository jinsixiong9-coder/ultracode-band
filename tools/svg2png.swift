// Rasterize an SVG string to PNG using WebKit, so art can be eyeballed in a
// real renderer instead of guessed at. CSS animations are paused at a given
// time so a specific frame can be captured.
//
// Build: swiftc -O svg2png.swift -o svg2png
// Usage: ./svg2png <input.svg> <output.png> [pixelsPerUnit] [timeSeconds]
import Cocoa
import WebKit

let args = CommandLine.arguments
guard args.count >= 3 else {
    FileHandle.standardError.write("usage: svg2png <in.svg> <out.png> [scale] [t]\n".data(using: .utf8)!)
    exit(2)
}
let inPath = args[1]
let outPath = args[2]
let scale = args.count > 3 ? (Double(args[3]) ?? 4.0) : 4.0
let time = args.count > 4 ? (Double(args[4]) ?? 0.0) : 0.0

guard let svg = try? String(contentsOfFile: inPath, encoding: .utf8) else {
    FileHandle.standardError.write("cannot read \(inPath)\n".data(using: .utf8)!)
    exit(1)
}

// Read the viewBox / width / height so the snapshot covers the whole drawing.
func attr(_ name: String, in s: String) -> Double? {
    guard let r = s.range(of: "\(name)=\"") else { return nil }
    let rest = s[r.upperBound...]
    guard let end = rest.firstIndex(of: "\"") else { return nil }
    return Double(rest[rest.startIndex..<end])
}
let vbW = attr("width", in: svg) ?? 160
let vbH = attr("height", in: svg) ?? 160
let W = Int(vbW * scale)
let H = Int(vbH * scale)

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)

final class Snapper: NSObject, WKNavigationDelegate {
    let web: WKWebView
    let outPath: String
    let scale: Double
    let time: Double
    init(web: WKWebView, outPath: String, scale: Double, time: Double) {
        self.web = web; self.outPath = outPath; self.scale = scale; self.time = time
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Freeze every CSS animation at `time`, then snapshot.
        let js = "document.getAnimations().forEach(a => { a.pause(); a.currentTime = \(time * 1000); }); 'ok'"
        webView.evaluateJavaScript(js) { _, _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                let cfg = WKSnapshotConfiguration()
                cfg.rect = CGRect(x: 0, y: 0, width: self.web.bounds.width, height: self.web.bounds.height)
                self.web.takeSnapshot(with: cfg) { image, err in
                    guard let image = image,
                          let tiff = image.tiffRepresentation,
                          let rep = NSBitmapImageRep(data: tiff),
                          let png = rep.representation(using: .png, properties: [:]) else {
                        FileHandle.standardError.write("snapshot failed: \(String(describing: err))\n".data(using: .utf8)!)
                        exit(1)
                    }
                    // takeSnapshot ignores device scale; upscale ourselves.
                    let big = NSImage(size: NSSize(width: self.web.bounds.width * self.scale,
                                                   height: self.web.bounds.height * self.scale))
                    big.lockFocus()
                    NSGraphicsContext.current?.imageInterpolation = .none
                    image.draw(in: NSRect(origin: .zero, size: big.size))
                    big.unlockFocus()
                    let outRep = NSBitmapImageRep(data: big.tiffRepresentation!)!
                    let data = outRep.representation(using: .png, properties: [:])!
                    try? data.write(to: URL(fileURLWithPath: self.outPath))
                    print("wrote \(self.outPath) (\(Int(big.size.width))x\(Int(big.size.height)))")
                    exit(0)
                }
            }
        }
    }
}

// Transparent page background so the PNG shows only the art.
let html = """
<!DOCTYPE html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:transparent;}
body{width:\(vbW)px;height:\(vbH)px;overflow:hidden;}
</style></head><body>\(svg)</body></html>
"""

let config = WKWebViewConfiguration()
let web = WKWebView(frame: CGRect(x: 0, y: 0, width: vbW, height: vbH), configuration: config)
web.setValue(false, forKey: "drawsBackground")
let window = NSWindow(contentRect: CGRect(x: 0, y: 0, width: vbW, height: vbH),
                      styleMask: [.borderless], backing: .buffered, defer: false)
window.isOpaque = false
window.backgroundColor = .clear
window.contentView = web
window.orderBack(nil)

let snapper = Snapper(web: web, outPath: outPath, scale: scale, time: time)
web.navigationDelegate = snapper
web.loadHTMLString(html, baseURL: nil)

DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
    FileHandle.standardError.write("timeout\n".data(using: .utf8)!)
    exit(1)
}
app.run()
