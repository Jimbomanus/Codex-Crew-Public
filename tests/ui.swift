import Cocoa
import WebKit

let home = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let page = home.appendingPathComponent("web/index.html")
let live = CommandLine.arguments.contains("--live")
let script = try String(contentsOf: home.appendingPathComponent(live ? "tests/ui-live.js" : "tests/ui.js"), encoding: .utf8)
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let window = NSWindow(contentRect: NSRect(x:0,y:0,width:960,height:814), styleMask:.borderless, backing:.buffered,defer:false)
let config = WKWebViewConfiguration()
config.websiteDataStore = .nonPersistent()
if live {
    let source = "window.crewHost={postMessage(m){(window.testMessages ||= []).push(m)}}"
    config.userContentController.addUserScript(WKUserScript(source:source,injectionTime:.atDocumentStart,forMainFrameOnly:true))
}
let web = WKWebView(frame:window.contentView!.bounds, configuration:config)
window.contentView = web
func fail(_ message: String) -> Never { fputs(message + "\n", stderr); exit(1) }
final class Controller: NSObject, WKNavigationDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        web.evaluateJavaScript(script) { result, error in
            if let error { fail("FAIL WK UI: " + String(describing:error)) }
            guard let checks = result as? [String] else { fail("FAIL WK UI: no results") }
            checks.forEach { print("PASS " + $0) }
            exit(0)
        }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fail("FAIL WK navigation: " + error.localizedDescription)
    }
}
let controller = Controller()
web.navigationDelegate = controller
web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline:.now()+25) { fail("FAIL WK UI timeout") }
app.run()
