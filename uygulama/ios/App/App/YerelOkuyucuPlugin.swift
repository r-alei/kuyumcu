import Foundation
import Capacitor
import CryptoKit
import Security

private final class PinnedDelegate: NSObject, URLSessionDelegate, URLSessionTaskDelegate {
    let host: String
    let pin: String
    init(host: String, pin: String) { self.host = host; self.pin = pin }
    func urlSession(_ session: URLSession, didReceive challenge: URLAuthenticationChallenge,
                    completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              challenge.protectionSpace.host == host,
              let trust = challenge.protectionSpace.serverTrust,
              let cert = SecTrustGetCertificateAtIndex(trust, 0) else {
            completionHandler(.cancelAuthenticationChallenge, nil); return
        }
        let data = SecCertificateCopyData(cert) as Data
        let hash = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
        guard hash == pin else { completionHandler(.cancelAuthenticationChallenge, nil); return }
        // QR'da onaylanan tek sertifika güven köküdür; bütün sertifikalar kabul edilmez.
        SecTrustSetAnchorCertificates(trust, [cert] as CFArray)
        SecTrustSetAnchorCertificatesOnly(trust, true)
        SecTrustSetPolicies(trust, SecPolicyCreateSSL(true, host as CFString))
        guard SecTrustEvaluateWithError(trust, nil) else { completionHandler(.cancelAuthenticationChallenge, nil); return }
        completionHandler(.useCredential, URLCredential(trust: trust))
    }
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@objc(YerelOkuyucuPlugin)
public class YerelOkuyucuPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "YerelOkuyucuPlugin"
    public let jsName = "YerelOkuyucu"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "disconnect", returnType: CAPPluginReturnPromise)
    ]
    private var base: URL?
    private var pin = ""
    private var sessions: [UUID: URLSession] = [:]
    private func localIP(_ host: String) -> Bool {
        let parts = host.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count == 4, parts.allSatisfy({ $0.range(of: "^[0-9]+$", options: .regularExpression) != nil }) else { return false }
        let a = parts.compactMap { Int($0) }
        guard a.count == 4, a.allSatisfy({ $0 >= 0 && $0 <= 255 }) else { return false }
        return a[0] == 10 || (a[0] == 192 && a[1] == 168) || (a[0] == 172 && (16...31).contains(a[1]))
    }
    private func clear() { sessions.values.forEach { $0.invalidateAndCancel() }; sessions.removeAll(); base = nil; pin = "" }
    @objc func configure(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let s = call.getString("adres"), let url = URL(string: s), url.scheme == "https",
                  let host = url.host, self.localIP(host), url.user == nil, url.password == nil,
                  url.query == nil, url.fragment == nil, ["", "/"].contains(url.path),
                  let hash = call.getString("parmakIzi"), hash.range(of: "^[a-f0-9]{64}$", options: .regularExpression) != nil else {
                call.reject("Yerel eşleştirme bilgisi geçersiz."); return
            }
            self.clear(); self.base = url; self.pin = hash; call.resolve()
        }
    }
    @objc func disconnect(_ call: CAPPluginCall) { DispatchQueue.main.async { self.clear(); call.resolve() } }
    @objc func request(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let base = self.base, let host = base.host, let path = call.getString("yol"),
                  ["/baglan", "/durum", "/oku"].contains(path), let method = call.getString("method"),
                  method == (path == "/durum" ? "GET" : "POST"),
                  let url = URL(string: "/api/telefon" + path, relativeTo: base)?.absoluteURL else {
                call.reject("Önce bilgisayarın QR koduyla eşleştirin."); return
            }
            let token = call.getString("token") ?? ""
            guard token.isEmpty || token.range(of: "^[a-f0-9]{64}$", options: .regularExpression) != nil,
                  path == "/baglan" || !token.isEmpty else { call.reject("Okuyucu anahtarı geçersiz."); return }
            let body = call.getString("body")
            guard (method == "GET" && body == nil) || (method == "POST" && body != nil && body!.utf8.count <= 1024) else {
                call.reject("İstek boyutu veya yöntemi geçersiz."); return
            }
            var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
            req.httpMethod = method
            if let body = body { req.httpBody = body.data(using: .utf8); req.setValue("application/json", forHTTPHeaderField: "Content-Type") }
            if !token.isEmpty { req.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
            let config = URLSessionConfiguration.ephemeral
            config.httpShouldSetCookies = false; config.httpCookieStorage = nil; config.urlCache = nil
            config.timeoutIntervalForRequest = 8; config.timeoutIntervalForResource = 8
            let id = UUID()
            let session = URLSession(configuration: config, delegate: PinnedDelegate(host: host, pin: self.pin), delegateQueue: nil)
            self.sessions[id] = session
            session.dataTask(with: req) { data, response, error in
                DispatchQueue.main.async {
                    self.sessions.removeValue(forKey: id); session.finishTasksAndInvalidate()
                    if error != nil { call.reject("Güvenli yerel bağlantı kurulamadı; Wi-Fi ve eşleştirmeyi kontrol edin."); return }
                    guard let response = response as? HTTPURLResponse, let data = data, data.count <= 65536,
                          let body = String(data: data, encoding: .utf8) else { call.reject("Okuyucu yanıtı geçersiz."); return }
                    call.resolve(["status": response.statusCode, "body": body])
                }
            }.resume()
        }
    }
}
