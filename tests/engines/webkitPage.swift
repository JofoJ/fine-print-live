// A real WebKit page, as in Safari, in a window kept behind everything else, driven by lines of JavaScript on stdin.
// usage: webkitPage <url> [width height]. Each line read is run as an async function body; its result is printed as one line of JSON.
import AppKit
import WebKit

final class Host: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
  let web: WKWebView
  let window: NSWindow
  override init() {
    let args = CommandLine.arguments
    let w = args.count > 2 ? Double(args[2])! : 800, h = args.count > 3 ? Double(args[3])! : 450
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    let content = WKUserContentController()
    content.addUserScript(WKUserScript(source: """
      for (const k of ['error','warn']) { const o = console[k]; console[k] = (...a) => { webkit.messageHandlers.log.postMessage(k + ': ' + a.map(String).join(' ')); o.apply(console, a); }; }
      addEventListener('error', (e) => webkit.messageHandlers.log.postMessage('uncaught: ' + e.message));
      addEventListener('unhandledrejection', (e) => webkit.messageHandlers.log.postMessage('rejected: ' + e.reason));
      """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    if let early = ProcessInfo.processInfo.environment["EARLY"] {
      content.addUserScript(WKUserScript(source: early, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    config.userContentController = content
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: w, height: h), configuration: config)
    window = NSWindow(contentRect: NSRect(x: 40, y: 40, width: w, height: h), styleMask: [.borderless], backing: .buffered, defer: false)
    super.init()
    content.add(self, name: "log")
    window.contentView = web
    window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
    window.ignoresMouseEvents = true
    window.orderBack(nil)
    // Else a page behind another window is a hidden one. HIDDEN=1 leaves it so, to try just that.
    if ProcessInfo.processInfo.environment["HIDDEN"] == nil { web.setValue(false, forKey: "windowOcclusionDetectionEnabled") }
    web.navigationDelegate = self
    web.load(URLRequest(url: URL(string: args[1])!))
  }
  func say(_ kind: String, _ value: Any) {
    let data = try! JSONSerialization.data(withJSONObject: [kind: value], options: [.fragmentsAllowed])
    print(String(data: data, encoding: .utf8)!); fflush(stdout)
  }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { say("log", m.body) }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { say("loaded", w.url?.absoluteString ?? "") }
  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { say("failed", e.localizedDescription) }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { say("failed", e.localizedDescription) }
  func run(_ line: String) {
    web.callAsyncJavaScript(line, arguments: [:], in: nil, in: .page) { result in
      switch result {
      case .success(let v): self.say("result", JSONSerialization.isValidJSONObject([v]) ? v : NSNull())
      case .failure(let e): self.say("threw", String(describing: e))
      }
    }
  }
}
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
// Nobody looks at this program, and macOS would let it doze.
let awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .latencyCritical], reason: "A page is being tested")
let host = Host()
Thread.detachNewThread {
  while let line = readLine() { DispatchQueue.main.async { host.run(line) } }
  DispatchQueue.main.async { exit(0) }
}
app.run()
